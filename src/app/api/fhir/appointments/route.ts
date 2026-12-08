import { NextResponse } from 'next/server';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { createAppointmentSchema } from '@/lib/schemas';
import { createAppointmentResource, getClinicalOverview } from '@/modules/fhir/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const correlationId = createCorrelationId(request.headers.get('x-correlation-id'));

  try {
    const overview = await getClinicalOverview(correlationId);
    return NextResponse.json(
      {
        mode: overview.mode,
        appointments: overview.appointments,
        total: overview.appointments.length,
        correlationId,
      },
      {
        status: 200,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to list appointments';
    logStructured('ERROR', 'api:fhir:appointments', message, correlationId);
    return NextResponse.json(
      { error: 'Failed to list appointments', correlationId },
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

  const parsed = createAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    logStructured('WARNING', 'api:fhir:appointments', 'Appointment validation failed', correlationId, {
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
    const appointment = await createAppointmentResource(parsed.data, correlationId);
    return NextResponse.json(
      { appointment, correlationId },
      {
        status: 201,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create appointment';
    logStructured('ERROR', 'api:fhir:appointments', message, correlationId);
    return NextResponse.json(
      { error: 'Failed to create appointment', correlationId },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }
}
