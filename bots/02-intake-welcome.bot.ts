import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Communication, Patient, Task } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '02-intake-welcome',
  name: 'Intake Welcome & DSGVO Pack',
  category: 'notifications',
  trigger: 'Patient',
  description:
    'Sends German onboarding instructions and creates an anamnesis/DSGVO verification Task for newly registered Patients.',
  fhirOutputs: ['Communication', 'Task'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let patient: Patient | undefined;
    if (isResourceOfType(event.input, 'Patient')) {
      patient = event.input;
    } else if (ctx.resourceId) {
      patient = await safeReadResource(medplum, 'Patient', ctx.resourceId);
    }
    if (!patient) {
      const patients = await safeSearchResources(medplum, 'Patient');
      patient = patients[0];
    }

    const patientId = patient?.id ?? ctx.resourceId ?? 'pat-hannah-keller';
    const patientRef = `Patient/${patientId}`;
    const now = new Date().toISOString();

    const welcomeMessage: Communication = {
      resourceType: 'Communication',
      status: 'completed',
      category: [
        {
          coding: [
            {
              system: 'https://praxis-fhir.de/fhir/CodeSystem/notification-type',
              code: 'intake-welcome',
              display: 'Willkommenspaket Psychotherapie',
            },
          ],
        },
      ],
      priority: 'routine',
      subject: { reference: patientRef },
      sent: now,
      payload: [
        {
          contentString:
            'Willkommen bei PraxisFHIR. Ihr digitaler Anamnesebogen sowie die DSGVO-Datenschutzinformationen stehen im geschützten Patientenbereich bereit.',
        },
      ],
    };

    const intakeTask: Task = {
      resourceType: 'Task',
      status: 'requested',
      intent: 'order',
      priority: 'routine',
      code: {
        coding: [
          {
            system: 'https://praxis-fhir.de/fhir/CodeSystem/task-type',
            code: 'intake-verification',
            display: 'Anamnese & DSGVO prüfen',
          },
        ],
      },
      description: `Verify signed DSGVO consent and intake questionnaire for ${patientRef}.`,
      for: { reference: patientRef },
      authoredOn: now,
    };

    const createdComm = await medplum.createResource(welcomeMessage);
    const createdTask = await medplum.createResource(intakeTask);

    return {
      summary: `Issued German onboarding welcome packet and intake verification Task for ${patientRef}.`,
      createdResources: [formatResourceRef(createdComm), formatResourceRef(createdTask)],
    };
  });
}
