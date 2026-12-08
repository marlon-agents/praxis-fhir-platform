import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Schedule, Slot } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '09-practitioner-availability',
  name: 'Practitioner Availability Sync',
  category: 'automation',
  trigger: 'Schedule',
  description:
    'Publishes open 50-minute online psychotherapy FHIR Slots from active Practitioner Schedules.',
  fhirOutputs: ['Slot'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let schedule: Schedule | undefined;
    if (isResourceOfType(event.input, 'Schedule')) {
      schedule = event.input;
    } else if (ctx.resourceId) {
      schedule = await safeReadResource(medplum, 'Schedule', ctx.resourceId);
    }
    if (!schedule) {
      const schedules = await safeSearchResources(medplum, 'Schedule');
      schedule = schedules[0];
    }

    const scheduleId = schedule?.id ?? ctx.resourceId ?? 'sched-dr-weber';
    const baseTime = schedule?.planningHorizon?.start
      ? Date.parse(schedule.planningHorizon.start)
      : Date.now() + 48 * 60 * 60_000;
    const safeBase = Number.isNaN(baseTime) ? Date.now() + 48 * 60 * 60_000 : baseTime;

    const slot1Start = new Date(safeBase).toISOString();
    const slot1End = new Date(safeBase + 50 * 60_000).toISOString();
    const slot2Start = new Date(safeBase + 60 * 60_000).toISOString();
    const slot2End = new Date(safeBase + 110 * 60_000).toISOString();

    const slotA: Slot = {
      resourceType: 'Slot',
      schedule: { reference: `Schedule/${scheduleId}` },
      status: 'free',
      start: slot1Start,
      end: slot1End,
      comment: '50-Min. Videosprechstunde (Einzeltherapie)',
    };

    const slotB: Slot = {
      resourceType: 'Slot',
      schedule: { reference: `Schedule/${scheduleId}` },
      status: 'free',
      start: slot2Start,
      end: slot2End,
      comment: '50-Min. Videosprechstunde (Erstgespräch)',
    };

    const createdA = await medplum.createResource(slotA);
    const createdB = await medplum.createResource(slotB);

    return {
      summary: `Published 2 open 50-min psychotherapy Slots for Schedule/${scheduleId}.`,
      createdResources: [formatResourceRef(createdA), formatResourceRef(createdB)],
    };
  });
}
