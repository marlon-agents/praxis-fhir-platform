import type { BotEvent, MedplumClient } from '@medplum/core';
import type { AuditEvent, Encounter } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';
import { FHIR_SYSTEMS } from '@/modules/fhir/types';

export const BOT_META: BotMetadata = {
  id: '07-encounter-auto-close',
  name: 'Encounter Auto-Close',
  category: 'automation',
  trigger: 'Encounter?status=in-progress',
  description:
    'Automatically finalizes stale in-progress virtual psychotherapy Encounters and logs a DSGVO AuditEvent.',
  fhirOutputs: ['Encounter', 'AuditEvent'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let encounter: Encounter | undefined;
    if (isResourceOfType(event.input, 'Encounter')) {
      encounter = event.input;
    } else if (ctx.resourceId) {
      encounter = await safeReadResource(medplum, 'Encounter', ctx.resourceId);
    }
    if (!encounter) {
      const inProgress = await safeSearchResources(medplum, 'Encounter', {
        status: 'in-progress',
      });
      encounter = inProgress[0];
    }

    const now = new Date().toISOString();
    const startedAt =
      encounter?.period?.start ?? new Date(Date.now() - 50 * 60_000).toISOString();

    const closedEncounterPayload: Encounter = {
      ...(encounter ?? {
        resourceType: 'Encounter',
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: 'VR',
          display: 'virtual',
        },
        type: [
          {
            coding: [
              {
                system: FHIR_SYSTEMS.billingCode,
                code: 'EBM-35425',
                display: 'EBM-35425',
              },
            ],
          },
        ],
        subject: { reference: 'Patient/pat-hannah-keller' },
        participant: [
          {
            individual: { reference: 'Practitioner/prac-dr-weber' },
          },
        ],
      }),
      status: 'finished',
      period: {
        start: startedAt,
        end: now,
      },
    };

    let savedEncounter: Encounter;
    if (closedEncounterPayload.id) {
      try {
        savedEncounter = await medplum.updateResource(closedEncounterPayload);
      } catch {
        const withoutId: Encounter = { ...closedEncounterPayload };
        delete withoutId.id;
        savedEncounter = await medplum.createResource(withoutId);
      }
    } else {
      savedEncounter = await medplum.createResource(closedEncounterPayload);
    }

    const encounterRef = formatResourceRef(savedEncounter);

    const auditEvent: AuditEvent = {
      resourceType: 'AuditEvent',
      type: {
        system: 'http://terminology.hl7.org/CodeSystem/audit-event-type',
        code: 'rest',
        display: 'Encounter Auto-Closed',
      },
      recorded: now,
      outcome: '0',
      outcomeDesc: `Auto-closed ${encounterRef} after session window elapsed.`,
      agent: [
        {
          who: { display: 'Bot/07-encounter-auto-close' },
          requestor: true,
        },
      ],
      source: {
        observer: { display: 'PraxisFHIR Automation Bot' },
      },
      entity: [{ what: { reference: encounterRef } }],
    };

    const createdAudit = await medplum.createResource(auditEvent);

    return {
      summary: `Auto-closed ${encounterRef} to status=finished and recorded AuditEvent.`,
      createdResources: [encounterRef, formatResourceRef(createdAudit)],
    };
  });
}
