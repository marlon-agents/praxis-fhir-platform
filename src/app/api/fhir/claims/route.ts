import { NextResponse } from 'next/server';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { getClinicalOverview } from '@/modules/fhir/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));

  try {
    const overview = await getClinicalOverview(correlationId);
    return NextResponse.json(
      {
        mode: overview.mode,
        claims: overview.claims,
        total: overview.claims.length,
        correlationId,
      },
      {
        status: 200,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to list claims';
    logStructured('ERROR', 'api:fhir:claims', message, correlationId);
    return NextResponse.json(
      { error: 'Failed to list claims', correlationId },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }
}
