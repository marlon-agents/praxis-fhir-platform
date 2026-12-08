import type { BotEvent, MedplumClient } from '@medplum/core';
import type { AuditEvent, Communication, Encounter, Task } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '03-crisis-escalation',
  name: 'Crisis Escalation Protocol',
  category: 'notifications',
  trigger: 'Encounter?priority=stat',
  description:
    'Triggers immediate STAT safety workflow: clinician escalation Task, emergency resource Communication (116 117 / TelefonSeelsorge), and AuditEvent.',
  fhirOutputs: ['Task', 'Communication', 'AuditEvent'],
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
      const encounters = await safeSearchResources(medplum, 'Encounter');
      encounter = encounters[0];
    }

    const encounterId = encounter?.id ?? ctx.resourceId ?? 'enc-001';
    const patientRef = encounter?.subject?.reference ?? 'Patient/pat-hannah-keller';
    const now = new Date().toISOString();

    const escalationTask: Task = {
      resourceType: 'Task',
      status: 'requested',
      intent: 'order',
      priority: 'stat',
      code: {
        coding: [
          {
            system: 'https://praxis-fhir.de/fhir/CodeSystem/task-type',
            code: 'crisis-escalation',
            display: 'Akute Krisenintervention',
          },
        ],
      },
      description: `STAT clinician review required for Encounter/${encounterId}. Verify safety plan and German emergency escalation protocol.`,
      for: { reference: patientRef },
      focus: { reference: `Encounter/${encounterId}` },
      authoredOn: now,
    };

    const crisisNotice: Communication = {
      resourceType: 'Communication',
      status: 'completed',
      priority: 'stat',
      category: [
        {
          coding: [
            {
              system: 'https://praxis-fhir.de/fhir/CodeSystem/notification-type',
              code: 'crisis-escalation-alert',
              display: 'Krisenprotokoll-Benachrichtigung',
            },
          ],
        },
      ],
      subject: { reference: patientRef },
      about: [{ reference: `Encounter/${encounterId}` }],
      sent: now,
      payload: [
        {
          contentString:
            'Krisenprotokoll aktiviert: Bereitschaftsdienst informiert. Bei unmittelbarer Gefährdung Notruf 112, Ärztlicher Bereitschaftsdienst 116 117 oder TelefonSeelsorge 0800 111 0 111.',
        },
      ],
    };

    const auditEvent: AuditEvent = {
      resourceType: 'AuditEvent',
      type: {
        system: 'http://terminology.hl7.org/CodeSystem/audit-event-type',
        code: 'rest',
        display: 'Crisis Escalation Triggered',
      },
      recorded: now,
      outcome: '0',
      outcomeDesc: `Crisis escalation workflow logged for Encounter/${encounterId} (correlationId=${ctx.correlationId}).`,
      agent: [
        {
          who: { display: 'Bot/03-crisis-escalation' },
          requestor: true,
        },
      ],
      source: {
        observer: { display: 'PraxisFHIR Crisis Bot' },
      },
      entity: [
        {
          what: { reference: `Encounter/${encounterId}` },
          description: 'Escalated psychotherapy encounter',
        },
      ],
    };

    const createdTask = await medplum.createResource(escalationTask);
    const createdComm = await medplum.createResource(crisisNotice);
    const createdAudit = await medplum.createResource(auditEvent);

    return {
      summary: `Executed STAT crisis escalation protocol for Encounter/${encounterId}: clinician Task, emergency Communication, and AuditEvent created.`,
      createdResources: [
        formatResourceRef(createdTask),
        formatResourceRef(createdComm),
        formatResourceRef(createdAudit),
      ],
    };
  });
}
