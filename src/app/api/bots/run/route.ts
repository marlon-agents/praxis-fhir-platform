import { NextResponse } from 'next/server';
import { BotNotFoundError, executeBotById } from '@bots/registry';
import { createCorrelationId, logStructured } from '@/lib/logger';
import { runBotRequestSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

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

  const parsed = runBotRequestSchema.safeParse(body);
  if (!parsed.success) {
    logStructured('WARNING', 'api:bots:run', 'Bot execution request validation failed', correlationId, {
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
    const result = await executeBotById({
      botId: parsed.data.botId,
      resourceId: parsed.data.resourceId,
      idempotencyKey: parsed.data.idempotencyKey,
      correlationId,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { 'X-Correlation-ID': result.correlationId },
    });
  } catch (error: unknown) {
    if (error instanceof BotNotFoundError) {
      return NextResponse.json(
        { error: error.message, botId: error.botId, correlationId },
        {
          status: 404,
          headers: { 'X-Correlation-ID': correlationId },
        }
      );
    }

    const message = error instanceof Error ? error.message : 'Bot execution failed';
    logStructured('ERROR', 'api:bots:run', message, correlationId, {
      botId: parsed.data.botId,
    });
    return NextResponse.json(
      { error: 'Bot execution failed', correlationId },
      {
        status: 500,
        headers: { 'X-Correlation-ID': correlationId },
      }
    );
  }
}
