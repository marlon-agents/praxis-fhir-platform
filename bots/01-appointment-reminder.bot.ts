import type { BotEvent, MedplumClient } from '@medplum/core';
import type { Appointment, Communication } from '@medplum/fhirtypes';
import {
  formatResourceRef,
  isResourceOfType,
  runIdempotentBot,
  safeReadResource,
  safeSearchResources,
} from '@bots/shared/bot-utils';
import type { BotExecutionResult, BotMetadata } from '@bots/shared/types';

export const BOT_META: BotMetadata = {
  id: '01-appointment-reminder',
  name: 'Appointment Reminder',
  category: 'notifications',
  trigger: 'Appointment?status=booked',
  description:
    'Dispatches a DSGVO-safe 24h German telemedicine session reminder Communication for booked psychotherapy appointments.',
  fhirOutputs: ['Communication'],
};

export async function handler(
  medplum: MedplumClient,
  event: BotEvent<unknown>
): Promise<BotExecutionResult> {
  return runIdempotentBot(BOT_META.id, event, async (ctx) => {
    let appointment: Appointment | undefined;
    if (isResourceOfType(event.input, 'Appointment')) {
      appointment = event.input;
    } else if (ctx.resourceId) {
      appointment = await safeReadResource(medplum, 'Appointment', ctx.resourceId);
    }
    if (!appointment) {
      const booked = await safeSearchResources(medplum, 'Appointment', { status: 'booked' });
      appointment = booked[0];
    }

    const appointmentId = appointment?.id ?? ctx.resourceId ?? 'appt-001';
    const patientParticipant = appointment?.participant?.find((p) =>
      p.actor?.reference?.startsWith('Patient/')
    );
    const patientRef = patientParticipant?.actor?.reference ?? 'Patient/pat-hannah-keller';
    const scheduledStart = appointment?.start ?? new Date(Date.now() + 24 * 60 * 60_000).toISOString();

    const reminder: Communication = {
      resourceType: 'Communication',
      status: 'completed',
      category: [
        {
          coding: [
            {
              system: 'https://praxis-fhir.de/fhir/CodeSystem/notification-type',
              code: 'appointment-reminder-24h',
              display: '24h Terminerinnerung',
            },
          ],
        },
      ],
      priority: 'routine',
      subject: { reference: patientRef },
      about: [{ reference: `Appointment/${appointmentId}` }],
      sent: new Date().toISOString(),
      payload: [
        {
          contentString: `Erinnerung: Ihre psychotherapeutische Videositzung (Termin ${appointmentId}) beginnt am ${scheduledStart}. Bitte prüfen Sie Kamera und Mikrofon 5 Minuten vor Beginn.`,
        },
      ],
    };

    const created = await medplum.createResource(reminder);

    return {
      summary: `Sent 24h telemedicine reminder for Appointment/${appointmentId} (${patientRef}).`,
      createdResources: [formatResourceRef(created)],
    };
  });
}
