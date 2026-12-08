import type { BotEvent, MedplumClient } from '@medplum/core';
import type { AuditEvent, Task } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  runIdempotentBot,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '10-audit-compliance-digest',
  name: 'DSGVO Audit Compliance Digest',
  category: 'automation',
  trigger: 'AuditEvent',
  description:
    'Compiles a periodic DSGVO Art. 30 / EU-region compliance digest AuditEvent and review Task without copying PHI.',
  fhirOutputs: ['AuditEvent', 'Task'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    const [recentAudits, patients] = await Promise.all([
      safeSearchResources(medplum, 'AuditEvent'),
      safeSearchResources(medplum, 'Patient'),
    ]);

    const now = new Date().toISOString();

    const digestAudit: AuditEvent = {
      resourceType: 'AuditEvent',
      type: {
        system: 'http://terminology.hl7.org/CodeSystem/audit-event-type',
        code: 'rest',
        display: 'DSGVO Compliance Digest',
      },
      recorded: now,
      outcome: '0',
      outcomeDesc: `Compiled DSGVO compliance digest across ${recentAudits.length} audit events and ${patients.length} active patients in europe-west3 (correlationId=${ctx.correlationId}).`,
      agent: [
        {
          who: { display: 'Bot/10-audit-compliance-digest' },
          requestor: true,
        },
      ],
      source: {
        observer: { display: 'PraxisFHIR Compliance Bot (europe-west3)' },
      },
    };

    const reviewTask: Task = {
      resourceType: 'Task',
      status: 'requested',
      intent: 'plan',
      priority: 'routine',
      code: {
        coding: [
          {
            system: 'https://praxis-fhir.de/fhir/CodeSystem/task-type',
            code: 'dsgvo-audit-review',
            display: 'DSGVO-Auditbericht prüfen',
          },
        ],
      },
      description: `Review DSGVO compliance digest (${recentAudits.length} events scanned, zero PHI logged).`,
      authoredOn: now,
    };

    const createdAudit = await medplum.createResource(digestAudit);
    const createdTask = await medplum.createResource(reviewTask);

    return {
      summary: `Compiled DSGVO compliance digest (${recentAudits.length} prior audit events, ${patients.length} patients) in europe-west3.`,
      createdResources: [formatResourceRef(createdAudit), formatResourceRef(createdTask)],
    };
  });
}
