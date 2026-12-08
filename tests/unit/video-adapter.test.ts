import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getVideoProvider, listVideoProviders } from '@/modules/video';
import {
  TwilioVideoProvider,
  LiveKitVideoProvider,
  RedVideoProvider,
} from '@/modules/video/providers';
import type { VideoProvider, VideoProviderId, VideoSessionParams } from '@/modules/video/types';

const VIDEO_ENV_KEYS = [
  'VIDEO_PROVIDER',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_API_KEY_SID',
  'TWILIO_API_KEY_SECRET',
  'LIVEKIT_URL',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
  'RED_VIDEO_API_BASE_URL',
  'RED_VIDEO_API_KEY',
  'RED_VIDEO_PRACTICE_ID',
] as const;

describe('Telemedicine Video Provider Adapter', () => {
  const originalEnv: Partial<Record<(typeof VIDEO_ENV_KEYS)[number], string | undefined>> = {};

  beforeEach(() => {
    for (const key of VIDEO_ENV_KEYS) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of VIDEO_ENV_KEYS) {
      const prev = originalEnv[key];
      if (prev === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev;
      }
    }
  });

  it('defaults to TwilioVideoProvider when VIDEO_PROVIDER is unset', () => {
    const provider = getVideoProvider();
    expect(provider).toBeInstanceOf(TwilioVideoProvider);
    expect(provider.id).toBe('twilio');
    expect(provider.kbwCertified).toBe(false);
  });

  it('switches to LiveKitVideoProvider via VIDEO_PROVIDER=livekit', () => {
    process.env.VIDEO_PROVIDER = 'livekit';
    const provider = getVideoProvider();
    expect(provider).toBeInstanceOf(LiveKitVideoProvider);
    expect(provider.id).toBe('livekit');
    expect(provider.kbwCertified).toBe(false);
  });

  it('switches to RedVideoProvider (KBV-certified) via VIDEO_PROVIDER=red', () => {
    process.env.VIDEO_PROVIDER = 'red';
    const provider = getVideoProvider();
    expect(provider).toBeInstanceOf(RedVideoProvider);
    expect(provider.id).toBe('red');
    expect(provider.kbwCertified).toBe(true);
  });

  it('supports per-request provider override independent of VIDEO_PROVIDER env var', () => {
    process.env.VIDEO_PROVIDER = 'twilio';

    const livekit = getVideoProvider('livekit');
    expect(livekit).toBeInstanceOf(LiveKitVideoProvider);
    expect(livekit.id).toBe('livekit');

    const red = getVideoProvider('red');
    expect(red).toBeInstanceOf(RedVideoProvider);
    expect(red.id).toBe('red');
    expect(red.kbwCertified).toBe(true);
  });

  const providerCases: Array<{
    id: VideoProviderId;
    ctor: new () => VideoProvider;
    expectedKbwCertified: boolean;
  }> = [
    { id: 'twilio', ctor: TwilioVideoProvider, expectedKbwCertified: false },
    { id: 'livekit', ctor: LiveKitVideoProvider, expectedKbwCertified: false },
    { id: 'red', ctor: RedVideoProvider, expectedKbwCertified: true },
  ];

  describe.each(providerCases)(
    'VideoProvider contract ($id)',
    ({ id, ctor, expectedKbwCertified }) => {
      it('creates a deterministic mock session with correlationId propagation', async () => {
        const provider = getVideoProvider(id);
        expect(provider).toBeInstanceOf(ctor);
        expect(provider.id).toBe(id);
        expect(provider.kbwCertified).toBe(expectedKbwCertified);

        const params: VideoSessionParams = {
          appointmentId: 'appt-therapy-2026-01',
          participantRole: 'practitioner',
          participantId: 'prac-dr-weber',
          correlationId: `corr-video-${id}-001`,
        };

        const first = await provider.createSession(params);
        const second = await provider.createSession(params);

        expect(first.provider).toBe(id);
        expect(first.mode).toBe('mock');
        expect(first.kbwCertified).toBe(expectedKbwCertified);
        expect(first.correlationId).toBe(params.correlationId);
        expect(first.roomName.length).toBeGreaterThan(0);
        expect(first.token.length).toBeGreaterThan(0);
        expect(first.joinUrl).toMatch(/^https?:\/\/|^wss?:\/\//);
        expect(Number.isNaN(Date.parse(first.expiresAt))).toBe(false);
        expect(Date.parse(first.expiresAt)).toBeGreaterThan(Date.now() - 5_000);
        expect(first.metadata).toBeTypeOf('object');
        expect(first.metadata).not.toBeNull();

        // Deterministic mock identifiers across calls with the same params
        expect(second.provider).toBe(first.provider);
        expect(second.mode).toBe('mock');
        expect(second.roomName).toBe(first.roomName);
        expect(second.kbwCertified).toBe(first.kbwCertified);
        expect(second.correlationId).toBe(first.correlationId);
      });
    },
  );

  it('lists all three supported providers with KBV certification flags', () => {
    const providers = listVideoProviders();
    const ids = providers.map((entry) => entry.id);

    expect(ids).toEqual(expect.arrayContaining(['twilio', 'livekit', 'red']));
    expect(providers).toHaveLength(3);

    const redEntry = providers.find((entry) => entry.id === 'red');
    expect(redEntry?.kbwCertified).toBe(true);

    const twilioEntry = providers.find((entry) => entry.id === 'twilio');
    expect(twilioEntry?.kbwCertified).toBe(false);
  });
});
