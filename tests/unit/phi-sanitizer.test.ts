import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sanitizePhi } from '@/modules/ai/phi-sanitizer';
import { generateVoiceBriefing, PhiPolicyError } from '@/modules/ai/elevenlabs';
import { generateClinicalSummary } from '@/modules/ai/gemini-eu';

describe('PHI Sanitizer & EU AI/Voice Compliance Guard', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalElevenLabsKey = process.env.ELEVENLABS_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;
  });

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }

    if (originalElevenLabsKey === undefined) {
      delete process.env.ELEVENLABS_API_KEY;
    } else {
      process.env.ELEVENLABS_API_KEY = originalElevenLabsKey;
    }
  });

  describe('sanitizePhi()', () => {
    it('redacts emails, German phone numbers, dates/DOB, GKV/PKV insurance IDs, and person names while preserving clinical context', () => {
      const rawClinicalNote = [
        'Frau Hannah Keller, geb. 18.04.1991 (ISO: 1991-04-18), Versichertennummer A123456789.',
        'Kontakt: hannah.keller@beispiel.de, Telefon +49 30 12345678.',
        'Rueckfrage auch an Herr Markus Weber (PKV P987654321, Mobil 0176 98765432).',
        'Klinischer Befund: Anhaltende Schlafstoerungen, kognitive Umstrukturierung und Expositionsuebung gut toleriert.',
      ].join(' ');

      const result = sanitizePhi(rawClinicalNote);

      expect(result.containsPhi).toBe(true);
      expect(result.redactionCount).toBeGreaterThanOrEqual(5);
      expect(result.redactedCategories.length).toBeGreaterThanOrEqual(5);

      // Raw PHI must not remain in sanitized text
      expect(result.sanitizedText).not.toContain('Hannah Keller');
      expect(result.sanitizedText).not.toContain('Markus Weber');
      expect(result.sanitizedText).not.toContain('hannah.keller@beispiel.de');
      expect(result.sanitizedText).not.toContain('18.04.1991');
      expect(result.sanitizedText).not.toContain('1991-04-18');
      expect(result.sanitizedText).not.toContain('A123456789');
      expect(result.sanitizedText).not.toContain('P987654321');
      expect(result.sanitizedText).not.toContain('+49 30 12345678');
      expect(result.sanitizedText).not.toContain('0176 98765432');

      // Deterministic pseudonym tokens are inserted
      expect(result.sanitizedText).toMatch(/\[EMAIL_\d+\]/);
      expect(result.sanitizedText).toMatch(/\[PHONE_\d+\]/);
      expect(result.sanitizedText).toMatch(/\[DATE_\d+\]/);
      expect(result.sanitizedText).toMatch(/\[INSURANCE_ID_\d+\]/);
      expect(result.sanitizedText).toMatch(/\[PERSON_\d+\]/);

      // Clinical context remains intact for AI reflection
      expect(result.sanitizedText).toContain('Schlafstoerungen');
      expect(result.sanitizedText).toContain('kognitive Umstrukturierung');
      expect(result.sanitizedText).toContain('Expositionsuebung');
    });

    it('redacts explicit "Patient <Name>" strings', () => {
      const result = sanitizePhi(
        'Patient Lukas Brandt berichtet ueber reduzierte Panikattacken nach Atemuebung.',
      );

      expect(result.containsPhi).toBe(true);
      expect(result.sanitizedText).not.toContain('Lukas Brandt');
      expect(result.sanitizedText).toMatch(/\[PERSON_\d+\]/);
      expect(result.sanitizedText).toContain('Panikattacken');
    });

    it('returns containsPhi=false and zero redactions for anonymized clinical text', () => {
      const cleanText =
        'Die heutige Sitzung fokussierte auf Achtsamkeit, Abendroutine und Stressbewaeltigung im Alltag.';
      const result = sanitizePhi(cleanText);

      expect(result.containsPhi).toBe(false);
      expect(result.redactionCount).toBe(0);
      expect(result.redactedCategories).toHaveLength(0);
      expect(result.sanitizedText).toBe(cleanText);
    });
  });

  describe('ElevenLabs generateVoiceBriefing() DSGVO / PHI guard', () => {
    it('throws PhiPolicyError when confirmNoPhi is false even for clean text', async () => {
      await expect(
        generateVoiceBriefing({
          text: 'Willkommen zur heutigen Atemuebung fuer ruhigen Schlaf.',
          locale: 'de',
          confirmNoPhi: false,
          correlationId: 'corr-voice-no-confirm',
        }),
      ).rejects.toThrow(PhiPolicyError);
    });

    it('throws PhiPolicyError when PHI is detected despite confirmNoPhi=true', async () => {
      const phiSamples = [
        'Hallo Frau Hannah Keller, willkommen zur Sitzung.',
        'Bitte schreiben Sie an patient@beispiel.de fuer Rueckfragen.',
        'Ihre Versichertennummer A123456789 wurde geprueft.',
        'Rueckruf unter +49 30 98765432 vereinbart.',
        'Geburtsdatum 18.04.1991 im Protokoll vermerkt.',
      ];

      for (const sample of phiSamples) {
        await expect(
          generateVoiceBriefing({
            text: sample,
            locale: 'de',
            confirmNoPhi: true,
            correlationId: 'corr-voice-phi-block',
          }),
        ).rejects.toThrow(PhiPolicyError);
      }
    });

    it('succeeds in mock mode when confirmNoPhi=true and text contains no PHI', async () => {
      const result = await generateVoiceBriefing({
        text: 'Willkommen zur gefuehrten Entspannungsuebung. Atmen Sie ruhig ein und langsam aus.',
        locale: 'de',
        confirmNoPhi: true,
        correlationId: 'corr-voice-clean-001',
      });

      expect(result.mode).toBe('mock');
      expect(result.dpaGuardPassed).toBe(true);
      expect(result.correlationId).toBe('corr-voice-clean-001');
      expect(result.mimeType).toBe('audio/mpeg');
      expect(result.durationEstimateSec).toBeGreaterThan(0);
      expect(result.voiceId.length).toBeGreaterThan(0);
    });
  });

  describe('Gemini EU generateClinicalSummary() PHI redaction integration', () => {
    it('pseudonymizes PHI before generating a structured EU clinical summary in mock mode', async () => {
      const summary = await generateClinicalSummary({
        sessionNotes:
          'Frau Hannah Keller, geb. 18.04.1991, A123456789, zeigt Fortschritte bei der Schlafhygiene und Expositionsuebung.',
        locale: 'de',
        focus: 'soap',
        correlationId: 'corr-gemini-001',
      });

      expect(summary.mode).toBe('mock');
      expect(summary.region).toBe('europe-west3');
      expect(summary.correlationId).toBe('corr-gemini-001');
      expect(summary.redactionCount).toBeGreaterThanOrEqual(3);
      expect(summary.sanitizedInput).not.toContain('Hannah Keller');
      expect(summary.sanitizedInput).not.toContain('18.04.1991');
      expect(summary.sanitizedInput).not.toContain('A123456789');
      expect(summary.structuredOutput.title.length).toBeGreaterThan(0);
      expect(summary.structuredOutput.sections.length).toBeGreaterThan(0);
      expect(summary.structuredOutput.clinicalDisclaimer.length).toBeGreaterThan(0);
    });
  });
});
