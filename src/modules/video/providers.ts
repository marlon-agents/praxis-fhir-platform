import { createHash, createHmac } from 'node:crypto';
import { getEnv } from '@/lib/env';
import type {
  VideoProvider,
  VideoProviderId,
  VideoSessionParams,
  VideoSessionResult,
} from './types';

const SESSION_TTL_SECONDS = 3600;

function nonEmpty(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeSegment(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned.length > 0 ? cleaned : 'session';
}

function buildRoomName(provider: VideoProviderId, appointmentId: string): string {
  return `praxis-${provider}-${sanitizeSegment(appointmentId)}`;
}

function buildDeterministicMockToken(
  provider: VideoProviderId,
  params: VideoSessionParams,
  roomName: string,
): string {
  const digest = createHash('sha256')
    .update(
      `${provider}:${roomName}:${params.appointmentId}:${params.participantRole}:${params.participantId}`,
    )
    .digest('hex')
    .slice(0, 32);
  return `mock_${provider}_${digest}`;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function signHs256Jwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  secret: string,
): string {
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

function computeExpiry(): { iat: number; exp: number; expiresAt: string } {
  const nowMs = Date.now();
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + SESSION_TTL_SECONDS;
  return {
    iat,
    exp,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

function buildParticipantIdentity(params: VideoSessionParams): string {
  return `${params.participantRole}:${sanitizeSegment(params.participantId)}`;
}

export class TwilioVideoProvider implements VideoProvider {
  readonly id: VideoProviderId = 'twilio';
  readonly kbwCertified = false;

  async createSession(params: VideoSessionParams): Promise<VideoSessionResult> {
    const env = getEnv();
    const accountSid = nonEmpty(env.TWILIO_ACCOUNT_SID);
    const apiKeySid = nonEmpty(env.TWILIO_API_KEY_SID);
    const apiKeySecret = nonEmpty(env.TWILIO_API_KEY_SECRET);

    const roomName = buildRoomName(this.id, params.appointmentId);
    const { iat, exp, expiresAt } = computeExpiry();
    const identity = buildParticipantIdentity(params);
    const isLive = Boolean(accountSid && apiKeySid && apiKeySecret);

    if (isLive && accountSid && apiKeySid && apiKeySecret) {
      const token = signHs256Jwt(
        { typ: 'JWT', alg: 'HS256', cty: 'twilio-fpa;v=1' },
        {
          jti: `${apiKeySid}-${iat}-${sanitizeSegment(params.correlationId).slice(0, 12)}`,
          iss: apiKeySid,
          sub: accountSid,
          iat,
          exp,
          grants: {
            identity,
            video: {
              room: roomName,
            },
          },
        },
        apiKeySecret,
      );

      return {
        provider: this.id,
        mode: 'live',
        roomName,
        token,
        joinUrl: `https://video.twilio.com/v1/Rooms/${encodeURIComponent(roomName)}?identity=${encodeURIComponent(identity)}`,
        kbwCertified: this.kbwCertified,
        correlationId: params.correlationId,
        expiresAt,
        metadata: {
          region: 'eu1',
          participantRole: params.participantRole,
          adapterRole: 'default-mvp',
          kbwMigrationTarget: 'red',
          recordingDisabled: true,
          dpaRequired: true,
        },
      };
    }

    return {
      provider: this.id,
      mode: 'mock',
      roomName,
      token: buildDeterministicMockToken(this.id, params, roomName),
      joinUrl: `https://telemedicine.praxis.local/twilio/rooms/${encodeURIComponent(roomName)}?role=${params.participantRole}`,
      kbwCertified: this.kbwCertified,
      correlationId: params.correlationId,
      expiresAt,
      metadata: {
        region: 'eu1',
        participantRole: params.participantRole,
        adapterRole: 'default-mvp',
        kbwMigrationTarget: 'red',
        recordingDisabled: true,
        dpaRequired: true,
      },
    };
  }
}

export class LiveKitVideoProvider implements VideoProvider {
  readonly id: VideoProviderId = 'livekit';
  readonly kbwCertified = false;

  async createSession(params: VideoSessionParams): Promise<VideoSessionResult> {
    const env = getEnv();
    const livekitUrl = nonEmpty(env.LIVEKIT_URL);
    const apiKey = nonEmpty(env.LIVEKIT_API_KEY);
    const apiSecret = nonEmpty(env.LIVEKIT_API_SECRET);

    const roomName = buildRoomName(this.id, params.appointmentId);
    const { iat, exp, expiresAt } = computeExpiry();
    const identity = buildParticipantIdentity(params);
    const isLive = Boolean(livekitUrl && apiKey && apiSecret);

    if (isLive && livekitUrl && apiKey && apiSecret) {
      const normalizedBase = livekitUrl.replace(/\/+$/, '');
      const token = signHs256Jwt(
        { typ: 'JWT', alg: 'HS256' },
        {
          iss: apiKey,
          sub: identity,
          nbf: iat,
          iat,
          exp,
          jti: `${sanitizeSegment(params.correlationId).slice(0, 16)}-${iat}`,
          video: {
            roomJoin: true,
            room: roomName,
            canPublish: true,
            canSubscribe: true,
            canPublishData: true,
          },
        },
        apiSecret,
      );

      return {
        provider: this.id,
        mode: 'live',
        roomName,
        token,
        joinUrl: `${normalizedBase}/rooms/${encodeURIComponent(roomName)}?role=${params.participantRole}`,
        kbwCertified: this.kbwCertified,
        correlationId: params.correlationId,
        expiresAt,
        metadata: {
          region: 'europe-west3',
          participantRole: params.participantRole,
          adapterRole: 'switchable-eu-sfu',
          migrationTarget: 'red',
          migrationNote:
            'Switchable LiveKit adapter (VIDEO_PROVIDER=livekit); migration target -> RED Medical (KBV-certified)',
          e2eeSupported: true,
          euHosted: true,
        },
      };
    }

    return {
      provider: this.id,
      mode: 'mock',
      roomName,
      token: buildDeterministicMockToken(this.id, params, roomName),
      joinUrl: `https://telemedicine.praxis.local/livekit/rooms/${encodeURIComponent(roomName)}?role=${params.participantRole}`,
      kbwCertified: this.kbwCertified,
      correlationId: params.correlationId,
      expiresAt,
      metadata: {
        region: 'europe-west3',
        participantRole: params.participantRole,
        adapterRole: 'switchable-eu-sfu',
        migrationTarget: 'red',
        migrationNote:
          'Switchable LiveKit adapter (VIDEO_PROVIDER=livekit); migration target -> RED Medical (KBV-certified)',
        e2eeSupported: true,
        euHosted: true,
      },
    };
  }
}

export class RedVideoProvider implements VideoProvider {
  readonly id: VideoProviderId = 'red';
  readonly kbwCertified = true;

  async createSession(params: VideoSessionParams): Promise<VideoSessionResult> {
    const env = getEnv();
    const apiBaseUrl = nonEmpty(env.RED_VIDEO_API_BASE_URL);
    const apiKey = nonEmpty(env.RED_VIDEO_API_KEY);
    const practiceId = nonEmpty(env.RED_VIDEO_PRACTICE_ID) ?? 'praxis-de-demo';

    const roomName = buildRoomName(this.id, params.appointmentId);
    const { iat, exp, expiresAt } = computeExpiry();
    const isLive = Boolean(apiBaseUrl && apiKey);

    if (isLive && apiBaseUrl && apiKey) {
      const normalizedBase = apiBaseUrl.replace(/\/+$/, '');
      const token = signHs256Jwt(
        { typ: 'JWT', alg: 'HS256' },
        {
          iss: practiceId,
          sub: buildParticipantIdentity(params),
          room: roomName,
          appointmentId: params.appointmentId,
          correlationId: params.correlationId,
          kbwCertified: true,
          iat,
          exp,
        },
        apiKey,
      );

      return {
        provider: this.id,
        mode: 'live',
        roomName,
        token,
        joinUrl: `${normalizedBase}/session/${encodeURIComponent(roomName)}?role=${params.participantRole}&practice=${encodeURIComponent(practiceId)}`,
        kbwCertified: this.kbwCertified,
        correlationId: params.correlationId,
        expiresAt,
        metadata: {
          region: 'de-kbv',
          participantRole: params.participantRole,
          adapterRole: 'kbv-certified-telehealth',
          kbvAnlage31b: true,
          practiceId,
          e2eeEnforced: true,
          euDataResidency: true,
        },
      };
    }

    return {
      provider: this.id,
      mode: 'mock',
      roomName,
      token: buildDeterministicMockToken(this.id, params, roomName),
      joinUrl: `https://telemedicine.praxis.local/red-kbv/session/${encodeURIComponent(roomName)}?role=${params.participantRole}&practice=${encodeURIComponent(practiceId)}`,
      kbwCertified: this.kbwCertified,
      correlationId: params.correlationId,
      expiresAt,
      metadata: {
        region: 'de-kbv',
        participantRole: params.participantRole,
        adapterRole: 'kbv-certified-telehealth',
        kbvAnlage31b: true,
        practiceId,
        e2eeEnforced: true,
        euDataResidency: true,
      },
    };
  }
}
