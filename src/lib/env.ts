import { z } from 'zod';

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const optionalNonEmptyString = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(1).optional()
);

const optionalUrlString = z.preprocess(
  emptyToUndefined,
  z.string().trim().url().optional()
);

export const envSchema = z.object({
  FHIR_MODE: z.preprocess(
    emptyToUndefined,
    z.enum(['mock', 'medplum']).default('mock')
  ),
  NEXT_PUBLIC_MEDPLUM_BASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().trim().url().default('http://localhost:8103/')
  ),
  NEXT_PUBLIC_MEDPLUM_CLIENT_ID: optionalNonEmptyString,
  MEDPLUM_CLIENT_SECRET: optionalNonEmptyString,
  MEDPLUM_PROJECT_ID: optionalNonEmptyString,

  VIDEO_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['twilio', 'livekit', 'red']).default('twilio')
  ),
  TWILIO_ACCOUNT_SID: optionalNonEmptyString,
  TWILIO_API_KEY_SID: optionalNonEmptyString,
  TWILIO_API_KEY_SECRET: optionalNonEmptyString,

  LIVEKIT_URL: optionalUrlString,
  LIVEKIT_API_KEY: optionalNonEmptyString,
  LIVEKIT_API_SECRET: optionalNonEmptyString,

  RED_VIDEO_API_BASE_URL: optionalUrlString,
  RED_VIDEO_API_KEY: optionalNonEmptyString,
  RED_VIDEO_PRACTICE_ID: optionalNonEmptyString,

  GEMINI_API_KEY: optionalNonEmptyString,
  GEMINI_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('gemini-2.5-flash')
  ),
  GEMINI_REGION: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('europe-west3')
  ),

  ELEVENLABS_API_KEY: optionalNonEmptyString,
  ELEVENLABS_VOICE_ID: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('21m00Tcm4TlvDq8ikWAM')
  ),

  NEXT_PUBLIC_DEFAULT_LOCALE: z.preprocess(
    emptyToUndefined,
    z.enum(['de', 'en']).default('de')
  ),
  NEXT_PUBLIC_APP_ENV: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('local')
  ),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  return envSchema.parse({
    FHIR_MODE: source.FHIR_MODE,
    NEXT_PUBLIC_MEDPLUM_BASE_URL: source.NEXT_PUBLIC_MEDPLUM_BASE_URL,
    NEXT_PUBLIC_MEDPLUM_CLIENT_ID: source.NEXT_PUBLIC_MEDPLUM_CLIENT_ID,
    MEDPLUM_CLIENT_SECRET: source.MEDPLUM_CLIENT_SECRET,
    MEDPLUM_PROJECT_ID: source.MEDPLUM_PROJECT_ID,
    VIDEO_PROVIDER: source.VIDEO_PROVIDER,
    TWILIO_ACCOUNT_SID: source.TWILIO_ACCOUNT_SID,
    TWILIO_API_KEY_SID: source.TWILIO_API_KEY_SID,
    TWILIO_API_KEY_SECRET: source.TWILIO_API_KEY_SECRET,
    LIVEKIT_URL: source.LIVEKIT_URL,
    LIVEKIT_API_KEY: source.LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET: source.LIVEKIT_API_SECRET,
    RED_VIDEO_API_BASE_URL: source.RED_VIDEO_API_BASE_URL,
    RED_VIDEO_API_KEY: source.RED_VIDEO_API_KEY,
    RED_VIDEO_PRACTICE_ID: source.RED_VIDEO_PRACTICE_ID,
    GEMINI_API_KEY: source.GEMINI_API_KEY,
    GEMINI_MODEL: source.GEMINI_MODEL,
    GEMINI_REGION: source.GEMINI_REGION,
    ELEVENLABS_API_KEY: source.ELEVENLABS_API_KEY,
    ELEVENLABS_VOICE_ID: source.ELEVENLABS_VOICE_ID,
    NEXT_PUBLIC_DEFAULT_LOCALE: source.NEXT_PUBLIC_DEFAULT_LOCALE,
    NEXT_PUBLIC_APP_ENV: source.NEXT_PUBLIC_APP_ENV,
  });
}
