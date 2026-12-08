import { NextRequest, NextResponse } from 'next/server';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { aiSummarizeRequestSchema } from '@/lib/schemas';
import { generateClinicalSummary } from '@/modules/ai/gemini-eu';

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

  const parsed = aiSummarizeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Ungültige Anfrage für KI-Zusammenfassung / Invalid clinical summary request.',
        details: parsed.error.flatten().fieldErrors,
        correlationId,
      },
      {
        status: 400,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }

  try {
    logStructured(
      'INFO',
      'api.ai.summarize',
      'Generating EU clinical summary with mandatory PHI pseudonymization',
      correlationId,
      {
        locale: parsed.data.locale,
        focus: parsed.data.focus,
        inputLength: parsed.data.sessionNotes.length,
      },
    );

    const summary = await generateClinicalSummary({
      sessionNotes: parsed.data.sessionNotes,
      locale: parsed.data.locale,
      focus: parsed.data.focus,
      correlationId,
    });

    logStructured(
      'INFO',
      'api.ai.summarize',
      'Completed EU clinical summary',
      correlationId,
      {
        mode: summary.mode,
        region: summary.region,
        model: summary.model,
        redactionCount: summary.redactionCount,
        redactedCategories: summary.redactedCategories,
      },
    );

    return NextResponse.json(summary, {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    });
  } catch (error) {
    logStructured(
      'ERROR',
      'api.ai.summarize',
      'Failed to generate clinical summary',
      correlationId,
      {
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      },
    );

    return NextResponse.json(
      {
        error: 'KI-Zusammenfassung konnte nicht erstellt werden / Failed to generate clinical summary.',
        correlationId,
      },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }
}
