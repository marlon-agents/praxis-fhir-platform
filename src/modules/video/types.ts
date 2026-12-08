export type VideoProviderId = 'twilio' | 'livekit' | 'red';

export type VideoParticipantRole = 'practitioner' | 'patient';

export type VideoSessionMode = 'mock' | 'live';

export interface VideoSessionParams {
  appointmentId: string;
  participantRole: VideoParticipantRole;
  participantId: string;
  correlationId: string;
}

export interface VideoSessionResult {
  provider: VideoProviderId;
  mode: VideoSessionMode;
  roomName: string;
  token: string;
  joinUrl: string;
  kbwCertified: boolean;
  correlationId: string;
  expiresAt: string;
  metadata: Record<string, string | boolean>;
}

export interface VideoProvider {
  readonly id: VideoProviderId;
  readonly kbwCertified: boolean;
  createSession(params: VideoSessionParams): Promise<VideoSessionResult>;
}

export interface VideoProviderStatus {
  id: VideoProviderId;
  label: string;
  kbwCertified: boolean;
  configured: boolean;
  mode: VideoSessionMode;
  isDefault: boolean;
  migrationRole: string;
  complianceNote: string;
}
