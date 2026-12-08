import type { BotEvent, MedplumClient } from '@medplum/core';
import type { ExtractResource, Resource, ResourceType } from '@medplum/fhirtypes';
import { createCorrelationId, logStructured } from '@/lib/logger';
import type { BotExecutionInput, BotExecutionResult } from '@bots/shared/types';

interface GlobalBotCacheState {
  __praxisBotIdempotencyCache?: Map<string, BotExecutionResult>;
}

const globalBotCacheState = globalThis as typeof globalThis & GlobalBotCacheState;

function getIdempotencyCache(): Map<string, BotExecutionResult> {
  if (!globalBotCacheState.__praxisBotIdempotencyCache) {
    globalBotCacheState.__praxisBotIdempotencyCache = new Map<string, BotExecutionResult>();
  }
  return globalBotCacheState.__praxisBotIdempotencyCache;
}

export function resetIdempotencyCache(): void {
  getIdempotencyCache().clear();
}

export function getIdempotencyCacheSize(): number {
  return getIdempotencyCache().size;
}

export interface BotRunContext {
  botId: string;
  correlationId: string;
  idempotencyKey: string;
  resourceId?: string;
  inputRecord: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function readHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string | undefined {
  if (!headers) {
    return undefined;
  }
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      const normalized = Array.isArray(value) ? value[0] : value;
      if (typeof normalized === 'string' && normalized.trim().length > 0) {
        return normalized.trim();
      }
    }
  }
  return undefined;
}

export function extractBotContext(
  botId: string,
  event: BotEvent<unknown>
): BotRunContext {
  const inputRecord = asRecord(event.input);
  const inputCorrelationId =
    typeof inputRecord.correlationId === 'string' ? inputRecord.correlationId : undefined;
  const correlationId = createCorrelationId(
    readHeader(event.headers, 'x-correlation-id') ?? event.traceId ?? inputCorrelationId
  );

  const resourceId =
    typeof inputRecord.resourceId === 'string' && inputRecord.resourceId.trim().length > 0
      ? inputRecord.resourceId.trim()
      : typeof inputRecord.id === 'string' && inputRecord.id.trim().length > 0
        ? inputRecord.id.trim()
        : undefined;

  const explicitIdempotencyKey =
    readHeader(event.headers, 'x-idempotency-key') ??
    (typeof inputRecord.idempotencyKey === 'string' && inputRecord.idempotencyKey.trim().length > 0
      ? inputRecord.idempotencyKey.trim()
      : undefined);

  const idempotencyKey =
    explicitIdempotencyKey ??
    (resourceId ? `${botId}:resource:${resourceId}` : `${botId}:run:${correlationId}`);

  return {
    botId,
    correlationId,
    idempotencyKey,
    resourceId,
    inputRecord,
  };
}

export function createBotEvent(
  botId: string,
  input: BotExecutionInput
): BotEvent<unknown> {
  const correlationId = createCorrelationId(input.correlationId);
  const headers: Record<string, string> = {
    'x-correlation-id': correlationId,
  };
  if (input.idempotencyKey) {
    headers['x-idempotency-key'] = input.idempotencyKey;
  }

  return {
    bot: { reference: `Bot/${botId}` },
    contentType: 'application/fhir+json',
    input: {
      ...(input.payload ?? {}),
      ...(input.resourceId ? { resourceId: input.resourceId } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      correlationId,
    },
    secrets: {},
    headers,
    traceId: correlationId,
  };
}

export function formatResourceRef(resource: {
  resourceType: string;
  id?: string;
}): string {
  return `${resource.resourceType}/${resource.id ?? 'created'}`;
}

export async function safeReadResource<K extends ResourceType>(
  medplum: MedplumClient,
  resourceType: K,
  id?: string
): Promise<ExtractResource<K> | undefined> {
  if (!id) {
    return undefined;
  }
  try {
    return await medplum.readResource(resourceType, id);
  } catch {
    return undefined;
  }
}

export async function safeSearchResources<K extends ResourceType>(
  medplum: MedplumClient,
  resourceType: K,
  query?: Record<string, string>
): Promise<ExtractResource<K>[]> {
  try {
    return await medplum.searchResources(resourceType, query);
  } catch {
    return [];
  }
}

export function isResourceOfType<K extends ResourceType>(
  value: unknown,
  resourceType: K
): value is ExtractResource<K> {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as Partial<Resource>).resourceType === resourceType
  );
}

export async function runIdempotentBot(
  botId: string,
  event: BotEvent<unknown>,
  execute: (ctx: BotRunContext) => Promise<{ summary: string; createdResources: string[] }>
): Promise<BotExecutionResult> {
  const startedAt = Date.now();
  const ctx = extractBotContext(botId, event);
  const cache = getIdempotencyCache();
  const cacheKey = `${botId}::${ctx.idempotencyKey}`;

  const existing = cache.get(cacheKey);
  if (existing) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    logStructured('INFO', `bot:${botId}`, 'Idempotent replay suppressed duplicate execution', ctx.correlationId, {
      botId,
      idempotencyKey: ctx.idempotencyKey,
      deduplicated: true,
    });
    return {
      ...existing,
      correlationId: ctx.correlationId,
      deduplicated: true,
      durationMs,
    };
  }

  const outcome = await execute(ctx);
  const durationMs = Math.max(1, Date.now() - startedAt);
  const result: BotExecutionResult = {
    ok: true,
    botId,
    correlationId: ctx.correlationId,
    idempotencyKey: ctx.idempotencyKey,
    deduplicated: false,
    summary: outcome.summary,
    createdResources: outcome.createdResources,
    durationMs,
  };

  cache.set(cacheKey, result);

  logStructured('INFO', `bot:${botId}`, 'Bot executed successfully', ctx.correlationId, {
    botId,
    idempotencyKey: ctx.idempotencyKey,
    createdCount: outcome.createdResources.length,
    durationMs,
  });

  return result;
}
