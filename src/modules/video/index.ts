import { getEnv } from '@/lib/env';
import {
  LiveKitVideoProvider,
  RedVideoProvider,
  TwilioVideoProvider,
} from './providers';
import type {
  VideoProvider,
  VideoProviderId,
  VideoProviderStatus,
} from './types';

export * from './types';
export {
  TwilioVideoProvider,
  LiveKitVideoProvider,
  RedVideoProvider,
} from './providers';

function hasValue(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

function createProviderInstance(providerId: VideoProviderId): VideoProvider {
  switch (providerId) {
    case 'livekit':
      return new LiveKitVideoProvider();
    case 'red':
      return new RedVideoProvider();
    case 'twilio':
    default:
      return new TwilioVideoProvider();
  }
}

export function getVideoProvider(override?: VideoProviderId): VideoProvider {
  const env = getEnv();
  const activeId: VideoProviderId = override ?? env.VIDEO_PROVIDER ?? 'twilio';
  return createProviderInstance(activeId);
}

export function listVideoProviders(): VideoProviderStatus[] {
  const env = getEnv();
  const defaultProvider: VideoProviderId = env.VIDEO_PROVIDER ?? 'twilio';

  const twilioConfigured =
    hasValue(env.TWILIO_ACCOUNT_SID) &&
    hasValue(env.TWILIO_API_KEY_SID) &&
    hasValue(env.TWILIO_API_KEY_SECRET);

  const livekitConfigured =
    hasValue(env.LIVEKIT_URL) &&
    hasValue(env.LIVEKIT_API_KEY) &&
    hasValue(env.LIVEKIT_API_SECRET);

  const redConfigured =
    hasValue(env.RED_VIDEO_API_BASE_URL) &&
    hasValue(env.RED_VIDEO_API_KEY);

  return [
    {
      id: 'twilio',
      label: 'Twilio Video (Default)',
      kbwCertified: false,
      configured: twilioConfigured,
      mode: twilioConfigured ? 'live' : 'mock',
      isDefault: defaultProvider === 'twilio',
      migrationRole: 'Default MVP provider (switchable via VIDEO_PROVIDER)',
      complianceNote:
        'Requires EU DPA & disabled cloud recording; plan cutover to KBV-certified RED Medical for GKV reimbursement.',
    },
    {
      id: 'livekit',
      label: 'LiveKit (Switchable EU SFU)',
      kbwCertified: false,
      configured: livekitConfigured,
      mode: livekitConfigured ? 'live' : 'mock',
      isDefault: defaultProvider === 'livekit',
      migrationRole: 'Switchable self-hosted/EU SFU adapter -> migration target RED Medical',
      complianceNote:
        'Supports E2EE and europe-west3 hosting; not KBV-certified — designed as drop-in bridge toward RED Medical.',
    },
    {
      id: 'red',
      label: 'RED Medical (KBV-Zertifiziert)',
      kbwCertified: true,
      configured: redConfigured,
      mode: redConfigured ? 'live' : 'mock',
      isDefault: defaultProvider === 'red',
      migrationRole: 'Target German telehealth provider (KBV Anlage 31b BMV-Ä)',
      complianceNote:
        'KBV-certified end-to-end encrypted video consultation for statutory (GKV) & private (PKV) psychotherapy in Germany.',
    },
  ];
}
