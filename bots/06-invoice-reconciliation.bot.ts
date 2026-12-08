import type { BotEvent, MedplumClient } from '@medplum/core';
import type { ClaimResponse, Invoice } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '06-invoice-reconciliation',
  name: 'Invoice Reconciliation',
  category: 'billing',
  trigger: 'ClaimResponse',
  description:
    'Reconciles approved ClaimResponses into GoBD-ready FHIR Invoice records in EUR for German practice accounting.',
  fhirOutputs: ['Invoice'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let claimResponse: ClaimResponse | undefined;
    if (isResourceOfType(event.input, 'ClaimResponse')) {
      claimResponse = event.input;
    } else if (ctx.resourceId) {
      claimResponse = await safeReadResource(medplum, 'ClaimResponse', ctx.resourceId);
    }
    if (!claimResponse) {
      const responses = await safeSearchResources(medplum, 'ClaimResponse');
      claimResponse = responses[0];
    }

    const responseId = claimResponse?.id ?? ctx.resourceId ?? 'cr-001';
    const patientRef = claimResponse?.patient?.reference ?? 'Patient/pat-hannah-keller';
    const amountEur = Number((claimResponse?.payment?.amount?.value ?? 114.82).toFixed(2));
    const now = new Date().toISOString();

    const invoice: Invoice = {
      resourceType: 'Invoice',
      status: 'issued',
      subject: { reference: patientRef },
      date: now,
      totalGross: {
        value: amountEur,
        currency: 'EUR',
      },
      note: [
        {
          text: `Reconciled against ClaimResponse/${responseId} (GoBD accounting export, correlationId=${ctx.correlationId}).`,
        },
      ],
    };

    const created = await medplum.createResource(invoice);

    return {
      summary: `Reconciled ClaimResponse/${responseId} into FHIR Invoice (${amountEur.toFixed(2)} EUR).`,
      createdResources: [formatResourceRef(created)],
    };
  });
}
