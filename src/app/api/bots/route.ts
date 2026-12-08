import { NextResponse } from 'next/server';
import { listBotsMetadata } from '@bots/registry';
import { createCorrelationId } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));
  return NextResponse.json(
    {
      bots: listBotsMetadata(),
    },
    {
      status: 200,
      headers: {
        'X-Correlation-ID': correlationId,
      },
    }
  );
}
