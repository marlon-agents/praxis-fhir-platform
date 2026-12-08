import { getEnv } from '@/lib/env';
import { logStructured } from '@/lib/logger';
import { sanitizePhi } from './phi-sanitizer';

export type VoiceBriefingLocale = 'de' | 'en';
export type PhiPolicyErrorCode = 'CONFIRM_NO_PHI_REQUIRED' | 'PHI_DETECTED';

export interface VoiceBriefingInput {
  text: string;
  locale: VoiceBriefingLocale;
  confirmNoPhi: boolean;
  correlationId: string;
}

export interface VoiceBriefingResult {
  mode: 'mock' | 'live';
  voiceId: string;
  correlationId: string;
  dpaGuardPassed: true;
  mimeType: 'audio/mpeg';
  durationEstimateSec: number;
  audioBase64?: string;
  note: string;
}

const DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';
const ELEVENLABS_TIMEOUT_MS = 15_000;

export class PhiPolicyError extends Error {
  readonly statusCode = 422;
  readonly code: PhiPolicyErrorCode;
  readonly redactedCategories: string[];
  readonly redactionCount: number;
  readonly locale: VoiceBriefingLocale;

  constructor(options: {
    message: string;
    code: PhiPolicyErrorCode;
    locale: VoiceBriefingLocale;
    redactedCategories?: string[];
    redactionCount?: number;
  }) {
    super(options.message);
    this.name = 'PhiPolicyError';
    this.code = options.code;
    this.locale = options.locale;
    this.redactedCategories = options.redactedCategories ?? [];
    this.redactionCount = options.redactionCount ?? 0;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function estimateDurationSeconds(text: string): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0).length;
  // Average calm clinical narration speed ~2.4 words/sec (~144 wpm)
  return Math.max(2, Math.round(words / 2.4));
}

function buildConfirmErrorMessage(locale: VoiceBriefingLocale): string {
  if (locale === 'en') {
    return 'DSGVO / GDPR compliance block: explicit confirmation (confirmNoPhi=true) that the text contains no patient-identifying PHI is required before sending text to ElevenLabs.';
  }
  return 'DSGVO-Schutzblockade: Vor der Übermittlung an ElevenLabs muss ausdrücklich bestätigt werden (confirmNoPhi=true), dass der Text keine personenbezogenen Patientendaten (PHI) enthält.';
}

function buildPhiDetectedErrorMessage(
  locale: VoiceBriefingLocale,
  categories: string[],
): string {
  const categoryList = categories.join(', ');
  if (locale === 'en') {
    return `DSGVO / GDPR compliance block: potential PHI detected (${categoryList}). Transmission to ElevenLabs was blocked to protect patient confidentiality (Art. 9 GDPR / § 203 StGB). Remove identifying data and retry.`;
  }
  return `DSGVO-Schutzblockade: Mögliche personenbezogene Patientendaten (PHI) erkannt (${categoryList}). Die Übermittlung an ElevenLabs wurde zum Schutz der ärztlichen/psychotherapeutischen Schweigepflicht (Art. 9 DSGVO / § 203 StGB) blockiert. Bitte Identifikatoren entfernen.`;
}

async function callElevenLabsTts(
  apiKey: string,
  voiceId: string,
  text: string,
): Promise<string> {
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.6,
          similarity_boost: 0.75,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs API returned HTTP ${response.status}`);
    }

    const audioBuffer = await response.arrayBuffer();
    return Buffer.from(audioBuffer).toString('base64');
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateVoiceBriefing(
  input: VoiceBriefingInput,
): Promise<VoiceBriefingResult> {
  // HARD DSGVO GUARD 1: Explicit user confirmation required
  if (!input.confirmNoPhi) {
    throw new PhiPolicyError({
      message: buildConfirmErrorMessage(input.locale),
      code: 'CONFIRM_NO_PHI_REQUIRED',
      locale: input.locale,
    });
  }

  // HARD DSGVO GUARD 2: Automated PHI scan must be completely clean before leaving the platform
  const phiScan = sanitizePhi(input.text);
  if (phiScan.containsPhi) {
    logStructured(
      'WARNING',
      'ai.elevenlabs',
      'Blocked ElevenLabs TTS request due to detected PHI',
      input.correlationId,
      {
        redactionCount: phiScan.redactionCount,
        redactedCategories: phiScan.redactedCategories,
        locale: input.locale,
      },
    );
    throw new PhiPolicyError({
      message: buildPhiDetectedErrorMessage(
        input.locale,
        phiScan.redactedCategories,
      ),
      code: 'PHI_DETECTED',
      locale: input.locale,
      redactedCategories: phiScan.redactedCategories,
      redactionCount: phiScan.redactionCount,
    });
  }

  const env = getEnv();
  const voiceId = env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
  const apiKey = env.ELEVENLABS_API_KEY?.trim() || '';
  const durationEstimateSec = estimateDurationSeconds(input.text);

  if (apiKey.length > 0) {
    try {
      const audioBase64 = await callElevenLabsTts(apiKey, voiceId, input.text);
      logStructured(
        'INFO',
        'ai.elevenlabs',
        'Generated live ElevenLabs voice briefing after DSGVO PHI guard passed',
        input.correlationId,
        {
          mode: 'live',
          voiceId,
          locale: input.locale,
          durationEstimateSec,
        },
      );

      return {
        mode: 'live',
        voiceId,
        correlationId: input.correlationId,
        dpaGuardPassed: true,
        mimeType: 'audio/mpeg',
        durationEstimateSec,
        audioBase64,
        note:
          input.locale === 'en'
            ? 'ElevenLabs live audio briefing synthesized after passing the DSGVO zero-PHI policy check.'
            : 'ElevenLabs-Sprachausgabe im Live-Modus nach bestandener DSGVO-PHI-Prüfung erzeugt.',
      };
    } catch (error) {
      logStructured(
        'WARNING',
        'ai.elevenlabs',
        'ElevenLabs live synthesis failed; returning deterministic mock metadata',
        input.correlationId,
        {
          voiceId,
          locale: input.locale,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      );
    }
  }

  return {
    mode: 'mock',
    voiceId,
    correlationId: input.correlationId,
    dpaGuardPassed: true,
    mimeType: 'audio/mpeg',
    durationEstimateSec,
    note:
      input.locale === 'en'
        ? 'Mock voice briefing ready (ELEVENLABS_API_KEY not configured). DSGVO zero-PHI guard verified before synthesis.'
        : 'Mock-Sprachbriefing bereit (ELEVENLABS_API_KEY nicht konfiguriert). DSGVO-Prüfung auf PHI-Freiheit erfolgreich bestanden.',
  };
}
