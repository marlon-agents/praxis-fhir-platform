import type { MedplumClient } from '@medplum/core';
import type { ExtractResource, Resource, ResourceType } from '@medplum/fhirtypes';
import { createCorrelationId } from '@/lib/logger';
import {
  getLiveMedplumClient,
  getMockSnapshot,
  persistMockFhirResource,
  type MockFhirDataset,
} from '@/modules/fhir/store';
import {
  BOT_META as APPOINTMENT_REMINDER_META,
  handler as appointmentReminderHandler,
} from '@bots/01-appointment-reminder.bot';
import {
  BOT_META as INTAKE_WELCOME_META,
  handler as intakeWelcomeHandler,
} from '@bots/02-intake-welcome.bot';
import {
  BOT_META as CRISIS_ESCALATION_META,
  handler as crisisEscalationHandler,
} from '@bots/03-crisis-escalation.bot';
import {
  BOT_META as CLAIM_GENERATOR_META,
  handler as claimGeneratorHandler,
} from '@bots/04-claim-generator.bot';
import {
  BOT_META as CLAIM_STATUS_SYNC_META,
  handler as claimStatusSyncHandler,
} from '@bots/05-claim-status-sync.bot';
import {
  BOT_META as INVOICE_RECONCILIATION_META,
  handler as invoiceReconciliationHandler,
} from '@bots/06-invoice-reconciliation.bot';
import {
  BOT_META as ENCOUNTER_AUTO_CLOSE_META,
  handler as encounterAutoCloseHandler,
} from '@bots/07-encounter-auto-close.bot';
import {
  BOT_META as CONSENT_EXPIRY_CHECK_META,
  handler as consentExpiryCheckHandler,
} from '@bots/08-consent-expiry-check.bot';
import {
  BOT_META as PRACTITIONER_AVAILABILITY_META,
  handler as practitionerAvailabilityHandler,
} from '@bots/09-practitioner-availability.bot';
import {
  BOT_META as AUDIT_COMPLIANCE_DIGEST_META,
  handler as auditComplianceDigestHandler,
} from '@bots/10-audit-compliance-digest.bot';
import { createBotEvent, resetIdempotencyCache } from '@bots/shared/bot-utils';
import type {
  BotExecutionInput,
  BotExecutionResult,
  BotMetadata,
  RegisteredBot,
} from '@bots/shared/types';

export { resetIdempotencyCache };

export class BotNotFoundError extends Error {
  readonly botId: string;

  constructor(botId: string) {
    super(`Unknown Medplum bot: ${botId}`);
    this.name = 'BotNotFoundError';
    this.botId = botId;
  }
}

export const BOT_REGISTRY: readonly RegisteredBot[] = [
  { ...APPOINTMENT_REMINDER_META, handler: appointmentReminderHandler },
  { ...INTAKE_WELCOME_META, handler: intakeWelcomeHandler },
  { ...CRISIS_ESCALATION_META, handler: crisisEscalationHandler },
  { ...CLAIM_GENERATOR_META, handler: claimGeneratorHandler },
  { ...CLAIM_STATUS_SYNC_META, handler: claimStatusSyncHandler },
  { ...INVOICE_RECONCILIATION_META, handler: invoiceReconciliationHandler },
  { ...ENCOUNTER_AUTO_CLOSE_META, handler: encounterAutoCloseHandler },
  { ...CONSENT_EXPIRY_CHECK_META, handler: consentExpiryCheckHandler },
  { ...PRACTITIONER_AVAILABILITY_META, handler: practitionerAvailabilityHandler },
  { ...AUDIT_COMPLIANCE_DIGEST_META, handler: auditComplianceDigestHandler },
];

export function listBotsMetadata(): BotMetadata[] {
  return BOT_REGISTRY.map((bot) => ({
    id: bot.id,
    name: bot.name,
    category: bot.category,
    trigger: bot.trigger,
    description: bot.description,
    fhirOutputs: bot.fhirOutputs,
  }));
}

export function getBotById(botId: string): RegisteredBot | undefined {
  return BOT_REGISTRY.find((bot) => bot.id === botId);
}

function getCollectionForResourceType(
  snapshot: MockFhirDataset,
  resourceType: ResourceType
): Resource[] {
  switch (resourceType) {
    case 'Patient':
      return snapshot.patients;
    case 'Practitioner':
      return snapshot.practitioners;
    case 'Appointment':
      return snapshot.appointments;
    case 'Encounter':
      return snapshot.encounters;
    case 'Claim':
      return snapshot.claims;
    case 'Communication':
      return snapshot.communications;
    case 'Task':
      return snapshot.tasks;
    case 'ClaimResponse':
      return snapshot.claimResponses;
    case 'Invoice':
      return snapshot.invoices;
    case 'Consent':
      return snapshot.consents;
    case 'Schedule':
      return snapshot.schedules;
    case 'Slot':
      return snapshot.slots;
    case 'AuditEvent':
      return snapshot.auditEvents;
    default:
      return [];
  }
}

function createInMemoryFhirBotClient(): MedplumClient {
  const mockClient = {
    async createResource<T extends Resource>(resource: T): Promise<T> {
      return persistMockFhirResource(resource);
    },
    async updateResource<T extends Resource>(resource: T): Promise<T> {
      return persistMockFhirResource(resource);
    },
    async readResource<K extends ResourceType>(
      resourceType: K,
      id: string
    ): Promise<ExtractResource<K>> {
      const snapshot = getMockSnapshot();
      const match = getCollectionForResourceType(snapshot, resourceType).find(
        (item) => item.id === id
      );
      if (!match) {
        throw new Error(`${resourceType}/${id} not found in mock store`);
      }
      return match as ExtractResource<K>;
    },
    async searchResources<K extends ResourceType>(
      resourceType: K,
      query?: Record<string, string>
    ): Promise<ExtractResource<K>[]> {
      const snapshot = getMockSnapshot();
      let items = getCollectionForResourceType(snapshot, resourceType);
      if (query?.status) {
        items = items.filter(
          (item) => (item as { status?: string }).status === query.status
        );
      }
      return items as ExtractResource<K>[];
    },
  };

  return mockClient as unknown as MedplumClient;
}

export async function executeBotById(
  input: BotExecutionInput,
  clientOverride?: MedplumClient
): Promise<BotExecutionResult> {
  const registered = getBotById(input.botId);
  if (!registered) {
    throw new BotNotFoundError(input.botId);
  }

  const correlationId = createCorrelationId(input.correlationId);
  const medplum =
    clientOverride ??
    (await getLiveMedplumClient(correlationId)) ??
    createInMemoryFhirBotClient();

  const event = createBotEvent(registered.id, {
    ...input,
    correlationId,
  });

  return registered.handler(medplum, event);
}
