import type {
  Appointment,
  Claim,
  Encounter,
  Patient,
  Practitioner,
} from '@medplum/fhirtypes';
import type {
  CreateAppointmentInput,
  CreateEncounterInput,
  CreatePatientInput,
} from '@/lib/schemas';

export const FHIR_SYSTEMS = {
  insuranceNumber: 'https://praxis-fhir.de/fhir/sid/krankenversichertennummer',
  insuranceTypeExt: 'https://praxis-fhir.de/fhir/StructureDefinition/insurance-type',
  dsgvoConsentExt: 'https://praxis-fhir.de/fhir/StructureDefinition/dsgvo-consent-signed',
  lanr: 'https://fhir.kbv.de/NamingSystem/KBV_NS_Base_ANR',
  sessionType: 'https://praxis-fhir.de/fhir/CodeSystem/session-type',
  billingCode: 'https://praxis-fhir.de/fhir/CodeSystem/billing-code',
  videoRoomExt: 'https://praxis-fhir.de/fhir/StructureDefinition/video-room-hint',
} as const;

export type InsuranceType = 'GKV' | 'PKV' | 'Selbstzahler';
export type SessionType =
  | 'erstgespraech'
  | 'einzeltherapie'
  | 'akutbehandlung'
  | 'gruppentherapie';
export type BillingCode = 'GOP-870' | 'GOP-812' | 'EBM-35151' | 'EBM-35425';

export interface PatientSummary {
  id: string;
  fullName: string;
  givenName: string;
  familyName: string;
  birthDate: string;
  gender: 'female' | 'male' | 'other' | 'unknown';
  email: string;
  insuranceType: InsuranceType;
  insuranceNumber: string;
  consentSigned: boolean;
  active: boolean;
  createdAt?: string;
}

export interface PractitionerSummary {
  id: string;
  fullName: string;
  qualification: string;
  lanr: string;
  email: string;
  languages: string[];
  active: boolean;
}

export interface AppointmentSummary {
  id: string;
  status: 'booked' | 'arrived' | 'fulfilled' | 'cancelled' | 'noshow' | 'proposed' | 'pending';
  patientId: string;
  patientName: string;
  practitionerId: string;
  practitionerName: string;
  start: string;
  end: string;
  durationMinutes: number;
  sessionType: SessionType;
  notes?: string;
  videoRoomHint?: string;
}

export interface EncounterSummary {
  id: string;
  status: 'planned' | 'arrived' | 'triaged' | 'in-progress' | 'onleave' | 'finished' | 'cancelled';
  patientId: string;
  patientName: string;
  practitionerId: string;
  practitionerName: string;
  appointmentId?: string;
  gopCode: BillingCode;
  summary: string;
  startedAt: string;
  endedAt: string;
  claimId?: string;
}

export interface ClaimSummary {
  id: string;
  status: 'active' | 'cancelled' | 'draft' | 'entered-in-error';
  patientId: string;
  patientName: string;
  practitionerId: string;
  encounterId?: string;
  gopCode: string;
  amountEur: number;
  currency: 'EUR';
  createdAt: string;
  insurerType: InsuranceType;
}

export interface ClinicalOverviewKpis {
  patients: number;
  practitioners: number;
  upcomingAppointments: number;
  completedEncounters: number;
  openClaimsEur: number;
  activeBots: number;
}

export interface ClinicalOverviewResponse {
  mode: 'mock' | 'medplum';
  region: string;
  videoProviderDefault: 'twilio' | 'livekit' | 'red';
  kpis: ClinicalOverviewKpis;
  patients: PatientSummary[];
  practitioners: PractitionerSummary[];
  appointments: AppointmentSummary[];
  encounters: EncounterSummary[];
  claims: ClaimSummary[];
  generatedAt: string;
}

export interface ResourceDisplayLookup {
  patients?: Map<string, string>;
  practitioners?: Map<string, string>;
  claimByEncounter?: Map<string, string>;
}

export function extractIdFromReference(reference?: string): string {
  if (!reference) {
    return '';
  }
  const parts = reference.split('/');
  return parts[parts.length - 1] ?? reference;
}

function normalizeInsuranceType(value?: string): InsuranceType {
  if (value === 'PKV' || value === 'Selbstzahler') {
    return value;
  }
  return 'GKV';
}

function normalizeSessionType(value?: string): SessionType {
  if (
    value === 'erstgespraech' ||
    value === 'einzeltherapie' ||
    value === 'akutbehandlung' ||
    value === 'gruppentherapie'
  ) {
    return value;
  }
  return 'einzeltherapie';
}

function normalizeBillingCode(value?: string): BillingCode {
  if (
    value === 'GOP-870' ||
    value === 'GOP-812' ||
    value === 'EBM-35151' ||
    value === 'EBM-35425'
  ) {
    return value;
  }
  return 'EBM-35425';
}

export function mapPatientToSummary(resource: Patient): PatientSummary {
  const officialName = resource.name?.[0];
  const givenName = officialName?.given?.join(' ') ?? '';
  const familyName = officialName?.family ?? '';
  const fullName =
    officialName?.text?.trim() || `${givenName} ${familyName}`.trim() || resource.id || 'Unbekannt';

  const email =
    resource.telecom?.find((point) => point.system === 'email')?.value ?? '';
  const insuranceNumber =
    resource.identifier?.find((id) => id.system === FHIR_SYSTEMS.insuranceNumber)?.value ??
    resource.identifier?.[0]?.value ??
    '';
  const insuranceTypeRaw = resource.extension?.find(
    (ext) => ext.url === FHIR_SYSTEMS.insuranceTypeExt
  )?.valueCode;
  const consentSigned =
    resource.extension?.find((ext) => ext.url === FHIR_SYSTEMS.dsgvoConsentExt)?.valueBoolean ??
    false;

  return {
    id: resource.id ?? 'pat-unknown',
    fullName,
    givenName,
    familyName,
    birthDate: resource.birthDate ?? '',
    gender: resource.gender ?? 'unknown',
    email,
    insuranceType: normalizeInsuranceType(insuranceTypeRaw),
    insuranceNumber,
    consentSigned,
    active: resource.active ?? true,
    createdAt: resource.meta?.lastUpdated,
  };
}

export function mapPractitionerToSummary(resource: Practitioner): PractitionerSummary {
  const primaryName = resource.name?.[0];
  const prefix = primaryName?.prefix?.join(' ') ?? '';
  const given = primaryName?.given?.join(' ') ?? '';
  const family = primaryName?.family ?? '';
  const fullName =
    primaryName?.text?.trim() ||
    [prefix, given, family].filter(Boolean).join(' ') ||
    resource.id ||
    'Therapeut:in';

  const qualification =
    resource.qualification?.[0]?.code?.text ??
    resource.qualification?.[0]?.code?.coding?.[0]?.display ??
    'Psychologische Psychotherapie';
  const lanr =
    resource.identifier?.find((id) => id.system === FHIR_SYSTEMS.lanr)?.value ??
    resource.identifier?.[0]?.value ??
    '';
  const email =
    resource.telecom?.find((point) => point.system === 'email')?.value ?? '';
  const languages =
    resource.communication
      ?.map((comm) => comm.coding?.[0]?.code ?? comm.text ?? '')
      .filter((code): code is string => Boolean(code)) ?? ['de'];

  return {
    id: resource.id ?? 'prac-unknown',
    fullName,
    qualification,
    lanr,
    email,
    languages: languages.length > 0 ? languages : ['de'],
    active: resource.active ?? true,
  };
}

export function mapAppointmentToSummary(
  resource: Appointment,
  lookup?: ResourceDisplayLookup
): AppointmentSummary {
  const patientParticipant = resource.participant?.find((p) =>
    p.actor?.reference?.startsWith('Patient/')
  );
  const practitionerParticipant = resource.participant?.find((p) =>
    p.actor?.reference?.startsWith('Practitioner/')
  );

  const patientId = extractIdFromReference(patientParticipant?.actor?.reference);
  const practitionerId = extractIdFromReference(practitionerParticipant?.actor?.reference);
  const patientName =
    lookup?.patients?.get(patientId) ??
    patientParticipant?.actor?.display ??
    (patientId || 'Patient');
  const practitionerName =
    lookup?.practitioners?.get(practitionerId) ??
    practitionerParticipant?.actor?.display ??
    (practitionerId || 'Therapeut:in');

  const start = resource.start ?? new Date().toISOString();
  const durationMinutes = resource.minutesDuration ?? 50;
  const end =
    resource.end ??
    new Date(Date.parse(start) + durationMinutes * 60_000).toISOString();

  const sessionCode =
    resource.serviceType?.[0]?.coding?.find((c) => c.system === FHIR_SYSTEMS.sessionType)?.code ??
    resource.serviceType?.[0]?.coding?.[0]?.code;
  const videoRoomHint = resource.extension?.find(
    (ext) => ext.url === FHIR_SYSTEMS.videoRoomExt
  )?.valueString;

  const allowedStatuses: AppointmentSummary['status'][] = [
    'booked',
    'arrived',
    'fulfilled',
    'cancelled',
    'noshow',
    'proposed',
    'pending',
  ];
  const status = allowedStatuses.includes(resource.status as AppointmentSummary['status'])
    ? (resource.status as AppointmentSummary['status'])
    : 'booked';

  return {
    id: resource.id ?? 'appt-unknown',
    status,
    patientId,
    patientName,
    practitionerId,
    practitionerName,
    start,
    end,
    durationMinutes,
    sessionType: normalizeSessionType(sessionCode),
    notes: resource.comment ?? resource.description,
    videoRoomHint,
  };
}

export function mapEncounterToSummary(
  resource: Encounter,
  lookup?: ResourceDisplayLookup
): EncounterSummary {
  const patientId = extractIdFromReference(resource.subject?.reference);
  const practitionerRef = resource.participant?.[0]?.individual;
  const practitionerId = extractIdFromReference(practitionerRef?.reference);
  const appointmentId = resource.appointment?.[0]?.reference
    ? extractIdFromReference(resource.appointment[0].reference)
    : undefined;

  const patientName =
    lookup?.patients?.get(patientId) ?? resource.subject?.display ?? (patientId || 'Patient');
  const practitionerName =
    lookup?.practitioners?.get(practitionerId) ??
    practitionerRef?.display ??
    (practitionerId || 'Therapeut:in');

  const gopCodeRaw =
    resource.type?.[0]?.coding?.find((c) => c.system === FHIR_SYSTEMS.billingCode)?.code ??
    resource.type?.[0]?.coding?.[0]?.code;

  const allowedStatuses: EncounterSummary['status'][] = [
    'planned',
    'arrived',
    'triaged',
    'in-progress',
    'onleave',
    'finished',
    'cancelled',
  ];
  const status = allowedStatuses.includes(resource.status as EncounterSummary['status'])
    ? (resource.status as EncounterSummary['status'])
    : 'finished';

  const id = resource.id ?? 'enc-unknown';

  return {
    id,
    status,
    patientId,
    patientName,
    practitionerId,
    practitionerName,
    appointmentId,
    gopCode: normalizeBillingCode(gopCodeRaw),
    summary: resource.reasonCode?.[0]?.text ?? 'Psychotherapeutische Videositzung',
    startedAt: resource.period?.start ?? new Date().toISOString(),
    endedAt: resource.period?.end ?? new Date().toISOString(),
    claimId: lookup?.claimByEncounter?.get(id),
  };
}

export function mapClaimToSummary(
  resource: Claim,
  lookup?: ResourceDisplayLookup
): ClaimSummary {
  const patientId = extractIdFromReference(resource.patient?.reference);
  const practitionerId = extractIdFromReference(resource.provider?.reference);
  const encounterRef = resource.item?.[0]?.encounter?.[0]?.reference;
  const encounterId = encounterRef ? extractIdFromReference(encounterRef) : undefined;
  const gopCode =
    resource.item?.[0]?.productOrService?.coding?.[0]?.code ??
    resource.item?.[0]?.productOrService?.text ??
    'EBM-35425';
  const amountEur = Number((resource.total?.value ?? resource.item?.[0]?.net?.value ?? 0).toFixed(2));
  const insurerDisplay = resource.insurance?.[0]?.coverage?.display;

  return {
    id: resource.id ?? 'clm-unknown',
    status: resource.status,
    patientId,
    patientName:
      lookup?.patients?.get(patientId) ?? resource.patient?.display ?? (patientId || 'Patient'),
    practitionerId,
    encounterId,
    gopCode,
    amountEur,
    currency: 'EUR',
    createdAt: resource.created,
    insurerType: normalizeInsuranceType(insurerDisplay),
  };
}

export function buildFhirPatient(input: CreatePatientInput, id?: string): Patient {
  const now = new Date().toISOString();
  return {
    resourceType: 'Patient',
    ...(id ? { id } : {}),
    active: true,
    meta: { lastUpdated: now },
    name: [
      {
        use: 'official',
        family: input.familyName,
        given: [input.givenName],
        text: `${input.givenName} ${input.familyName}`,
      },
    ],
    telecom: [
      {
        system: 'email',
        value: input.email,
        use: 'home',
      },
    ],
    gender: input.gender,
    birthDate: input.birthDate,
    identifier: [
      {
        system: FHIR_SYSTEMS.insuranceNumber,
        value: input.insuranceNumber,
      },
    ],
    extension: [
      {
        url: FHIR_SYSTEMS.insuranceTypeExt,
        valueCode: input.insuranceType,
      },
      {
        url: FHIR_SYSTEMS.dsgvoConsentExt,
        valueBoolean: input.consentSigned,
      },
    ],
  };
}

export function buildFhirAppointment(
  input: CreateAppointmentInput,
  lookup: { patientName?: string; practitionerName?: string },
  id?: string
): Appointment {
  const startDate = new Date(input.start);
  const startIso = Number.isNaN(startDate.getTime()) ? new Date().toISOString() : startDate.toISOString();
  const endIso = new Date(Date.parse(startIso) + input.durationMinutes * 60_000).toISOString();

  return {
    resourceType: 'Appointment',
    ...(id ? { id } : {}),
    status: 'booked',
    serviceType: [
      {
        coding: [
          {
            system: FHIR_SYSTEMS.sessionType,
            code: input.sessionType,
            display: input.sessionType,
          },
        ],
      },
    ],
    description: input.notes ?? `Online-Psychotherapie (${input.sessionType})`,
    comment: input.notes,
    start: startIso,
    end: endIso,
    minutesDuration: input.durationMinutes,
    participant: [
      {
        actor: {
          reference: `Patient/${input.patientId}`,
          display: lookup.patientName ?? input.patientId,
        },
        status: 'accepted',
      },
      {
        actor: {
          reference: `Practitioner/${input.practitionerId}`,
          display: lookup.practitionerName ?? input.practitionerId,
        },
        status: 'accepted',
      },
    ],
    extension: [
      {
        url: FHIR_SYSTEMS.videoRoomExt,
        valueString: `praxis-room-${id ?? 'pending'}`,
      },
    ],
  };
}

export function buildFhirEncounter(
  input: CreateEncounterInput,
  lookup: { patientName?: string; practitionerName?: string },
  id?: string
): Encounter {
  const endIso = new Date().toISOString();
  const startIso = new Date(Date.now() - 50 * 60_000).toISOString();

  return {
    resourceType: 'Encounter',
    ...(id ? { id } : {}),
    status: 'finished',
    class: {
      system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
      code: 'VR',
      display: 'virtual',
    },
    type: [
      {
        coding: [
          {
            system: FHIR_SYSTEMS.billingCode,
            code: input.gopCode,
            display: input.gopCode,
          },
        ],
      },
    ],
    subject: {
      reference: `Patient/${input.patientId}`,
      display: lookup.patientName ?? input.patientId,
    },
    participant: [
      {
        individual: {
          reference: `Practitioner/${input.practitionerId}`,
          display: lookup.practitionerName ?? input.practitionerId,
        },
      },
    ],
    ...(input.appointmentId
      ? {
          appointment: [{ reference: `Appointment/${input.appointmentId}` }],
        }
      : {}),
    period: {
      start: startIso,
      end: endIso,
    },
    reasonCode: [{ text: input.summary }],
  };
}

export function buildFhirClaim(
  input: CreateEncounterInput,
  encounterId: string,
  lookup: {
    patientName?: string;
    practitionerName?: string;
    insuranceType?: InsuranceType;
  },
  id?: string
): Claim {
  const created = new Date().toISOString();
  const amountEur = Number(input.amountEur.toFixed(2));
  const insurerType = lookup.insuranceType ?? 'GKV';

  return {
    resourceType: 'Claim',
    ...(id ? { id } : {}),
    status: 'active',
    type: {
      coding: [
        {
          system: 'http://terminology.hl7.org/CodeSystem/claim-type',
          code: 'professional',
          display: 'Professional',
        },
      ],
    },
    use: 'claim',
    patient: {
      reference: `Patient/${input.patientId}`,
      display: lookup.patientName ?? input.patientId,
    },
    created,
    provider: {
      reference: `Practitioner/${input.practitionerId}`,
      display: lookup.practitionerName ?? input.practitionerId,
    },
    priority: {
      coding: [
        {
          system: 'http://terminology.hl7.org/CodeSystem/processpriority',
          code: 'normal',
          display: 'Normal',
        },
      ],
    },
    insurance: [
      {
        sequence: 1,
        focal: true,
        coverage: {
          display: insurerType,
        },
      },
    ],
    item: [
      {
        sequence: 1,
        productOrService: {
          coding: [
            {
              system: FHIR_SYSTEMS.billingCode,
              code: input.gopCode,
              display: `Psychotherapie (${input.gopCode})`,
            },
          ],
          text: input.gopCode,
        },
        encounter: [{ reference: `Encounter/${encounterId}` }],
        unitPrice: {
          value: amountEur,
          currency: 'EUR',
        },
        net: {
          value: amountEur,
          currency: 'EUR',
        },
      },
    ],
    total: {
      value: amountEur,
      currency: 'EUR',
    },
  };
}
