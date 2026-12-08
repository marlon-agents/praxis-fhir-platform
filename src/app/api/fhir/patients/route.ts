import { NextResponse } from 'next/server';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { createPatientSchema } from '@/lib/schemas';
import { createPatientResource, getClinicalOverview } from '@/modules/fhir/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));

  try {
    const overview = await getClinicalOverview(correlationId);
    return NextResponse.json(
      {
        mode: overview.mode,
        patients: overview.patients,
        total: overview.patients.length,
        correlationId,
      },
      {
        status: 200,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to list patients';
    logStructured('ERROR', 'api:fhir:patients', message, correlationId);
    return NextResponse.json(
      { error: 'Failed to list patients', correlationId },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body', correlationId },
      {
        status: 400,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }

  const parsed = createPatientSchema.safeParse(body);
  if (!parsed.success) {
    logStructured('WARNING', 'api:fhir:patients', 'Patient validation failed', correlationId, {
      issueCount: parsed.error.issues.length,
    });
    return NextResponse.json(
      {
        error: 'Validation failed',
        details: parsed.error.flatten(),
        correlationId,
      },
      {
        status: 400,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }

  try {
    const patient = await createPatientResource(parsed.data, correlationId);
    return NextResponse.json(
      { patient, correlationId },
      {
        status: 201,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create patient';
    logStructured('ERROR', 'api:fhir:patients', message, correlationId);
    return NextResponse.json(
      { error: 'Failed to create patient', correlationId },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }
}
