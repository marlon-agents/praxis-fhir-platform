import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Claim, Encounter } from '@medplum/fhirtypes';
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
  id: '04-claim-generator',
  name: 'GOP/EBM Claim Generator',
  category: 'billing',
  trigger: 'Encounter?status=finished',
  description:
    'Generates a German psychotherapy FHIR Claim (EBM/GOP fee schedule in EUR) from a completed Encounter.',
  fhirOutputs: ['Claim'],
};

const FEE_SCHEDULE_EUR: Record<string, number> = {
  'EBM-35425': 114.82,
  'EBM-35151': 57.41,
  'GOP-870': 134.06,
  'GOP-812': 100.55,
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
      const finished = await safeSearchResources(medplum, 'Encounter', { status: 'finished' });
      encounter = finished[0];
    }

    const encounterId = encounter?.id ?? ctx.resourceId ?? 'enc-001';
    const patientRef = encounter?.subject?.reference ?? 'Patient/pat-hannah-keller';
    const practitionerRef =
      encounter?.participant?.[0]?.individual?.reference ?? 'Practitioner/prac-dr-weber';
    const billingCode =
      encounter?.type?.[0]?.coding?.[0]?.code ?? 'EBM-35425';
    const feeEur = FEE_SCHEDULE_EUR[billingCode] ?? 114.82;
    const insurerLabel = billingCode.startsWith('GOP') ? 'PKV' : 'GKV';

    const claim: Claim = {
      resourceType: 'Claim',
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
      created: new Date().toISOString(),
      provider: { reference: practitionerRef },
      priority: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/processpriority',
            code: 'normal',
            display: 'Normal',
          },
        ],
      },
      insurance: [
        {
          sequence: 1,
          focal: true,
          coverage: { display: insurerLabel },
        },
      ],
      item: [
        {
          sequence: 1,
          productOrService: {
            coding: [
              {
                system: FHIR_SYSTEMS.billingCode,
                code: billingCode,
                display: `Psychotherapie (${billingCode})`,
              },
            ],
            text: billingCode,
          },
          encounter: [{ reference: `Encounter/${encounterId}` }],
          unitPrice: { value: feeEur, currency: 'EUR' },
          net: { value: feeEur, currency: 'EUR' },
        },
      ],
      total: {
        value: feeEur,
        currency: 'EUR',
      },
    };

    const created = await medplum.createResource(claim);

    return {
      summary: `Generated ${insurerLabel} Claim (${billingCode}, ${feeEur.toFixed(2)} EUR) for Encounter/${encounterId}.`,
      createdResources: [formatResourceRef(created)],
    };
  });
}
