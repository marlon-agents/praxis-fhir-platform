import type { BotEvent, MedplumClient } from '@medplum/core';

export type BotCategory = 'notifications' | 'billing' | 'automation';

export interface BotMetadata {
  id: string;
  name: string;
  category: BotCategory;
  trigger: string;
  description: string;
  fhirOutputs: string[];
}

export interface BotExecutionInput {
  botId: string;
  resourceId?: string;
  idempotencyKey?: string;
  correlationId?: string;
  payload?: Record<string, unknown>;
}

export interface BotExecutionResult {
  ok: boolean;
  botId: string;
  correlationId: string;
  idempotencyKey: string;
  deduplicated: boolean;
  summary: string;
  createdResources: string[];
  durationMs: number;
}

export type MedplumBotHandler = (
  medplum: MedplumClient,
  event: BotEvent<unknown>
) => Promise<BotExecutionResult>;

export interface RegisteredBot extends BotMetadata {
  handler: MedplumBotHandler;
}
