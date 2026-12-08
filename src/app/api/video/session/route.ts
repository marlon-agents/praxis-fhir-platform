import { NextRequest, NextResponse } from 'next/server';
import { getEnv } from '@/lib/env';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { videoSessionRequestSchema } from '@/lib/schemas';
import { getVideoProvider, listVideoProviders } from '@/modules/video';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const correlationId = createCorrelationId(
    request.headers.get('x-correlation-id'),
  );
  const env = getEnv();

  return NextResponse.json(
    {
      defaultProvider: env.VIDEO_PROVIDER,
      providers: listVideoProviders(),
    },
    {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    },
  );
}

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

  const parsed = videoSessionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Ungültige Video-Sitzungsanfrage / Invalid video session request.',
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
    const provider = getVideoProvider(parsed.data.providerOverride);
    const session = await provider.createSession({
      appointmentId: parsed.data.appointmentId,
      participantRole: parsed.data.participantRole,
      participantId: parsed.data.participantId,
      correlationId,
    });

    logStructured(
      'INFO',
      'api.video.session',
      'Created telemedicine video session',
      correlationId,
      {
        provider: session.provider,
        mode: session.mode,
        kbwCertified: session.kbwCertified,
        appointmentId: parsed.data.appointmentId,
        participantRole: parsed.data.participantRole,
      },
    );

    return NextResponse.json(session, {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    });
  } catch (error) {
    logStructured(
      'ERROR',
      'api.video.session',
      'Failed to create telemedicine video session',
      correlationId,
      {
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      },
    );

    return NextResponse.json(
      {
        error: 'Videositzung konnte nicht erstellt werden / Failed to create video session.',
        correlationId,
      },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      },
    );
  }
}
