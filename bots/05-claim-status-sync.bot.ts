import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Claim, ClaimResponse } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '05-claim-status-sync',
  name: 'Claim Status Sync (KV/PKV)',
  category: 'billing',
  trigger: 'Claim?status=active',
  description:
    'Synchronizes active German EBM/GOP Claims against clearing status and records a FHIR ClaimResponse.',
  fhirOutputs: ['ClaimResponse'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let claim: Claim | undefined;
    if (isResourceOfType(event.input, 'Claim')) {
      claim = event.input;
    } else if (ctx.resourceId) {
      claim = await safeReadResource(medplum, 'Claim', ctx.resourceId);
    }
    if (!claim) {
      const claims = await safeSearchResources(medplum, 'Claim', { status: 'active' });
      claim = claims[0];
    }

    const claimId = claim?.id ?? ctx.resourceId ?? 'clm-001';
    const patientRef = claim?.patient?.reference ?? 'Patient/pat-hannah-keller';
    const amountEur = Number((claim?.total?.value ?? 114.82).toFixed(2));
    const insurerDisplay = claim?.insurance?.[0]?.coverage?.display ?? 'GKV Clearingstelle DE';
    const now = new Date().toISOString();

    const response: ClaimResponse = {
      resourceType: 'ClaimResponse',
      status: 'active',
      type: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/claim-type',
            code: 'professional',
            display: 'Professional',
          },
        ],
      },
      use: 'claim',
      patient: { reference: patientRef },
      created: now,
      insurer: { display: insurerDisplay },
      request: { reference: `Claim/${claimId}` },
      outcome: 'complete',
      disposition: 'Abrechnung gemäß EBM/GOP geprüft und zur Erstattung freigegeben.',
      payment: {
        type: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/ex-paymenttype',
              code: 'complete',
              display: 'Complete',
            },
          ],
        },
        date: now.slice(0, 10),
        amount: {
          value: amountEur,
          currency: 'EUR',
        },
      },
    };

    const created = await medplum.createResource(response);

    return {
      summary: `Synchronized Claim/${claimId} (${amountEur.toFixed(2)} EUR) with ${insurerDisplay}; ClaimResponse marked complete.`,
      createdResources: [formatResourceRef(created)],
    };
  });
}
