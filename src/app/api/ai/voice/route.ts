import { NextRequest, NextResponse } from 'next/server';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { voiceBriefingRequestSchema } from '@/lib/schemas';
import {
  generateVoiceBriefing,
  PhiPolicyError,
} from '@/modules/ai/elevenlabs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const correlationId = createCorrelationId(
    request.headers.get('x-correlation-id'),
  );

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: 'Ungültiger JSON-Body / Invalid JSON request body.',
        correlationId,
      },
      {
        status: 400,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }

  const parsed = voiceBriefingRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const onlyConfirmNoPhiFailed =
      Boolean(fieldErrors.confirmNoPhi?.length) &&
      !fieldErrors.text?.length &&
      !fieldErrors.locale?.length;

    if (onlyConfirmNoPhiFailed) {
      const requestedLocale =
        rawBody &&
        typeof rawBody === 'object' &&
        (rawBody as Record<string, unknown>).locale === 'en'
          ? 'en'
          : 'de';

      const complianceMessage =
        requestedLocale === 'en'
          ? 'DSGVO / GDPR compliance block: explicit confirmation (confirmNoPhi=true) is required before sending text to ElevenLabs.'
          : 'DSGVO-Schutzblockade: Vor der Übermittlung an ElevenLabs ist die ausdrückliche Bestätigung (confirmNoPhi=true) erforderlich, dass keine Patientendaten enthalten sind.';

      logStructured(
        'WARNING',
        'api.ai.voice',
        'Rejected ElevenLabs request without confirmNoPhi confirmation',
        correlationId,
        { code: 'CONFIRM_NO_PHI_REQUIRED', locale: requestedLocale },
      );

      return NextResponse.json(
        {
          error: complianceMessage,
          code: 'CONFIRM_NO_PHI_REQUIRED',
          correlationId,
        },
        {
          status: 422,
          headers: { 'X-Correlation-ID': correlationId },
        },
      );
    }

    return NextResponse.json(
      {
        error: 'Ungültige Sprachbriefing-Anfrage / Invalid voice briefing request.',
        details: fieldErrors,
        correlationId,
      },
      {
        status: 400,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }

  try {
    const result = await generateVoiceBriefing({
      text: parsed.data.text,
      locale: parsed.data.locale,
      confirmNoPhi: parsed.data.confirmNoPhi,
      correlationId,
    });

    logStructured(
      'INFO',
      'api.ai.voice',
      'Generated voice briefing after passing DSGVO PHI guard',
      correlationId,
      {
        mode: result.mode,
        voiceId: result.voiceId,
        locale: parsed.data.locale,
        durationEstimateSec: result.durationEstimateSec,
      },
    );

    return NextResponse.json(result, {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    });
  } catch (error) {
    if (error instanceof PhiPolicyError) {
      logStructured(
        'WARNING',
        'api.ai.voice',
        'Voice briefing blocked by DSGVO PHI policy guard',
        correlationId,
        {
          code: error.code,
          redactionCount: error.redactionCount,
          redactedCategories: error.redactedCategories,
          locale: error.locale,
        },
      );

      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          redactedCategories: error.redactedCategories,
          redactionCount: error.redactionCount,
          correlationId,
        },
        {
          status: 422,
          headers: { 'X-Correlation-ID': correlationId },
        },
      );
    }

    logStructured(
      'ERROR',
      'api.ai.voice',
      'Failed to generate voice briefing',
      correlationId,
      {
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      },
    );

    return NextResponse.json(
      {
        error: 'Sprachbriefing konnte nicht erstellt werden / Failed to generate voice briefing.',
        correlationId,
      },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }
}
