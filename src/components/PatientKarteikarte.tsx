'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
  ClinicalSheet,
  CodeStamp,
  MonogramBadge,
  SectionKicker,
  StatusDot,
} from '@/design-system/primitives';
import { DS } from '@/design-system/tokens';
import type { SupportedLocale } from '@/locales/i18n';
import type {
  AppointmentSummary,
  BillingCode,
  ClaimSummary,
  EncounterSummary,
  PatientSummary,
  PractitionerSummary,
} from '@/modules/fhir/types';
import type { VideoProviderId } from './TelemedicinePanel';

interface VideoSessionPayload {
  provider: VideoProviderId;
  mode: 'mock' | 'live';
  roomName: string;
  joinUrl: string;
  kbwCertified: boolean;
  correlationId: string;
  expiresAt: string;
}

interface PatientKarteikarteProps {
  patient: PatientSummary | null;
  practitioners: PractitionerSummary[];
  appointments: AppointmentSummary[];
  encounters: EncounterSummary[];
  claims: ClaimSummary[];
  defaultVideoProvider: VideoProviderId;
  locale: SupportedLocale;
  completingAppointmentId: string | null;
  onClose: () => void;
  onBookAppointment: (patientId: string) => void;
  onCompleteAppointment: (appointment: AppointmentSummary) => Promise<void>;
  onEncounterCreated: (message: string) => Promise<void>;
}

const BILLING_CODES: Array<{
  code: BillingCode;
  labelDe: string;
  labelEn: string;
  amountEur: number;
}> = [
  {
    code: 'EBM-35425',
    labelDe: 'EBM-35425 · Einzeltherapie (GKV)',
    labelEn: 'EBM-35425 · Individual Therapy (GKV)',
    amountEur: 114.82,
  },
  {
    code: 'EBM-35151',
    labelDe: 'EBM-35151 · Psychoth. Sprechstunde (GKV)',
    labelEn: 'EBM-35151 · Initial Consultation (GKV)',
    amountEur: 134.06,
  },
  {
    code: 'GOP-870',
    labelDe: 'GOP-870 · Verhaltenstherapie (PKV / Selbstz.)',
    labelEn: 'GOP-870 · Psychotherapy Session (PKV / Self-Pay)',
    amountEur: 134.06,
  },
  {
    code: 'GOP-812',
    labelDe: 'GOP-812 · Krisenintervention (PKV)',
    labelEn: 'GOP-812 · Acute Crisis Intervention (PKV)',
    amountEur: 100.55,
  },
];

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VideoSmallIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3"
        y="6.5"
        width="13"
        height="11"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M16 10.2 21 7.5v9l-5-2.7v-3.6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CalendarSmallIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="5.5"
        width="17"
        height="15"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path
        d="M8 3.5v4M16 3.5v4M3.5 10h17"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatEur(amount: number, locale: SupportedLocale): string {
  return new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-IE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

function formatDateTime(iso: string, locale: SupportedLocale): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

interface PatientKarteikarteBodyProps extends Omit<PatientKarteikarteProps, 'patient'> {
  patient: PatientSummary;
}

function PatientKarteikarteBody({
  patient,
  practitioners,
  appointments,
  encounters,
  claims,
  defaultVideoProvider,
  locale,
  completingAppointmentId,
  onClose,
  onBookAppointment,
  onCompleteAppointment,
  onEncounterCreated,
}: PatientKarteikarteBodyProps) {
  const { t } = useTranslation();

  const [videoProvider, setVideoProvider] = useState<VideoProviderId>(defaultVideoProvider);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoSession, setVideoSession] = useState<VideoSessionPayload | null>(null);

  const [gopCode, setGopCode] = useState<BillingCode>(
    patient.insuranceType === 'GKV' ? 'EBM-35425' : 'GOP-870',
  );
  const [practitionerId, setPractitionerId] = useState<string>(practitioners[0]?.id ?? '');
  const [clinicalNote, setClinicalNote] = useState('');
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  const patientAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === patient.id),
    [appointments, patient.id],
  );

  const patientEncounters = useMemo(
    () => encounters.filter((e) => e.patientId === patient.id),
    [encounters, patient.id],
  );

  const patientClaims = useMemo(
    () => claims.filter((c) => c.patientId === patient.id),
    [claims, patient.id],
  );

  const openBalanceEur = useMemo(
    () =>
      patientClaims
        .filter((claim) => claim.status === 'active')
        .reduce((sum, claim) => sum + claim.amountEur, 0),
    [patientClaims],
  );

  const selectedCodeMeta =
    BILLING_CODES.find((item) => item.code === gopCode) ?? BILLING_CODES[0];

  const handleStartVideo = async () => {
    setVideoLoading(true);
    setVideoError(null);
    try {
      const nextBooked =
        patientAppointments.find((a) => a.status === 'booked' || a.status === 'arrived') ??
        patientAppointments[0];
      const appointmentId = nextBooked?.id ?? `apt-adhoc-${patient.id}`;

      const response = await fetch('/api/video/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId,
          participantRole: 'practitioner',
          participantId: practitionerId || practitioners[0]?.id || 'prac-ui-host',
          providerOverride: videoProvider,
        }),
      });

      const payload = (await response.json()) as VideoSessionPayload & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? t('telemedicine.errorLaunch'));
      }
      setVideoSession(payload);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : t('telemedicine.errorLaunch'));
    } finally {
      setVideoLoading(false);
    }
  };

  const handleQuickEncounter = async (event: React.FormEvent) => {
    event.preventDefault();

    const effectivePractitionerId = practitionerId || practitioners[0]?.id;
    if (!effectivePractitionerId) return;

    setBillingLoading(true);
    setBillingError(null);
    try {
      const fallbackNote =
        locale === 'de'
          ? `Einzelsitzung (${selectedCodeMeta.code}) durchgeführt, Verlauf dokumentiert.`
          : `Individual session (${selectedCodeMeta.code}) completed and documented.`;
      const summary =
        clinicalNote.trim().length >= 5 ? clinicalNote.trim() : fallbackNote;

      const response = await fetch('/api/fhir/encounters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: patient.id,
          practitionerId: effectivePractitionerId,
          gopCode: selectedCodeMeta.code,
          amountEur: selectedCodeMeta.amountEur,
          summary,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errPayload?.error ?? t('clinical.claimErrorToast'));
      }

      setClinicalNote('');
      await onEncounterCreated(t('karteikarte.encounterSaved'));
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : t('clinical.claimErrorToast'));
    } finally {
      setBillingLoading(false);
    }
  };

  return (
    <>
      {/* Editorial German Karteikarte Header */}
      <Box
        sx={{
          px: 3,
          py: 2.5,
          bgcolor: DS.color.sheet,
          borderBottom: `1px solid ${DS.color.hairline}`,
          flexShrink: 0,
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Stack direction="row" spacing={1.5} alignItems="center" minWidth={0}>
            <MonogramBadge initials={getInitials(patient.fullName)} size={40} />
            <Box minWidth={0}>
              <Typography
                sx={{
                  fontFamily: DS.font.mono,
                  fontSize: '0.66rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: DS.color.accent,
                  fontWeight: 500,
                }}
              >
                {t('karteikarte.title')}
              </Typography>
              <Typography
                noWrap
                sx={{
                  fontFamily: DS.font.serif,
                  fontSize: '1.45rem',
                  fontWeight: 500,
                  lineHeight: 1.15,
                  color: DS.color.ink,
                }}
              >
                {patient.fullName}
              </Typography>
            </Box>
          </Stack>

          <IconButton
            size="small"
            onClick={onClose}
            aria-label={t('karteikarte.closeLabel')}
            data-testid="karteikarte-close-btn"
            sx={{
              color: DS.color.inkSecondary,
              borderRadius: DS.radius.control,
              border: `1px solid ${DS.color.hairline}`,
              '&:hover': { bgcolor: DS.color.sheetSubtle, color: DS.color.ink },
            }}
          >
            <CloseIcon />
          </IconButton>
        </Stack>

        {/* German Muster-style Stammdaten Grid */}
        <Box
          sx={{
            mt: 2,
            border: `1px solid ${DS.color.hairline}`,
            borderRadius: DS.radius.control,
            bgcolor: DS.color.sheetSubtle,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ px: 1.5, py: 1, borderRight: `1px solid ${DS.color.hairline}` }}>
            <Typography
              variant="caption"
              sx={{ fontFamily: DS.font.mono, fontSize: '0.63rem', color: DS.color.inkMuted }}
            >
              {t('clinical.columns.birthDate')}
            </Typography>
            <Typography
              className="tabular-nums"
              sx={{ fontFamily: DS.font.mono, fontSize: '0.77rem', fontWeight: 500 }}
            >
              {patient.birthDate}
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 1, borderRight: `1px solid ${DS.color.hairline}` }}>
            <Typography
              variant="caption"
              sx={{ fontFamily: DS.font.mono, fontSize: '0.63rem', color: DS.color.inkMuted }}
            >
              {patient.insuranceType}
            </Typography>
            <Typography
              className="tabular-nums"
              sx={{ fontFamily: DS.font.mono, fontSize: '0.77rem', fontWeight: 500 }}
            >
              {patient.insuranceNumber}
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 1 }}>
            <Typography
              variant="caption"
              sx={{ fontFamily: DS.font.mono, fontSize: '0.63rem', color: DS.color.inkMuted }}
            >
              DSGVO
            </Typography>
            <Box mt={0.1}>
              <StatusDot
                tone={patient.consentSigned ? 'success' : 'warning'}
                label={
                  patient.consentSigned
                    ? t('clinical.consentSigned')
                    : t('clinical.consentPending')
                }
              />
            </Box>
          </Box>
        </Box>

        <Typography
          variant="caption"
          sx={{
            display: 'block',
            mt: 1,
            color: DS.color.inkMuted,
            fontFamily: DS.font.mono,
            fontSize: '0.68rem',
          }}
        >
          Patient/{patient.id} · {patient.email}
        </Typography>
      </Box>

      {/* Scrollable Chart Body */}
      <Box sx={{ p: 2.75, overflowY: 'auto', flexGrow: 1 }}>
        <Stack spacing={2.25}>
          {/* 1-Click Direct Clinical Actions */}
          <ClinicalSheet sx={{ p: 2.25 }}>
            <SectionKicker>{t('karteikarte.quickActionsTitle')}</SectionKicker>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
              <FormControl size="small" sx={{ minWidth: 132 }}>
                <InputLabel id="karteikarte-provider-label">
                  {t('karteikarte.providerLabel')}
                </InputLabel>
                <Select
                  labelId="karteikarte-provider-label"
                  label={t('karteikarte.providerLabel')}
                  value={videoProvider}
                  onChange={(event) =>
                    setVideoProvider(event.target.value as VideoProviderId)
                  }
                >
                  <MenuItem value="red">RED (KBV)</MenuItem>
                  <MenuItem value="twilio">Twilio</MenuItem>
                  <MenuItem value="livekit">LiveKit</MenuItem>
                </Select>
              </FormControl>

              <Button
                variant="contained"
                startIcon={<VideoSmallIcon />}
                onClick={() => void handleStartVideo()}
                disabled={videoLoading}
                data-testid="karteikarte-video-btn"
                sx={{ flexGrow: 1 }}
              >
                {videoLoading
                  ? t('karteikarte.startingVideo')
                  : t('karteikarte.startVideoBtn')}
              </Button>

              <Button
                variant="outlined"
                startIcon={<CalendarSmallIcon />}
                onClick={() => onBookAppointment(patient.id)}
                data-testid="karteikarte-appointment-btn"
              >
                {t('karteikarte.scheduleAppointmentBtn')}
              </Button>
            </Stack>

            {videoError && (
              <Alert severity="error" sx={{ mt: 1.5 }}>
                {videoError}
              </Alert>
            )}

            {videoSession && (
              <Box
                data-testid="karteikarte-video-result"
                sx={{
                  mt: 1.5,
                  p: 1.5,
                  borderRadius: DS.radius.control,
                  bgcolor: DS.color.sheetSubtle,
                  border: `1px solid ${DS.color.hairline}`,
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={0.75}
                >
                  <Typography variant="subtitle2" sx={{ fontSize: '0.78rem' }}>
                    {t('karteikarte.videoReadyTitle')} · {videoSession.provider.toUpperCase()}
                  </Typography>
                  <StatusDot
                    tone={videoSession.kbwCertified ? 'success' : 'warning'}
                    label={
                      videoSession.kbwCertified
                        ? t('telemedicine.kbvCertified')
                        : t('telemedicine.kbvNotCertified')
                    }
                  />
                </Stack>
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontFamily: DS.font.mono,
                    color: DS.color.ink,
                    wordBreak: 'break-all',
                  }}
                >
                  {videoSession.roomName}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    mt: 0.35,
                    fontFamily: DS.font.mono,
                    color: DS.color.inkSecondary,
                    wordBreak: 'break-all',
                  }}
                >
                  {videoSession.joinUrl}
                </Typography>
              </Box>
            )}
          </ClinicalSheet>

          {/* 1-Click Clinical Note + GOP/EBM Billing */}
          <ClinicalSheet sx={{ p: 2.25 }}>
            <Box
              component="form"
              onSubmit={(event: React.FormEvent) => void handleQuickEncounter(event)}
            >
              <SectionKicker>{t('karteikarte.quickBillTitle')}</SectionKicker>

            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <FormControl fullWidth size="small">
                  <InputLabel id="karteikarte-gop-label">
                    {t('karteikarte.gopCodeLabel')}
                  </InputLabel>
                  <Select
                    labelId="karteikarte-gop-label"
                    label={t('karteikarte.gopCodeLabel')}
                    value={gopCode}
                    onChange={(event) => setGopCode(event.target.value as BillingCode)}
                  >
                    {BILLING_CODES.map((entry) => (
                      <MenuItem key={entry.code} value={entry.code}>
                        {locale === 'de' ? entry.labelDe : entry.labelEn}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <InputLabel id="karteikarte-prac-label">
                    {t('karteikarte.practitionerLabel')}
                  </InputLabel>
                  <Select
                    labelId="karteikarte-prac-label"
                    label={t('karteikarte.practitionerLabel')}
                    value={practitionerId || practitioners[0]?.id || ''}
                    onChange={(event) => setPractitionerId(event.target.value)}
                  >
                    {practitioners.map((prac) => (
                      <MenuItem key={prac.id} value={prac.id}>
                        {prac.fullName}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              <TextField
                size="small"
                multiline
                minRows={2}
                fullWidth
                label={t('karteikarte.noteLabel')}
                placeholder={t('karteikarte.notePlaceholder')}
                value={clinicalNote}
                onChange={(event) => setClinicalNote(event.target.value)}
                inputProps={{ 'data-testid': 'karteikarte-note-input' }}
              />

              {billingError && <Alert severity="error">{billingError}</Alert>}

              <Stack direction="row" justifyContent="flex-end">
                <Button
                  type="submit"
                  variant="contained"
                  color="secondary"
                  size="small"
                  disabled={billingLoading || practitioners.length === 0}
                  data-testid="karteikarte-bill-btn"
                  className="tabular-nums"
                >
                  {billingLoading
                    ? t('karteikarte.submittingEncounter')
                    : `${t('karteikarte.submitEncounterBtn')} · ${formatEur(selectedCodeMeta.amountEur, locale)}`}
                </Button>
              </Stack>
            </Stack>
            </Box>
          </ClinicalSheet>

          {/* Appointments for Patient */}
          <ClinicalSheet>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                px: 2.25,
                py: 1.35,
                bgcolor: DS.color.sheetSubtle,
                borderBottom: `1px solid ${DS.color.hairline}`,
              }}
            >
              <Typography sx={{ fontFamily: DS.font.serif, fontSize: '1.02rem', fontWeight: 500 }}>
                {t('karteikarte.sectionAppointments')}
              </Typography>
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
              >
                {patientAppointments.length}
              </Typography>
            </Stack>

            {patientAppointments.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2.25 }}>
                {t('karteikarte.emptyAppointments')}
              </Typography>
            ) : (
              <Box>
                {patientAppointments.map((apt, idx) => {
                  const canComplete =
                    apt.status === 'booked' ||
                    apt.status === 'arrived' ||
                    apt.status === 'pending';
                  const isBusy = completingAppointmentId === apt.id;
                  return (
                    <Stack
                      key={apt.id}
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1.5}
                      sx={{
                        px: 2.25,
                        py: 1.4,
                        borderBottom:
                          idx < patientAppointments.length - 1
                            ? `1px solid ${DS.color.hairlineSoft}`
                            : 'none',
                      }}
                    >
                      <Box minWidth={0}>
                        <Typography
                          variant="body2"
                          fontWeight={500}
                          className="tabular-nums"
                          sx={{ fontFamily: DS.font.mono, fontSize: '0.78rem' }}
                        >
                          {formatDateTime(apt.start, locale)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {t(`clinical.sessionTypes.${apt.sessionType}`)} · {apt.durationMinutes}{' '}
                          {t('clinical.minutesShort')} · {apt.practitionerName}
                        </Typography>
                      </Box>

                      {canComplete ? (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={completingAppointmentId !== null}
                          onClick={() => void onCompleteAppointment(apt)}
                        >
                          {isBusy
                            ? t('clinical.completingSession')
                            : t('clinical.completeAndBill')}
                        </Button>
                      ) : (
                        <StatusDot
                          tone="success"
                          label={t(`clinical.statuses.${apt.status}`, {
                            defaultValue: apt.status,
                          })}
                        />
                      )}
                    </Stack>
                  );
                })}
              </Box>
            )}
          </ClinicalSheet>

          {/* Chronological Clinical Encounters */}
          <ClinicalSheet>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                px: 2.25,
                py: 1.35,
                bgcolor: DS.color.sheetSubtle,
                borderBottom: `1px solid ${DS.color.hairline}`,
              }}
            >
              <Typography sx={{ fontFamily: DS.font.serif, fontSize: '1.02rem', fontWeight: 500 }}>
                {t('karteikarte.sectionEncounters')}
              </Typography>
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
              >
                {patientEncounters.length}
              </Typography>
            </Stack>

            {patientEncounters.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2.25 }}>
                {t('karteikarte.emptyEncounters')}
              </Typography>
            ) : (
              <Box>
                {patientEncounters.map((enc, idx) => (
                  <Box
                    key={enc.id}
                    sx={{
                      px: 2.25,
                      py: 1.5,
                      borderBottom:
                        idx < patientEncounters.length - 1
                          ? `1px solid ${DS.color.hairlineSoft}`
                          : 'none',
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      mb={0.5}
                    >
                      <Typography
                        variant="caption"
                        className="tabular-nums"
                        sx={{ color: DS.color.inkMuted, fontFamily: DS.font.mono }}
                      >
                        {formatDateTime(enc.startedAt, locale)} · {enc.practitionerName}
                      </Typography>
                      <CodeStamp label={enc.gopCode} mono />
                    </Stack>
                    <Typography variant="body2" sx={{ color: DS.color.ink, lineHeight: 1.55 }}>
                      {enc.summary}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </ClinicalSheet>

          {/* Billing Claims Summary */}
          <ClinicalSheet>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                px: 2.25,
                py: 1.35,
                bgcolor: DS.color.sheetSubtle,
                borderBottom: `1px solid ${DS.color.hairline}`,
              }}
            >
              <Typography sx={{ fontFamily: DS.font.serif, fontSize: '1.02rem', fontWeight: 500 }}>
                {t('karteikarte.sectionClaims')}
              </Typography>
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{ fontFamily: DS.font.mono, fontWeight: 600, color: DS.color.accent }}
              >
                {t('karteikarte.openBillingTotal')}: {formatEur(openBalanceEur, locale)}
              </Typography>
            </Stack>

            {patientClaims.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2.25 }}>
                {t('karteikarte.emptyClaims')}
              </Typography>
            ) : (
              <Box>
                {patientClaims.map((claim, idx) => (
                  <Stack
                    key={claim.id}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{
                      px: 2.25,
                      py: 1.3,
                      borderBottom:
                        idx < patientClaims.length - 1
                          ? `1px solid ${DS.color.hairlineSoft}`
                          : 'none',
                    }}
                  >
                    <Box>
                      <CodeStamp label={claim.gopCode} mono />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ ml: 1 }}
                      >
                        {claim.insurerType} ·{' '}
                        {t(`clinical.statuses.${claim.status}`, {
                          defaultValue: claim.status,
                        })}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      className="tabular-nums"
                      sx={{ fontFamily: DS.font.mono, fontWeight: 600 }}
                    >
                      {formatEur(claim.amountEur, locale)}
                    </Typography>
                  </Stack>
                ))}
              </Box>
            )}
          </ClinicalSheet>
        </Stack>
      </Box>
    </>
  );
}

export function PatientKarteikarte(props: PatientKarteikarteProps) {
  const { patient, onClose, ...rest } = props;

  return (
    <Drawer
      anchor="right"
      open={Boolean(patient)}
      onClose={onClose}
      transitionDuration={{ enter: 220, exit: 170 }}
      slotProps={{
        backdrop: {
          sx: {
            backgroundColor: 'rgba(24, 36, 32, 0.28)',
          },
        },
        paper: {
          'data-testid': 'patient-karteikarte-drawer',
          sx: {
            width: { xs: '100vw', sm: 548 },
            maxWidth: '100vw',
            bgcolor: DS.color.canvas,
            borderLeft: `1px solid ${DS.color.hairlineStrong}`,
            borderTop: 'none',
            borderRight: 'none',
            borderBottom: 'none',
            boxShadow: '-16px 0 42px rgba(24, 36, 32, 0.14)',
            display: 'flex',
            flexDirection: 'column',
          },
        } as Record<string, unknown>,
      }}
    >
      {patient && (
        <PatientKarteikarteBody
          key={patient.id}
          patient={patient}
          onClose={onClose}
          {...rest}
        />
      )}
    </Drawer>
  );
}
