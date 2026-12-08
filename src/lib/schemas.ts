import { z } from 'zod';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})?$/;

function isValidCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function isValidIsoDateTime(value: string): boolean {
  if (!ISO_DATETIME_PATTERN.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  if (!isValidCalendarDate(datePart)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

export const createPatientSchema = z.object({
  givenName: z.string().trim().min(1, 'Vorname ist erforderlich.').max(80),
  familyName: z.string().trim().min(1, 'Nachname ist erforderlich.').max(80),
  birthDate: z
    .string()
    .trim()
    .regex(ISO_DATE_PATTERN, 'Geburtsdatum muss im Format YYYY-MM-DD vorliegen.')
    .refine(isValidCalendarDate, 'Geburtsdatum ist kein gültiges Kalenderdatum.'),
  gender: z.enum(['female', 'male', 'other', 'unknown']),
  email: z.string().trim().email('Bitte eine gültige E-Mail-Adresse eingeben.').max(160),
  insuranceType: z.enum(['GKV', 'PKV', 'Selbstzahler']),
  insuranceNumber: z
    .string()
    .trim()
    .min(6, 'Versichertennummer muss mindestens 6 Zeichen enthalten.')
    .max(20, 'Versichertennummer darf maximal 20 Zeichen enthalten.'),
  consentSigned: z
    .boolean()
    .refine((value) => value === true, {
      message: 'DSGVO-Einwilligung muss bestätigt werden (consentSigned must be true).',
    }),
});

export const createAppointmentSchema = z.object({
  patientId: z.string().trim().min(1, 'Patient ist erforderlich.').max(100),
  practitionerId: z.string().trim().min(1, 'Therapeut:in ist erforderlich.').max(100),
  start: z
    .string()
    .trim()
    .refine(isValidIsoDateTime, 'Startzeitpunkt muss ein gültiges ISO-8601-Datum sein.'),
  durationMinutes: z.coerce
    .number()
    .int('Dauer muss eine ganze Zahl in Minuten sein.')
    .min(25, 'Mindestdauer beträgt 25 Minuten.')
    .max(100, 'Maximaldauer beträgt 100 Minuten.')
    .default(50),
  sessionType: z.enum([
    'erstgespraech',
    'einzeltherapie',
    'akutbehandlung',
    'gruppentherapie',
  ]),
  notes: z.string().trim().max(400, 'Notizen dürfen maximal 400 Zeichen enthalten.').optional(),
});

export const createEncounterSchema = z.object({
  patientId: z.string().trim().min(1, 'Patient ist erforderlich.').max(100),
  practitionerId: z.string().trim().min(1, 'Therapeut:in ist erforderlich.').max(100),
  appointmentId: z.string().trim().min(1).max(100).optional(),
  gopCode: z
    .enum(['GOP-870', 'GOP-812', 'EBM-35151', 'EBM-35425'])
    .default('EBM-35425'),
  amountEur: z.coerce
    .number()
    .positive('Betrag muss größer als 0 EUR sein.')
    .max(500, 'Betrag darf maximal 500 EUR betragen.')
    .default(114.82),
  summary: z
    .string()
    .trim()
    .min(5, 'Zusammenfassung muss mindestens 5 Zeichen enthalten.')
    .max(1000, 'Zusammenfassung darf maximal 1000 Zeichen enthalten.'),
});

export const videoSessionRequestSchema = z.object({
  appointmentId: z.string().trim().min(1, 'Termin-ID ist erforderlich.').max(100),
  participantRole: z.enum(['practitioner', 'patient']),
  participantId: z.string().trim().min(1, 'Teilnehmer-ID ist erforderlich.').max(100),
  providerOverride: z.enum(['twilio', 'livekit', 'red']).optional(),
});

export const aiSummarizeRequestSchema = z.object({
  sessionNotes: z
    .string()
    .trim()
    .min(15, 'Sitzungsnotizen müssen mindestens 15 Zeichen enthalten.')
    .max(4000, 'Sitzungsnotizen dürfen maximal 4000 Zeichen enthalten.'),
  locale: z.enum(['de', 'en']).default('de'),
  focus: z.enum(['soap', 'homework', 'risk-screening']).default('soap'),
});

export const voiceBriefingRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Text muss mindestens 5 Zeichen enthalten.')
    .max(600, 'Text darf maximal 600 Zeichen enthalten.'),
  locale: z.enum(['de', 'en']).default('de'),
  confirmNoPhi: z.literal(true, {
    errorMap: () => ({
      message: 'Bestätigung ohne personenbezogene Daten (confirmNoPhi: true) ist erforderlich.',
    }),
  }),
});

export const runBotRequestSchema = z.object({
  botId: z.string().trim().min(1, 'Bot-ID ist erforderlich.').max(100),
  resourceId: z.string().trim().min(1).max(120).optional(),
  idempotencyKey: z
    .string()
    .trim()
    .min(4, 'Idempotency-Key muss mindestens 4 Zeichen enthalten.')
    .max(120, 'Idempotency-Key darf maximal 120 Zeichen enthalten.')
    .optional(),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type CreateAppointmentFormValues = z.input<typeof createAppointmentSchema>;
export type CreateEncounterInput = z.infer<typeof createEncounterSchema>;
export type CreateEncounterFormValues = z.input<typeof createEncounterSchema>;
export type VideoSessionRequestInput = z.infer<typeof videoSessionRequestSchema>;
export type AiSummarizeRequestInput = z.infer<typeof aiSummarizeRequestSchema>;
export type VoiceBriefingRequestInput = z.infer<typeof voiceBriefingRequestSchema>;
export type RunBotRequestInput = z.infer<typeof runBotRequestSchema>;
