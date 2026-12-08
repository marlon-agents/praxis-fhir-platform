'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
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

function VideoCameraIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="2.5"
        y="6"
        width="13.5"
        height="12"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M16 10.2L21.5 7.2V16.8L16 13.8V10.2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3L4.5 6.2V11.8C4.5 16.5 7.7 20.6 12 22C16.3 20.6 19.5 16.5 19.5 11.8V6.2L12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 12.2L11 14.4L15.5 9.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
            mb={2}
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                <Box sx={{ color: 'primary.main', display: 'flex' }}>
                  <VideoCameraIcon />
                </Box>
                <Typography variant="h6">{t('telemedicine.title')}</Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('telemedicine.subtitle')}
              </Typography>
            </Box>
            <Chip
              color="primary"
              variant="outlined"
              label={`${t('telemedicine.activeEnvLabel')}: ${defaultProvider.toUpperCase()}`}
              data-testid="video-env-default-chip"
            />
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" gutterBottom>
            {t('telemedicine.selectProviderLabel')}
          </Typography>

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
                mt: 1,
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
                      p: 2,
                      borderRadius: 3,
                      cursor: 'pointer',
                      border: '1.5px solid',
                      borderColor: isSelected ? 'primary.main' : 'divider',
                      backgroundColor: isSelected
                        ? 'rgba(15, 76, 92, 0.05)'
                        : 'background.paper',
                      transition: 'border-color 0.15s ease, background-color 0.15s ease',
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mb={0.5}
                    >
                      <FormControlLabel
                        value={providerId}
                        control={<Radio size="small" />}
                        label={
                          <Typography variant="subtitle1" fontWeight={700}>
                            {t(`telemedicine.providers.${providerId}.name`)}
                          </Typography>
                        }
                        sx={{ m: 0 }}
                      />
                      <Chip
                        size="small"
                        color={isKbv ? 'success' : 'default'}
                        variant={isKbv ? 'filled' : 'outlined'}
                        label={isKbv ? 'KBV' : providerId.toUpperCase()}
                      />
                    </Stack>
                    <Typography
                      variant="caption"
                      color={isKbv ? 'success.main' : 'primary.main'}
                      fontWeight={600}
                      display="block"
                      mb={0.75}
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
              gap: 2,
              mt: 3,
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
              size="large"
              onClick={handleLaunchSession}
              disabled={loading}
              data-testid="launch-video-btn"
              sx={{ minWidth: 210, height: 40 }}
            >
              {loading ? t('telemedicine.launching') : t('telemedicine.launchBtn')}
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </CardContent>
      </Card>

      {session && (
        <Card data-testid="video-session-result">
          <CardContent sx={{ p: 3 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={1.5}
              mb={2}
            >
              <Typography variant="h6">{t('telemedicine.resultTitle')}</Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  color="primary"
                  label={session.provider.toUpperCase()}
                  data-testid="video-result-provider"
                />
                <Chip
                  size="small"
                  color={session.kbwCertified ? 'success' : 'warning'}
                  icon={
                    <Box sx={{ display: 'flex', pl: 0.5 }}>
                      <ShieldCheckIcon />
                    </Box>
                  }
                  label={
                    session.kbwCertified
                      ? t('telemedicine.kbvCertified')
                      : t('telemedicine.kbvNotCertified')
                  }
                  data-testid="video-result-kbv"
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={
                    session.mode === 'live'
                      ? t('telemedicine.modeLive')
                      : t('telemedicine.modeMock')
                  }
                />
              </Stack>
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
                gap: 2,
              }}
            >
              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#F6F8F9' }}>
                <Typography variant="caption" color="text.secondary">
                  {t('telemedicine.roomName')}
                </Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ fontFamily: 'monospace', wordBreak: 'break-all', mt: 0.25 }}
                >
                  {session.roomName}
                </Typography>
              </Box>

              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#F6F8F9' }}>
                <Typography variant="caption" color="text.secondary">
                  {t('telemedicine.correlationId')}
                </Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ fontFamily: 'monospace', wordBreak: 'break-all', mt: 0.25 }}
                >
                  {session.correlationId}
                </Typography>
              </Box>

              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#F6F8F9' }}>
                <Typography variant="caption" color="text.secondary">
                  {t('telemedicine.tokenPreview')}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontFamily: 'monospace', wordBreak: 'break-all', mt: 0.25 }}
                >
                  {session.token.length > 72
                    ? `${session.token.slice(0, 72)}…`
                    : session.token}
                </Typography>
              </Box>

              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#F6F8F9' }}>
                <Typography variant="caption" color="text.secondary">
                  {t('telemedicine.joinUrl')}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontFamily: 'monospace', wordBreak: 'break-all', mt: 0.25 }}
                >
                  {session.joinUrl}
                </Typography>
              </Box>
            </Box>

            <Typography variant="caption" color="text.secondary" display="block" mt={2}>
              {t('telemedicine.expiresAt')}: {session.expiresAt}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}
