'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
  ClinicalSheet,
  CodeStamp,
  SheetHeader,
  StatusDot,
} from '@/design-system/primitives';
import { DS } from '@/design-system/tokens';

export type VideoProviderId = 'twilio' | 'livekit' | 'red';

export interface TelemedicineAppointmentOption {
  id: string;
  patientName: string;
  practitionerName: string;
  start: string;
  sessionType: string;
}

interface VideoSessionApiResponse {
  provider: VideoProviderId;
  mode: 'mock' | 'live';
  roomName: string;
  token: string;
  joinUrl: string;
  kbwCertified: boolean;
  correlationId: string;
  expiresAt: string;
  metadata?: Record<string, string | boolean>;
}

interface TelemedicinePanelProps {
  defaultProvider: VideoProviderId;
  appointments: TelemedicineAppointmentOption[];
}

const PROVIDERS: VideoProviderId[] = ['twilio', 'livekit', 'red'];

export function TelemedicinePanel({
  defaultProvider,
  appointments,
}: TelemedicinePanelProps) {
  const { t } = useTranslation();
  const [selectedProvider, setSelectedProvider] = useState<VideoProviderId>(defaultProvider);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>(
    appointments[0]?.id ?? 'apt-demo-001',
  );
  const [participantRole, setParticipantRole] = useState<'practitioner' | 'patient'>(
    'practitioner',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<VideoSessionApiResponse | null>(null);

  const effectiveAppointmentId =
    appointments.some((apt) => apt.id === selectedAppointmentId)
      ? selectedAppointmentId
      : (appointments[0]?.id ?? 'apt-demo-001');

  const handleLaunchSession = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/video/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: effectiveAppointmentId,
          participantRole,
          participantId:
            participantRole === 'practitioner' ? 'prac-ui-host' : 'pat-ui-guest',
          providerOverride: selectedProvider,
        }),
      });

      const payload = (await response.json()) as VideoSessionApiResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? t('telemedicine.errorLaunch'));
      }
      setSession(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('telemedicine.errorLaunch'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack spacing={3}>
      <ClinicalSheet>
        <SheetHeader
          kicker="VIDEO PROVIDER ADAPTER"
          title={t('telemedicine.selectProviderLabel')}
          action={
            <CodeStamp
              testId="video-env-default-chip"
              mono
              label={`${t('telemedicine.activeEnvLabel')}: ${defaultProvider.toUpperCase()}`}
            />
          }
        />

        <Box sx={{ p: 2.5 }}>
          <RadioGroup
            value={selectedProvider}
            onChange={(event) =>
              setSelectedProvider(event.target.value as VideoProviderId)
            }
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                gap: 2,
              }}
            >
              {PROVIDERS.map((providerId) => {
                const isSelected = selectedProvider === providerId;
                const isKbv = providerId === 'red';
                return (
                  <Box
                    key={providerId}
                    onClick={() => setSelectedProvider(providerId)}
                    data-testid={`provider-option-${providerId}`}
                    sx={{
                      p: 2.25,
                      borderRadius: DS.radius.control,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: isSelected ? DS.color.primary : DS.color.hairline,
                      borderTop: isSelected
                        ? `2px solid ${DS.color.accent}`
                        : `1px solid ${DS.color.hairline}`,
                      bgcolor: isSelected ? DS.color.sheetSubtle : DS.color.sheet,
                      transition: 'border-color 140ms ease, background-color 140ms ease',
                      '&:hover': {
                        borderColor: isSelected ? DS.color.primary : DS.color.hairlineStrong,
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mb={0.75}
                    >
                      <FormControlLabel
                        value={providerId}
                        control={<Radio size="small" />}
                        label={
                          <Typography
                            sx={{
                              fontFamily: DS.font.serif,
                              fontSize: '1.08rem',
                              fontWeight: 500,
                              color: DS.color.ink,
                            }}
                          >
                            {t(`telemedicine.providers.${providerId}.name`)}
                          </Typography>
                        }
                        sx={{ m: 0 }}
                      />
                      <CodeStamp
                        mono
                        tone={isKbv ? 'success' : 'neutral'}
                        label={isKbv ? 'KBV' : providerId.toUpperCase()}
                      />
                    </Stack>

                    <Typography
                      variant="caption"
                      sx={{
                        color: isKbv ? DS.color.success : DS.color.inkMuted,
                        fontFamily: DS.font.mono,
                        fontSize: '0.7rem',
                        display: 'block',
                        mb: 0.85,
                      }}
                    >
                      {t(`telemedicine.providers.${providerId}.badge`)}
                    </Typography>

                    <Typography variant="body2" color="text.secondary">
                      {t(`telemedicine.providers.${providerId}.description`)}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </RadioGroup>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '2fr 1fr auto' },
              gap: 1.75,
              mt: 2.75,
              pt: 2.5,
              borderTop: `1px solid ${DS.color.hairlineSoft}`,
              alignItems: 'center',
            }}
          >
            <FormControl fullWidth size="small">
              <InputLabel id="video-appointment-select-label">
                {t('telemedicine.appointmentLabel')}
              </InputLabel>
              <Select
                labelId="video-appointment-select-label"
                label={t('telemedicine.appointmentLabel')}
                value={effectiveAppointmentId}
                onChange={(event) => setSelectedAppointmentId(event.target.value)}
              >
                {appointments.length === 0 ? (
                  <MenuItem value="apt-demo-001">apt-demo-001 (Demo)</MenuItem>
                ) : (
                  appointments.map((apt) => (
                    <MenuItem key={apt.id} value={apt.id}>
                      {apt.patientName} · {apt.practitionerName} ({apt.id})
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel id="video-role-select-label">
                {t('telemedicine.roleLabel')}
              </InputLabel>
              <Select
                labelId="video-role-select-label"
                label={t('telemedicine.roleLabel')}
                value={participantRole}
                onChange={(event) =>
                  setParticipantRole(event.target.value as 'practitioner' | 'patient')
                }
              >
                <MenuItem value="practitioner">
                  {t('telemedicine.roles.practitioner')}
                </MenuItem>
                <MenuItem value="patient">{t('telemedicine.roles.patient')}</MenuItem>
              </Select>
            </FormControl>

            <Button
              variant="contained"
              onClick={handleLaunchSession}
              disabled={loading}
              data-testid="launch-video-btn"
              sx={{ minWidth: 196, height: 38 }}
            >
              {loading ? t('telemedicine.launching') : t('telemedicine.launchBtn')}
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </Box>
      </ClinicalSheet>

      {session && (
        <ClinicalSheet data-testid="video-session-result">
          <SheetHeader
            kicker="SESSION CREDENTIALS"
            title={t('telemedicine.resultTitle')}
            action={
              <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                <CodeStamp
                  testId="video-result-provider"
                  tone="dark"
                  mono
                  label={session.provider.toUpperCase()}
                />
                <StatusDot
                  testId="video-result-kbv"
                  tone={session.kbwCertified ? 'success' : 'warning'}
                  label={
                    session.kbwCertified
                      ? t('telemedicine.kbvCertified')
                      : t('telemedicine.kbvNotCertified')
                  }
                />
                <Typography
                  variant="caption"
                  sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
                >
                  {session.mode === 'live'
                    ? t('telemedicine.modeLive')
                    : t('telemedicine.modeMock')}
                </Typography>
              </Stack>
            }
          />

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            }}
          >
            {[
              { label: t('telemedicine.roomName'), value: session.roomName },
              { label: t('telemedicine.correlationId'), value: session.correlationId },
              {
                label: t('telemedicine.tokenPreview'),
                value:
                  session.token.length > 72
                    ? `${session.token.slice(0, 72)}…`
                    : session.token,
              },
              { label: t('telemedicine.joinUrl'), value: session.joinUrl },
            ].map((row, idx) => (
              <Box
                key={row.label}
                sx={{
                  px: 2.5,
                  py: 1.65,
                  borderBottom: `1px solid ${DS.color.hairlineSoft}`,
                  borderRight: {
                    xs: 'none',
                    md: idx % 2 === 0 ? `1px solid ${DS.color.hairlineSoft}` : 'none',
                  },
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontFamily: DS.font.mono,
                    fontSize: '0.67rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: DS.color.inkMuted,
                    display: 'block',
                    mb: 0.4,
                  }}
                >
                  {row.label}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    fontFamily: DS.font.mono,
                    fontSize: '0.78rem',
                    wordBreak: 'break-all',
                    color: DS.color.ink,
                  }}
                >
                  {row.value}
                </Typography>
              </Box>
            ))}
          </Box>

          <Box sx={{ px: 2.5, py: 1.25, bgcolor: DS.color.sheetSubtle }}>
            <Typography
              variant="caption"
              className="tabular-nums"
              sx={{ color: DS.color.inkMuted, fontFamily: DS.font.mono }}
            >
              {t('telemedicine.expiresAt')}: {session.expiresAt}
            </Typography>
          </Box>
        </ClinicalSheet>
      )}
    </Stack>
  );
}
