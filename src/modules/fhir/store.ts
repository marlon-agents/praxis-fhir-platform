import { MedplumClient } from '@medplum/core';
import type {
  Appointment,
  AuditEvent,
  Claim,
  ClaimResponse,
  Communication,
  Consent,
  Encounter,
  Invoice,
  Patient,
  Practitioner,
  Resource,
  Schedule,
  Slot,
  Task,
} from '@medplum/fhirtypes';
import { getEnv } from '@/lib/env';
import { createCorrelationId, logStructured } from '@/lib/logger';
import type {
  CreateAppointmentInput,
  CreateEncounterInput,
  CreatePatientInput,
} from '@/lib/schemas';
import {
  buildFhirAppointment,
  buildFhirClaim,
  buildFhirEncounter,
  buildFhirPatient,
  extractIdFromReference,
  FHIR_SYSTEMS,
  mapAppointmentToSummary,
  mapClaimToSummary,
  mapEncounterToSummary,
  mapPatientToSummary,
  mapPractitionerToSummary,
  type AppointmentSummary,
  type ClaimSummary,
  type ClinicalOverviewResponse,
  type EncounterSummary,
  type PatientSummary,
} from '@/modules/fhir/types';

export const ACTIVE_BOT_COUNT = 10;

export interface MockFhirDataset {
  practitioners: Practitioner[];
  patients: Patient[];
  appointments: Appointment[];
  encounters: Encounter[];
  claims: Claim[];
  communications: Communication[];
  tasks: Task[];
  claimResponses: ClaimResponse[];
  invoices: Invoice[];
  consents: Consent[];
  schedules: Schedule[];
  slots: Slot[];
  auditEvents: AuditEvent[];
  counter: number;
}

interface GlobalPraxisState {
  __praxisFhirMockDataset?: MockFhirDataset;
  __praxisMedplumClient?: MedplumClient;
  __praxisMedplumAuthPromise?: Promise<void>;
}

const globalPraxisState = globalThis as typeof globalThis & GlobalPraxisState;

function buildSeedDataset(): MockFhirDataset {
  const now = Date.now();
  const tomorrowMorning = new Date(now + 24 * 60 * 60_000);
  tomorrowMorning.setMinutes(0, 0, 0);
  const tomorrowAfternoon = new Date(now + 28 * 60 * 60_000);
  tomorrowAfternoon.setMinutes(0, 0, 0);
  const yesterdayStart = new Date(now - 26 * 60 * 60_000);
  const yesterdayEnd = new Date(yesterdayStart.getTime() + 50 * 60_000);

  const practitioners: Practitioner[] = [
    {
      resourceType: 'Practitioner',
      id: 'prac-dr-weber',
      active: true,
      name: [
        {
          use: 'official',
          prefix: ['Dr.'],
          given: ['Clara'],
          family: 'Weber',
          text: 'Dr. Clara Weber',
        },
      ],
      identifier: [{ system: FHIR_SYSTEMS.lanr, value: '148293701' }],
      telecom: [{ system: 'email', value: 'clara.weber@praxisfhir.de', use: 'work' }],
      qualification: [
        {
          code: {
            text: 'Psychologische Psychotherapeutin (VT)',
          },
        },
      ],
      communication: [
        { coding: [{ system: 'urn:ietf:bcp:47', code: 'de', display: 'Deutsch' }] },
        { coding: [{ system: 'urn:ietf:bcp:47', code: 'en', display: 'English' }] },
      ],
    },
    {
      resourceType: 'Practitioner',
      id: 'prac-dr-lindner',
      active: true,
      name: [
        {
          use: 'official',
          prefix: ['Dr.'],
          given: ['Markus'],
          family: 'Lindner',
          text: 'Dr. Markus Lindner',
        },
      ],
      identifier: [{ system: FHIR_SYSTEMS.lanr, value: '294810502' }],
      telecom: [{ system: 'email', value: 'markus.lindner@praxisfhir.de', use: 'work' }],
      qualification: [
        {
          code: {
            text: 'Psychologischer Psychotherapeut (TP)',
          },
        },
      ],
      communication: [
        { coding: [{ system: 'urn:ietf:bcp:47', code: 'de', display: 'Deutsch' }] },
      ],
    },
  ];

  const patients: Patient[] = [
    buildFhirPatient(
      {
        givenName: 'Hannah',
        familyName: 'Keller',
        birthDate: '1991-04-18',
        gender: 'female',
        email: 'hannah.keller@example.de',
        insuranceType: 'GKV',
        insuranceNumber: 'A123456789',
        consentSigned: true,
      },
      'pat-hannah-keller'
    ),
    buildFhirPatient(
      {
        givenName: 'Jonas',
        familyName: 'Bergmann',
        birthDate: '1984-11-03',
        gender: 'male',
        email: 'jonas.bergmann@example.de',
        insuranceType: 'PKV',
        insuranceNumber: 'P987654321',
        consentSigned: true,
      },
      'pat-jonas-bergmann'
    ),
    buildFhirPatient(
      {
        givenName: 'Sofia',
        familyName: 'Richter',
        birthDate: '1996-07-22',
        gender: 'female',
        email: 'sofia.richter@example.de',
        insuranceType: 'Selbstzahler',
        insuranceNumber: 'S445566778',
        consentSigned: true,
      },
      'pat-sofia-richter'
    ),
  ];

  const appointments: Appointment[] = [
    buildFhirAppointment(
      {
        patientId: 'pat-hannah-keller',
        practitionerId: 'prac-dr-weber',
        start: tomorrowMorning.toISOString(),
        durationMinutes: 50,
        sessionType: 'einzeltherapie',
        notes: 'Verlaufskontrolle Belastungsreaktion & Schlafhygiene',
      },
      {
        patientName: 'Hannah Keller',
        practitionerName: 'Dr. Clara Weber',
      },
      'appt-001'
    ),
    buildFhirAppointment(
      {
        patientId: 'pat-jonas-bergmann',
        practitionerId: 'prac-dr-lindner',
        start: tomorrowAfternoon.toISOString(),
        durationMinutes: 50,
        sessionType: 'erstgespraech',
        notes: 'Psychotherapeutische Sprechstunde (Videositzung)',
      },
      {
        patientName: 'Jonas Bergmann',
        practitionerName: 'Dr. Markus Lindner',
      },
      'appt-002'
    ),
  ];

  const encounters: Encounter[] = [
    {
      resourceType: 'Encounter',
      id: 'enc-001',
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
              code: 'EBM-35425',
              display: 'EBM-35425',
            },
          ],
        },
      ],
      subject: {
        reference: 'Patient/pat-hannah-keller',
        display: 'Hannah Keller',
      },
      participant: [
        {
          individual: {
            reference: 'Practitioner/prac-dr-weber',
            display: 'Dr. Clara Weber',
          },
        },
      ],
      appointment: [{ reference: 'Appointment/appt-001' }],
      period: {
        start: yesterdayStart.toISOString(),
        end: yesterdayEnd.toISOString(),
      },
      reasonCode: [
        {
          text: 'Kognitive Umstrukturierung bei beruflicher Erschöpfung; Entspannungsübungen vereinbart.',
        },
      ],
    },
  ];

  const claims: Claim[] = [
    {
      resourceType: 'Claim',
      id: 'clm-001',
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
        reference: 'Patient/pat-hannah-keller',
        display: 'Hannah Keller',
      },
      created: yesterdayEnd.toISOString(),
      provider: {
        reference: 'Practitioner/prac-dr-weber',
        display: 'Dr. Clara Weber',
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
            display: 'GKV',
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
                code: 'EBM-35425',
                display: 'Einzeltherapie Verhaltenstherapie (50 Min.)',
              },
            ],
            text: 'EBM-35425',
          },
          encounter: [{ reference: 'Encounter/enc-001' }],
          unitPrice: { value: 114.82, currency: 'EUR' },
          net: { value: 114.82, currency: 'EUR' },
        },
      ],
      total: {
        value: 114.82,
        currency: 'EUR',
      },
    },
  ];

  const consents: Consent[] = [
    {
      resourceType: 'Consent',
      id: 'cons-001',
      status: 'active',
      scope: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/consentscope',
            code: 'patient-privacy',
            display: 'DSGVO Privacy Consent',
          },
        ],
      },
      category: [
        {
          coding: [
            {
              system: 'http://loinc.org',
              code: '59284-0',
              display: 'Telemedicine Consent',
            },
          ],
        },
      ],
      patient: { reference: 'Patient/pat-hannah-keller', display: 'Hannah Keller' },
      dateTime: yesterdayStart.toISOString(),
      provision: {
        period: {
          start: yesterdayStart.toISOString(),
          end: new Date(now + 18 * 24 * 60 * 60_000).toISOString(),
        },
      },
    },
  ];

  const schedules: Schedule[] = [
    {
      resourceType: 'Schedule',
      id: 'sched-dr-weber',
      active: true,
      actor: [{ reference: 'Practitioner/prac-dr-weber', display: 'Dr. Clara Weber' }],
      planningHorizon: {
        start: tomorrowMorning.toISOString(),
        end: new Date(tomorrowMorning.getTime() + 7 * 24 * 60 * 60_000).toISOString(),
      },
      comment: 'Online-Sprechstunde Mo-Fr 09:00-17:00 CET',
    },
  ];

  return {
    practitioners,
    patients,
    appointments,
    encounters,
    claims,
    communications: [],
    tasks: [],
    claimResponses: [],
    invoices: [],
    consents,
    schedules,
    slots: [],
    auditEvents: [],
    counter: 100,
  };
}

function getOrInitMockDataset(): MockFhirDataset {
  if (!globalPraxisState.__praxisFhirMockDataset) {
    globalPraxisState.__praxisFhirMockDataset = buildSeedDataset();
  }
  return globalPraxisState.__praxisFhirMockDataset;
}

export function resetMockStore(): void {
  globalPraxisState.__praxisFhirMockDataset = buildSeedDataset();
}

export function getMockSnapshot(): MockFhirDataset {
  const ds = getOrInitMockDataset();
  return {
    practitioners: [...ds.practitioners],
    patients: [...ds.patients],
    appointments: [...ds.appointments],
    encounters: [...ds.encounters],
    claims: [...ds.claims],
    communications: [...ds.communications],
    tasks: [...ds.tasks],
    claimResponses: [...ds.claimResponses],
    invoices: [...ds.invoices],
    consents: [...ds.consents],
    schedules: [...ds.schedules],
    slots: [...ds.slots],
    auditEvents: [...ds.auditEvents],
    counter: ds.counter,
  };
}

export function persistMockFhirResource<T extends Resource>(resource: T): T {
  const ds = getOrInitMockDataset();
  ds.counter += 1;
  const prefix = resource.resourceType.toLowerCase().slice(0, 4);
  const assigned = {
    ...resource,
    id: resource.id ?? `${prefix}-${ds.counter}`,
  } as T;

  switch (assigned.resourceType) {
    case 'Patient':
      ds.patients = [assigned as Patient, ...ds.patients.filter((r) => r.id !== assigned.id)];
      break;
    case 'Practitioner':
      ds.practitioners = [
        assigned as Practitioner,
        ...ds.practitioners.filter((r) => r.id !== assigned.id),
      ];
      break;
    case 'Appointment':
      ds.appointments = [
        assigned as Appointment,
        ...ds.appointments.filter((r) => r.id !== assigned.id),
      ];
      break;
    case 'Encounter':
      ds.encounters = [
        assigned as Encounter,
        ...ds.encounters.filter((r) => r.id !== assigned.id),
      ];
      break;
    case 'Claim':
      ds.claims = [assigned as Claim, ...ds.claims.filter((r) => r.id !== assigned.id)];
      break;
    case 'Communication':
      ds.communications = [
        assigned as Communication,
        ...ds.communications.filter((r) => r.id !== assigned.id),
      ];
      break;
    case 'Task':
      ds.tasks = [assigned as Task, ...ds.tasks.filter((r) => r.id !== assigned.id)];
      break;
    case 'ClaimResponse':
      ds.claimResponses = [
        assigned as ClaimResponse,
        ...ds.claimResponses.filter((r) => r.id !== assigned.id),
      ];
      break;
    case 'Invoice':
      ds.invoices = [assigned as Invoice, ...ds.invoices.filter((r) => r.id !== assigned.id)];
      break;
    case 'Consent':
      ds.consents = [assigned as Consent, ...ds.consents.filter((r) => r.id !== assigned.id)];
      break;
    case 'Schedule':
      ds.schedules = [assigned as Schedule, ...ds.schedules.filter((r) => r.id !== assigned.id)];
      break;
    case 'Slot':
      ds.slots = [assigned as Slot, ...ds.slots.filter((r) => r.id !== assigned.id)];
      break;
    case 'AuditEvent':
      ds.auditEvents = [
        assigned as AuditEvent,
        ...ds.auditEvents.filter((r) => r.id !== assigned.id),
      ];
      break;
    default:
      break;
  }

  return assigned;
}

export async function getLiveMedplumClient(
  correlationId?: string
): Promise<MedplumClient | null> {
  const env = getEnv();
  if (env.FHIR_MODE !== 'medplum') {
    return null;
  }

  const clientId = env.NEXT_PUBLIC_MEDPLUM_CLIENT_ID;
  const clientSecret = env.MEDPLUM_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    logStructured(
      'WARNING',
      'fhir-store',
      'FHIR_MODE=medplum configured without client credentials; falling back to mock store',
      correlationId ?? createCorrelationId()
    );
    return null;
  }

  if (!globalPraxisState.__praxisMedplumClient) {
    globalPraxisState.__praxisMedplumClient = new MedplumClient({
      baseUrl: env.NEXT_PUBLIC_MEDPLUM_BASE_URL,
      clientId,
      clientSecret,
    });
  }

  if (!globalPraxisState.__praxisMedplumAuthPromise) {
    const client = globalPraxisState.__praxisMedplumClient;
    globalPraxisState.__praxisMedplumAuthPromise = client
      .startClientLogin(clientId, clientSecret)
      .then(() => undefined)
      .catch((error: unknown) => {
        globalPraxisState.__praxisMedplumAuthPromise = undefined;
        throw error;
      });
  }

  await globalPraxisState.__praxisMedplumAuthPromise;
  return globalPraxisState.__praxisMedplumClient;
}

function buildOverviewFromResources(params: {
  mode: 'mock' | 'medplum';
  practitioners: Practitioner[];
  patients: Patient[];
  appointments: Appointment[];
  encounters: Encounter[];
  claims: Claim[];
}): ClinicalOverviewResponse {
  const env = getEnv();
  const patientSummaries = params.patients.map(mapPatientToSummary);
  const practitionerSummaries = params.practitioners.map(mapPractitionerToSummary);

  const patientMap = new Map<string, string>(
    patientSummaries.map((patient) => [patient.id, patient.fullName])
  );
  const practitionerMap = new Map<string, string>(
    practitionerSummaries.map((practitioner) => [practitioner.id, practitioner.fullName])
  );

  const claimByEncounter = new Map<string, string>();
  for (const claim of params.claims) {
    const encRef = claim.item?.[0]?.encounter?.[0]?.reference;
    if (encRef && claim.id) {
      claimByEncounter.set(extractIdFromReference(encRef), claim.id);
    }
  }

  const lookup = {
    patients: patientMap,
    practitioners: practitionerMap,
    claimByEncounter,
  };

  const appointmentSummaries = params.appointments.map((appt) =>
    mapAppointmentToSummary(appt, lookup)
  );
  const encounterSummaries = params.encounters.map((enc) =>
    mapEncounterToSummary(enc, lookup)
  );
  const claimSummaries = params.claims.map((claim) => mapClaimToSummary(claim, lookup));

  const upcomingAppointments = appointmentSummaries.filter((appt) =>
    ['booked', 'arrived', 'pending', 'proposed'].includes(appt.status)
  ).length;
  const completedEncounters = encounterSummaries.filter(
    (enc) => enc.status === 'finished'
  ).length;
  const openClaimsEur = Number(
    claimSummaries
      .filter((claim) => claim.status === 'active')
      .reduce((acc, claim) => acc + claim.amountEur, 0)
      .toFixed(2)
  );

  return {
    mode: params.mode,
    region: env.GEMINI_REGION,
    videoProviderDefault: env.VIDEO_PROVIDER,
    kpis: {
      patients: patientSummaries.length,
      practitioners: practitionerSummaries.length,
      upcomingAppointments,
      completedEncounters,
      openClaimsEur,
      activeBots: ACTIVE_BOT_COUNT,
    },
    patients: patientSummaries,
    practitioners: practitionerSummaries,
    appointments: appointmentSummaries,
    encounters: encounterSummaries,
    claims: claimSummaries,
    generatedAt: new Date().toISOString(),
  };
}

export async function getClinicalOverview(
  correlationId?: string
): Promise<ClinicalOverviewResponse> {
  const cid = correlationId ?? createCorrelationId();
  const medplum = await getLiveMedplumClient(cid);

  if (medplum) {
    const [practitioners, patients, appointments, encounters, claims] = await Promise.all([
      medplum.searchResources('Practitioner', { _count: '50' }),
      medplum.searchResources('Patient', { _count: '50', _sort: '-_lastUpdated' }),
      medplum.searchResources('Appointment', { _count: '50', _sort: '-date' }),
      medplum.searchResources('Encounter', { _count: '50', _sort: '-date' }),
      medplum.searchResources('Claim', { _count: '50', _sort: '-created' }),
    ]);

    logStructured('INFO', 'fhir-store', 'Fetched clinical overview from Medplum', cid, {
      mode: 'medplum',
      patientCount: patients.length,
    });

    return buildOverviewFromResources({
      mode: 'medplum',
      practitioners,
      patients,
      appointments,
      encounters,
      claims,
    });
  }

  const ds = getOrInitMockDataset();
  return buildOverviewFromResources({
    mode: 'mock',
    practitioners: ds.practitioners,
    patients: ds.patients,
    appointments: ds.appointments,
    encounters: ds.encounters,
    claims: ds.claims,
  });
}

export async function createPatientResource(
  input: CreatePatientInput,
  correlationId?: string
): Promise<PatientSummary> {
  const cid = correlationId ?? createCorrelationId();
  const medplum = await getLiveMedplumClient(cid);

  if (medplum) {
    const created = await medplum.createResource(buildFhirPatient(input));
    logStructured('INFO', 'fhir-store', 'Created Patient resource in Medplum', cid, {
      resourceId: created.id,
      insuranceType: input.insuranceType,
    });
    return mapPatientToSummary(created);
  }

  const ds = getOrInitMockDataset();
  ds.counter += 1;
  const patient = buildFhirPatient(input, `pat-${ds.counter}`);
  ds.patients = [patient, ...ds.patients];

  logStructured('INFO', 'fhir-store', 'Created Patient resource in mock store', cid, {
    resourceId: patient.id,
    insuranceType: input.insuranceType,
  });

  return mapPatientToSummary(patient);
}

export async function createAppointmentResource(
  input: CreateAppointmentInput,
  correlationId?: string
): Promise<AppointmentSummary> {
  const cid = correlationId ?? createCorrelationId();
  const medplum = await getLiveMedplumClient(cid);

  if (medplum) {
    const created = await medplum.createResource(buildFhirAppointment(input, {}));
    logStructured('INFO', 'fhir-store', 'Created Appointment resource in Medplum', cid, {
      resourceId: created.id,
      sessionType: input.sessionType,
    });
    return mapAppointmentToSummary(created);
  }

  const ds = getOrInitMockDataset();
  const patient = ds.patients.find((p) => p.id === input.patientId);
  const practitioner = ds.practitioners.find((p) => p.id === input.practitionerId);
  const patientName = patient ? mapPatientToSummary(patient).fullName : input.patientId;
  const practitionerName = practitioner
    ? mapPractitionerToSummary(practitioner).fullName
    : input.practitionerId;

  ds.counter += 1;
  const appointment = buildFhirAppointment(
    input,
    { patientName, practitionerName },
    `appt-${ds.counter}`
  );
  ds.appointments = [appointment, ...ds.appointments];

  logStructured('INFO', 'fhir-store', 'Created Appointment resource in mock store', cid, {
    resourceId: appointment.id,
    sessionType: input.sessionType,
  });

  return mapAppointmentToSummary(appointment, {
    patients: new Map([[input.patientId, patientName]]),
    practitioners: new Map([[input.practitionerId, practitionerName]]),
  });
}

export async function createEncounterAndClaim(
  input: CreateEncounterInput,
  correlationId?: string
): Promise<{ encounter: EncounterSummary; claim: ClaimSummary }> {
  const cid = correlationId ?? createCorrelationId();
  const medplum = await getLiveMedplumClient(cid);

  if (medplum) {
    const createdEncounter = await medplum.createResource(buildFhirEncounter(input, {}));
    const encounterId = createdEncounter.id ?? `enc-${Date.now()}`;
    const createdClaim = await medplum.createResource(
      buildFhirClaim(input, encounterId, {})
    );

    logStructured('INFO', 'fhir-store', 'Created Encounter and Claim in Medplum', cid, {
      encounterId,
      claimId: createdClaim.id,
      gopCode: input.gopCode,
    });

    const claimByEncounter = new Map<string, string>();
    if (createdClaim.id) {
      claimByEncounter.set(encounterId, createdClaim.id);
    }

    return {
      encounter: mapEncounterToSummary(createdEncounter, { claimByEncounter }),
      claim: mapClaimToSummary(createdClaim),
    };
  }

  const ds = getOrInitMockDataset();
  const patient = ds.patients.find((p) => p.id === input.patientId);
  const practitioner = ds.practitioners.find((p) => p.id === input.practitionerId);
  const patientSummary = patient ? mapPatientToSummary(patient) : undefined;
  const practitionerName = practitioner
    ? mapPractitionerToSummary(practitioner).fullName
    : input.practitionerId;
  const patientName = patientSummary?.fullName ?? input.patientId;

  ds.counter += 1;
  const encounterId = `enc-${ds.counter}`;
  const encounter = buildFhirEncounter(
    input,
    { patientName, practitionerName },
    encounterId
  );

  ds.counter += 1;
  const claimId = `clm-${ds.counter}`;
  const claim = buildFhirClaim(
    input,
    encounterId,
    {
      patientName,
      practitionerName,
      insuranceType: patientSummary?.insuranceType ?? 'GKV',
    },
    claimId
  );

  if (input.appointmentId) {
    ds.appointments = ds.appointments.map((appt) =>
      appt.id === input.appointmentId ? { ...appt, status: 'fulfilled' } : appt
    );
  }

  ds.encounters = [encounter, ...ds.encounters];
  ds.claims = [claim, ...ds.claims];

  logStructured('INFO', 'fhir-store', 'Created Encounter and Claim in mock store', cid, {
    encounterId,
    claimId,
    gopCode: input.gopCode,
    amountEur: input.amountEur,
  });

  const lookup = {
    patients: new Map([[input.patientId, patientName]]),
    practitioners: new Map([[input.practitionerId, practitionerName]]),
    claimByEncounter: new Map([[encounterId, claimId]]),
  };

  return {
    encounter: mapEncounterToSummary(encounter, lookup),
    claim: mapClaimToSummary(claim, lookup),
  };
}
