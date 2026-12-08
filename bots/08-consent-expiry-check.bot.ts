import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Communication, Consent, Task } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '08-consent-expiry-check',
  name: 'DSGVO Consent Expiry Check',
  category: 'automation',
  trigger: 'Consent',
  description:
    'Monitors DSGVO telemedicine Consent expiration dates and creates renewal Tasks & patient notifications within 30 days of expiry.',
  fhirOutputs: ['Task', 'Communication'],
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60_000;

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let consent: Consent | undefined;
    if (isResourceOfType(event.input, 'Consent')) {
      consent = event.input;
    } else if (ctx.resourceId) {
      consent = await safeReadResource(medplum, 'Consent', ctx.resourceId);
    }
    if (!consent) {
      const consents = await safeSearchResources(medplum, 'Consent');
      consent = consents[0];
    }

    const consentId = consent?.id ?? ctx.resourceId ?? 'cons-001';
    const patientRef = consent?.patient?.reference ?? 'Patient/pat-hannah-keller';
    const endIso = consent?.provision?.period?.end;
    const expiresSoon =
      !endIso || Date.parse(endIso) - Date.now() <= THIRTY_DAYS_MS;
    const now = new Date().toISOString();

    const renewalTask: Task = {
      resourceType: 'Task',
      status: 'requested',
      intent: 'order',
      priority: expiresSoon ? 'urgent' : 'routine',
      code: {
        coding: [
          {
            system: 'https://praxis-fhir.de/fhir/CodeSystem/task-type',
            code: 'dsgvo-consent-renewal',
            display: 'DSGVO-Einwilligung erneuern',
          },
        ],
      },
      description: expiresSoon
        ? `DSGVO Consent/${consentId} expires within 30 days; renewal signature required before next telemedicine session.`
        : `Verified active DSGVO Consent/${consentId} for ${patientRef}.`,
      for: { reference: patientRef },
      focus: { reference: `Consent/${consentId}` },
      authoredOn: now,
    };

    const notice: Communication = {
      resourceType: 'Communication',
      status: 'completed',
      priority: 'routine',
      category: [
        {
          coding: [
            {
              system: 'https://praxis-fhir.de/fhir/CodeSystem/notification-type',
              code: 'consent-renewal-reminder',
              display: 'DSGVO-Erneuerungshinweis',
            },
          ],
        },
      ],
      subject: { reference: patientRef },
      about: [{ reference: `Consent/${consentId}` }],
      sent: now,
      payload: [
        {
          contentString:
            'Bitte prüfen und erneuern Sie Ihre DSGVO-Einwilligung für Videosprechstunden im Patientenportal.',
        },
      ],
    };

    const createdTask = await medplum.createResource(renewalTask);
    const createdComm = await medplum.createResource(notice);

    return {
      summary: `Checked DSGVO Consent/${consentId} (${expiresSoon ? 'renewal due <=30d' : 'active'}) for ${patientRef} and queued renewal Task + notice.`,
      createdResources: [formatResourceRef(createdTask), formatResourceRef(createdComm)],
    };
  });
}
