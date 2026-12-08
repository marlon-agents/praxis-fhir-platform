import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/env';
import { createCorrelationId } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));
  const env = getEnv();

  return NextResponse.json(
    {
      status: 'ok',
      mode: env.FHIR_MODE,
      region: env.GEMINI_REGION,
      videoProvider: env.VIDEO_PROVIDER,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    }
  );
}
