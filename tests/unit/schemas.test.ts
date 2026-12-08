import { describe, it, expect } from 'vitest';
import {
  createPatientSchema,
  createAppointmentSchema,
  createEncounterSchema,
  videoSessionRequestSchema,
  aiSummarizeRequestSchema,
  voiceBriefingRequestSchema,
  runBotRequestSchema,
} from '@/lib/schemas';

describe('Zod validation schemas', () => {
  describe('createPatientSchema', () => {
    const validPatient = {
      givenName: 'Hannah',
      familyName: 'Keller',
      birthDate: '1991-04-18',
      gender: 'female' as const,
      email: 'hannah.keller@beispiel.de',
      insuranceType: 'GKV' as const,
      insuranceNumber: 'A123456789',
      consentSigned: true as const,
    };

    it('accepts a valid German GKV patient payload', () => {
      const result = createPatientSchema.safeParse(validPatient);
      expect(result.success).toBe(true);
    });

    it('accepts PKV and Selbstzahler insurance types', () => {
      expect(
        createPatientSchema.safeParse({
          ...validPatient,
          insuranceType: 'PKV',
          insuranceNumber: 'PKV-9876543',
          gender: 'male',
        }).success,
      ).toBe(true);

      expect(
        createPatientSchema.safeParse({
          ...validPatient,
          insuranceType: 'Selbstzahler',
          insuranceNumber: 'SELF-0001',
          gender: 'other',
        }).success,
      ).toBe(true);
    });

    it('rejects missing DSGVO consentSigned', () => {
      const withoutConsent = {
        givenName: validPatient.givenName,
        familyName: validPatient.familyName,
        birthDate: validPatient.birthDate,
        gender: validPatient.gender,
        email: validPatient.email,
        insuranceType: validPatient.insuranceType,
        insuranceNumber: validPatient.insuranceNumber,
      };
      const result = createPatientSchema.safeParse(withoutConsent);
      expect(result.success).toBe(false);
    });

    it('rejects consentSigned set to false', () => {
      const result = createPatientSchema.safeParse({
        ...validPatient,
        consentSigned: false,
      });
      expect(result.success).toBe(false);
    });

    it('rejects malformed birthDate values', () => {
      for (const badDob of ['18.04.1991', '1991/04/18', 'not-a-date', '']) {
        const result = createPatientSchema.safeParse({
          ...validPatient,
          birthDate: badDob,
        });
        expect(result.success).toBe(false);
      }
    });

    it('rejects invalid email and out-of-range insuranceNumber', () => {
      expect(
        createPatientSchema.safeParse({
          ...validPatient,
          email: 'invalid-email',
        }).success,
      ).toBe(false);

      expect(
        createPatientSchema.safeParse({
          ...validPatient,
          insuranceNumber: '12345',
        }).success,
      ).toBe(false);

      expect(
        createPatientSchema.safeParse({
          ...validPatient,
          insuranceNumber: 'A'.repeat(21),
        }).success,
      ).toBe(false);
    });
  });

  describe('createAppointmentSchema', () => {
    const validAppointment = {
      patientId: 'pat-001',
      practitionerId: 'prac-001',
      start: '2026-06-15T10:00:00.000Z',
      sessionType: 'einzeltherapie' as const,
    };

    it('accepts valid payload and defaults durationMinutes to 50', () => {
      const result = createAppointmentSchema.safeParse(validAppointment);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.durationMinutes).toBe(50);
      }
    });

    it('accepts explicit duration and optional notes', () => {
      const result = createAppointmentSchema.safeParse({
        ...validAppointment,
        durationMinutes: 100,
        sessionType: 'erstgespraech',
        notes: 'Erstgespraech zur kognitiven Verhaltenstherapie',
      });
      expect(result.success).toBe(true);
    });

    it('rejects durationMinutes outside 25..100 or non-integer', () => {
      for (const badDuration of [20, 105, 50.5]) {
        expect(
          createAppointmentSchema.safeParse({
            ...validAppointment,
            durationMinutes: badDuration,
          }).success,
        ).toBe(false);
      }
    });

    it('rejects invalid start datetime, unknown sessionType, or oversized notes', () => {
      expect(
        createAppointmentSchema.safeParse({
          ...validAppointment,
          start: '15.06.2026 10:00',
        }).success,
      ).toBe(false);

      expect(
        createAppointmentSchema.safeParse({
          ...validAppointment,
          sessionType: 'unknown-session',
        }).success,
      ).toBe(false);

      expect(
        createAppointmentSchema.safeParse({
          ...validAppointment,
          notes: 'x'.repeat(401),
        }).success,
      ).toBe(false);
    });
  });

  describe('createEncounterSchema', () => {
    const validEncounter = {
      patientId: 'pat-001',
      practitionerId: 'prac-001',
      summary: 'Kognitive Umstrukturierung erfolgreich durchgefuehrt.',
    };

    it('accepts valid payload and applies default gopCode and amountEur', () => {
      const result = createEncounterSchema.safeParse(validEncounter);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.gopCode).toBe('EBM-35425');
        expect(result.data.amountEur).toBe(114.82);
      }
    });

    it('accepts explicit GOP code, appointmentId, and amountEur', () => {
      const result = createEncounterSchema.safeParse({
        ...validEncounter,
        appointmentId: 'appt-001',
        gopCode: 'GOP-870',
        amountEur: 134.06,
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid amountEur, gopCode, or summary length', () => {
      expect(
        createEncounterSchema.safeParse({
          ...validEncounter,
          amountEur: 0,
        }).success,
      ).toBe(false);

      expect(
        createEncounterSchema.safeParse({
          ...validEncounter,
          amountEur: 550,
        }).success,
      ).toBe(false);

      expect(
        createEncounterSchema.safeParse({
          ...validEncounter,
          gopCode: 'INVALID-999',
        }).success,
      ).toBe(false);

      expect(
        createEncounterSchema.safeParse({
          ...validEncounter,
          summary: 'kurz',
        }).success,
      ).toBe(false);

      expect(
        createEncounterSchema.safeParse({
          ...validEncounter,
          summary: 'a'.repeat(1001),
        }).success,
      ).toBe(false);
    });
  });

  describe('videoSessionRequestSchema', () => {
    it('accepts valid requests with and without providerOverride', () => {
      expect(
        videoSessionRequestSchema.safeParse({
          appointmentId: 'appt-001',
          participantRole: 'practitioner',
          participantId: 'prac-001',
        }).success,
      ).toBe(true);

      for (const providerOverride of ['twilio', 'livekit', 'red'] as const) {
        expect(
          videoSessionRequestSchema.safeParse({
            appointmentId: 'appt-001',
            participantRole: 'patient',
            participantId: 'pat-001',
            providerOverride,
          }).success,
        ).toBe(true);
      }
    });

    it('rejects invalid participantRole or providerOverride', () => {
      expect(
        videoSessionRequestSchema.safeParse({
          appointmentId: 'appt-001',
          participantRole: 'observer',
          participantId: 'obs-001',
        }).success,
      ).toBe(false);

      expect(
        videoSessionRequestSchema.safeParse({
          appointmentId: 'appt-001',
          participantRole: 'patient',
          participantId: 'pat-001',
          providerOverride: 'zoom',
        }).success,
      ).toBe(false);
    });
  });

  describe('aiSummarizeRequestSchema', () => {
    it('accepts valid sessionNotes and defaults locale to de and focus to soap', () => {
      const result = aiSummarizeRequestSchema.safeParse({
        sessionNotes: 'Patient berichtet ueber verbesserte Schlafhygiene in den letzten zwei Wochen.',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.locale).toBe('de');
        expect(result.data.focus).toBe('soap');
      }
    });

    it('accepts explicit locale and focus options', () => {
      const result = aiSummarizeRequestSchema.safeParse({
        sessionNotes: 'Structured exposure hierarchy discussed for social anxiety management.',
        locale: 'en',
        focus: 'risk-screening',
      });
      expect(result.success).toBe(true);
    });

    it('rejects too-short or too-long sessionNotes and unknown focus', () => {
      expect(
        aiSummarizeRequestSchema.safeParse({
          sessionNotes: 'Zu kurz',
        }).success,
      ).toBe(false);

      expect(
        aiSummarizeRequestSchema.safeParse({
          sessionNotes: 'a'.repeat(4001),
        }).success,
      ).toBe(false);

      expect(
        aiSummarizeRequestSchema.safeParse({
          sessionNotes: 'Ausreichend lange Sitzungsnotiz fuer den Testfall.',
          focus: 'diagnosis',
        }).success,
      ).toBe(false);
    });
  });

  describe('voiceBriefingRequestSchema', () => {
    it('accepts valid payload with confirmNoPhi: true and defaults locale to de', () => {
      const result = voiceBriefingRequestSchema.safeParse({
        text: 'Willkommen zur heutigen Achtsamkeitsuebung fuer die Abendroutine.',
        confirmNoPhi: true,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.locale).toBe('de');
      }
    });

    it('rejects confirmNoPhi set to false or missing', () => {
      expect(
        voiceBriefingRequestSchema.safeParse({
          text: 'Allgemeine Atemuebung ohne personenbezogene Daten.',
          confirmNoPhi: false,
        }).success,
      ).toBe(false);

      expect(
        voiceBriefingRequestSchema.safeParse({
          text: 'Allgemeine Atemuebung ohne personenbezogene Daten.',
        }).success,
      ).toBe(false);
    });

    it('rejects text shorter than 5 or longer than 600 chars', () => {
      expect(
        voiceBriefingRequestSchema.safeParse({
          text: 'Kurz',
          confirmNoPhi: true,
        }).success,
      ).toBe(false);

      expect(
        voiceBriefingRequestSchema.safeParse({
          text: 'a'.repeat(601),
          confirmNoPhi: true,
        }).success,
      ).toBe(false);
    });
  });

  describe('runBotRequestSchema', () => {
    it('accepts minimal and full bot execution requests', () => {
      expect(
        runBotRequestSchema.safeParse({
          botId: '04-claim-generator',
        }).success,
      ).toBe(true);

      expect(
        runBotRequestSchema.safeParse({
          botId: '04-claim-generator',
          resourceId: 'enc-001',
          idempotencyKey: 'claim-enc-001-v1',
        }).success,
      ).toBe(true);
    });

    it('rejects empty botId or out-of-range idempotencyKey', () => {
      expect(
        runBotRequestSchema.safeParse({
          botId: '',
        }).success,
      ).toBe(false);

      expect(
        runBotRequestSchema.safeParse({
          botId: '04-claim-generator',
          idempotencyKey: 'abc',
        }).success,
      ).toBe(false);

      expect(
        runBotRequestSchema.safeParse({
          botId: '04-claim-generator',
          idempotencyKey: 'k'.repeat(121),
        }).success,
      ).toBe(false);
    });
  });
});
