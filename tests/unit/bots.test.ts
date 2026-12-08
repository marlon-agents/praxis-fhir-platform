import { describe, it, expect, beforeEach } from 'vitest';
import { MockClient } from '@medplum/mock';
import type { BotEvent } from '@medplum/core';
import { BOT_REGISTRY, executeBotById } from '@bots/registry';
import { resetIdempotencyCache } from '@bots/shared/bot-utils';

const EXPECTED_BOT_IDS = [
  '01-appointment-reminder',
  '02-intake-welcome',
  '03-crisis-escalation',
  '04-claim-generator',
  '05-claim-status-sync',
  '06-invoice-reconciliation',
  '07-encounter-auto-close',
  '08-consent-expiry-check',
  '09-practitioner-availability',
  '10-audit-compliance-digest',
] as const;

describe('Medplum FHIR R4 Bots (10 Bots + Registry + MockClient)', () => {
  beforeEach(() => {
    resetIdempotencyCache();
  });

  describe('BOT_REGISTRY catalog', () => {
    it('registers all 10 bots across notifications (3), billing (3), and automation (4)', () => {
      expect(BOT_REGISTRY).toHaveLength(10);

      const registeredIds = BOT_REGISTRY.map((bot) => bot.id);
      for (const expectedId of EXPECTED_BOT_IDS) {
        expect(registeredIds).toContain(expectedId);
      }

      const notifications = BOT_REGISTRY.filter((bot) => bot.category === 'notifications');
      const billing = BOT_REGISTRY.filter((bot) => bot.category === 'billing');
      const automation = BOT_REGISTRY.filter((bot) => bot.category === 'automation');

      expect(notifications).toHaveLength(3);
      expect(billing).toHaveLength(3);
      expect(automation).toHaveLength(4);

      for (const bot of BOT_REGISTRY) {
        expect(bot.name.length).toBeGreaterThan(0);
        expect(bot.trigger.length).toBeGreaterThan(0);
        expect(bot.description.length).toBeGreaterThan(0);
        expect(Array.isArray(bot.fhirOutputs)).toBe(true);
        expect(bot.fhirOutputs.length).toBeGreaterThan(0);
        expect(typeof bot.handler).toBe('function');
      }
    });
  });

  describe('executeBotById() via bots/registry.ts', () => {
    it('executes all 10 bots cleanly and returns structured summaries and correlationIds', async () => {
      for (const bot of BOT_REGISTRY) {
        const result = await executeBotById({
          botId: bot.id,
          resourceId: `res-${bot.id}`,
          idempotencyKey: `key-run-${bot.id}-001`,
        });

        expect(result.ok).toBe(true);
        expect(result.botId).toBe(bot.id);
        expect(result.deduplicated).toBe(false);
        expect(result.correlationId.length).toBeGreaterThan(0);
        expect(result.summary.length).toBeGreaterThan(0);
        expect(Array.isArray(result.createdResources)).toBe(true);
        expect(typeof result.durationMs).toBe('number');
        expect(result.durationMs).toBeGreaterThanOrEqual(0);
      }
    });

    it('enforces idempotency so a repeated run with the same idempotencyKey returns deduplicated: true', async () => {
      const idempotencyKey = 'idem-claim-gen-enc-42';

      const firstRun = await executeBotById({
        botId: '04-claim-generator',
        resourceId: 'enc-42',
        idempotencyKey,
      });
      expect(firstRun.ok).toBe(true);
      expect(firstRun.deduplicated).toBe(false);

      const secondRun = await executeBotById({
        botId: '04-claim-generator',
        resourceId: 'enc-42',
        idempotencyKey,
      });
      expect(secondRun.ok).toBe(true);
      expect(secondRun.botId).toBe('04-claim-generator');
      expect(secondRun.deduplicated).toBe(true);
      expect(secondRun.correlationId.length).toBeGreaterThan(0);
      expect(secondRun.summary.length).toBeGreaterThan(0);

      // A distinct idempotencyKey executes fresh
      const thirdRun = await executeBotById({
        botId: '04-claim-generator',
        resourceId: 'enc-43',
        idempotencyKey: 'idem-claim-gen-enc-43',
      });
      expect(thirdRun.ok).toBe(true);
      expect(thirdRun.deduplicated).toBe(false);
    });
  });

  describe('Direct handler execution against @medplum/mock MockClient', () => {
    it('executes every bot handler directly with MockClient and enforces idempotency', async () => {
      const medplum = new MockClient();

      const patient = await medplum.createResource({
        resourceType: 'Patient',
        name: [{ given: ['Hannah'], family: 'Keller' }],
        birthDate: '1991-04-18',
        gender: 'female',
      });

      const practitioner = await medplum.createResource({
        resourceType: 'Practitioner',
        name: [{ prefix: ['Dr.'], given: ['Clara'], family: 'Bergmann' }],
      });

      const appointment = await medplum.createResource({
        resourceType: 'Appointment',
        status: 'booked',
        start: '2026-06-15T10:00:00.000Z',
        end: '2026-06-15T10:50:00.000Z',
        participant: [
          { actor: { reference: `Patient/${patient.id}` }, status: 'accepted' },
          { actor: { reference: `Practitioner/${practitioner.id}` }, status: 'accepted' },
        ],
      });

      const encounter = await medplum.createResource({
        resourceType: 'Encounter',
        status: 'finished',
        class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'VR' },
        subject: { reference: `Patient/${patient.id}` },
      });

      const claim = await medplum.createResource({
        resourceType: 'Claim',
        status: 'active',
        type: { coding: [{ code: 'professional' }] },
        use: 'claim',
        patient: { reference: `Patient/${patient.id}` },
        created: '2026-06-15T11:00:00.000Z',
        provider: { reference: `Practitioner/${practitioner.id}` },
        priority: { coding: [{ code: 'normal' }] },
        insurance: [{ sequence: 1, focal: true, coverage: { display: 'TK GKV' } }],
      });

      const resourceIdsByBot: Record<string, string> = {
        '01-appointment-reminder': appointment.id ?? 'appt-mock-1',
        '02-intake-welcome': patient.id ?? 'pat-mock-1',
        '03-crisis-escalation': encounter.id ?? 'enc-mock-1',
        '04-claim-generator': encounter.id ?? 'enc-mock-1',
        '05-claim-status-sync': claim.id ?? 'claim-mock-1',
        '06-invoice-reconciliation': claim.id ?? 'claim-mock-1',
        '07-encounter-auto-close': encounter.id ?? 'enc-mock-1',
        '08-consent-expiry-check': patient.id ?? 'pat-mock-1',
        '09-practitioner-availability': practitioner.id ?? 'prac-mock-1',
        '10-audit-compliance-digest': encounter.id ?? 'enc-mock-1',
      };

      for (const bot of BOT_REGISTRY) {
        const idempotencyKey = `mockclient-${bot.id}-key-1`;
        const resourceId = resourceIdsByBot[bot.id] ?? `res-${bot.id}`;

        const event: BotEvent<Record<string, unknown>> = {
          bot: { reference: `Bot/${bot.id}` },
          contentType: 'application/json',
          input: {
            resourceId,
            idempotencyKey,
            correlationId: `corr-mockclient-${bot.id}`,
          },
          secrets: {},
        };

        const firstResult = await bot.handler(medplum, event);
        expect(firstResult.ok).toBe(true);
        expect(firstResult.botId).toBe(bot.id);
        expect(firstResult.deduplicated).toBe(false);
        expect(firstResult.correlationId.length).toBeGreaterThan(0);
        expect(firstResult.summary.length).toBeGreaterThan(0);

        const secondResult = await bot.handler(medplum, event);
        expect(secondResult.ok).toBe(true);
        expect(secondResult.botId).toBe(bot.id);
        expect(secondResult.deduplicated).toBe(true);
      }
    });
  });
});
