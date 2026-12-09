'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  LinearProgress,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { BrandLogoLockup } from '@/design-system/BrandLogo';
import {
  ClinicalSheet,
  CodeStamp,
  EditorialPageHeader,
  MonogramBadge,
  SheetHeader,
  StatusDot,
} from '@/design-system/primitives';
import { DS } from '@/design-system/tokens';
import type {
  AppointmentSummary,
  ClinicalOverviewResponse,
} from '@/modules/fhir/types';
import type { SupportedLocale } from '@/locales/i18n';
import { AiVoicePanel } from './AiVoicePanel';
import { AppointmentFormDialog } from './AppointmentFormDialog';
import { BotsConsolePanel } from './BotsConsolePanel';
import { PatientFormDialog } from './PatientFormDialog';
import { PatientKarteikarte } from './PatientKarteikarte';
import { TelemedicinePanel } from './TelemedicinePanel';

function PatientsNavIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="10" cy="7.5" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M17.5 8.5a2.5 2.5 0 0 1 0 5M20 19v-1.2a3 3 0 0 0-2.2-2.9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VideoNavIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3"
        y="6.5"
        width="13"
        height="11"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M16 10.2 21 7.5v9l-5-2.7v-3.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DocumentNavIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 3.5h7l4.5 4.5v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14 3.5V8h4.5M9.5 12.5h5M9.5 16h3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AutomationNavIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="6" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="18" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="18" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M8.2 6h7.6M7 8l4 8M17 8l-4 8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.65" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 17 17 7M9 7h8v8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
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

export function ClinicalDashboard() {
  const { t, i18n } = useTranslation();
  const activeLocale: SupportedLocale = i18n.language.startsWith('en') ? 'en' : 'de';

  const { data, error, isLoading, mutate } = useSWR<ClinicalOverviewResponse>(
    '/api/fhir/overview',
  );

  const [activeTab, setActiveTab] = useState(0);
  const [ledgerTab, setLedgerTab] = useState<'encounters' | 'claims'>('encounters');
  const [patientQuery, setPatientQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [preselectedAppointmentPatientId, setPreselectedAppointmentPatientId] = useState<
    string | undefined
  >(undefined);
  const [patientDialogOpen, setPatientDialogOpen] = useState(false);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [completingAppointmentId, setCompletingAppointmentId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<{
    severity: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleLanguageChange = (nextLocale: SupportedLocale) => {
    void i18n.changeLanguage(nextLocale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLocale;
    }
  };

  const handleCompleteSession = async (appointment: AppointmentSummary) => {
    setCompletingAppointmentId(appointment.id);
    try {
      const isInitial = appointment.sessionType === 'erstgespraech';
      const sessionLabel = t(`clinical.sessionTypes.${appointment.sessionType}`);
      const summary =
        activeLocale === 'de'
          ? `Online-Sitzung (${sessionLabel}) planmäßig durchgeführt und klinisch dokumentiert.`
          : `Online psychotherapy session (${sessionLabel}) completed and clinically documented.`;

      const response = await fetch('/api/fhir/encounters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: appointment.patientId,
          practitionerId: appointment.practitionerId,
          appointmentId: appointment.id,
          gopCode: isInitial ? 'EBM-35151' : 'EBM-35425',
          amountEur: isInitial ? 134.06 : 114.82,
          summary,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errPayload?.error ?? t('clinical.claimErrorToast'));
      }

      await mutate();
      setToast({ severity: 'success', message: t('clinical.claimCreatedToast') });
    } catch (err) {
      setToast({
        severity: 'error',
        message: err instanceof Error ? err.message : t('clinical.claimErrorToast'),
      });
    } finally {
      setCompletingAppointmentId(null);
    }
  };

  const patients = useMemo(() => data?.patients ?? [], [data?.patients]);
  const practitioners = data?.practitioners ?? [];
  const appointments = data?.appointments ?? [];
  const encounters = data?.encounters ?? [];
  const claims = data?.claims ?? [];

  const filteredPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (patient) =>
        patient.fullName.toLowerCase().includes(q) ||
        patient.email.toLowerCase().includes(q) ||
        patient.insuranceType.toLowerCase().includes(q) ||
        patient.insuranceNumber.toLowerCase().includes(q),
    );
  }, [patientQuery, patients]);

  const selectedPatient = useMemo(
    () => (selectedPatientId ? (patients.find((p) => p.id === selectedPatientId) ?? null) : null),
    [patients, selectedPatientId],
  );

  const gkvCount = patients.filter((p) => p.insuranceType === 'GKV').length;
  const pkvCount = patients.filter((p) => p.insuranceType !== 'GKV').length;

  const practiceNavItems = [
    {
      index: 0,
      testId: 'tab-clinical',
      label: t('tabs.clinical'),
      icon: <PatientsNavIcon />,
      count: data ? String(data.kpis.patients) : undefined,
    },
    {
      index: 1,
      testId: 'tab-telemedicine',
      label: t('tabs.telemedicine'),
      icon: <VideoNavIcon />,
    },
    {
      index: 2,
      testId: 'tab-ai',
      label: t('tabs.ai'),
      icon: <DocumentNavIcon />,
    },
  ];

  const operationsNavItems = [
    {
      index: 3,
      testId: 'tab-bots',
      label: t('tabs.bots'),
      icon: <AutomationNavIcon />,
      count: data ? String(data.kpis.activeBots) : '10',
    },
  ];

  const pageMeta = [
    {
      eyebrow: activeLocale === 'de' ? 'PRAXISBETRIEB · TAGESANSICHT' : 'CLINICAL WORKSPACE · DAILY VIEW',
      title: t('clinical.pageTitle'),
      subtitle: t('clinical.pageSubtitle'),
    },
    {
      eyebrow: activeLocale === 'de' ? 'TELEMEDIZIN · ANLAGE 31B BMV-Ä' : 'TELEHEALTH · VIDEO ADAPTER',
      title: t('telemedicine.title'),
      subtitle: t('telemedicine.subtitle'),
    },
    {
      eyebrow: activeLocale === 'de' ? 'DOKUMENTATION · EUROPE-WEST3' : 'CLINICAL NOTES · EUROPE-WEST3',
      title: t('ai.pageTitle'),
      subtitle: t('ai.pageSubtitle'),
    },
    {
      eyebrow: activeLocale === 'de' ? 'BETRIEB · MEDPLUM FHIR R4' : 'OPERATIONS · MEDPLUM FHIR R4',
      title: t('bots.title'),
      subtitle: t('bots.subtitle'),
    },
  ][activeTab];

  const renderNavItem = (item: {
    index: number;
    testId: string;
    label: string;
    icon: React.ReactNode;
    count?: string;
  }) => {
    const isActive = activeTab === item.index;
    return (
      <Box
        key={item.testId}
        component="button"
        type="button"
        role="tab"
        aria-selected={isActive}
        data-testid={item.testId}
        onClick={() => setActiveTab(item.index)}
        sx={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25,
          px: 1.35,
          py: 0.95,
          borderRadius: DS.radius.control,
          border: 'none',
          borderLeft: isActive
            ? `2px solid ${DS.color.accentBright}`
            : '2px solid transparent',
          bgcolor: isActive ? DS.color.railSurface : 'transparent',
          color: isActive ? DS.color.railInk : DS.color.railSecondary,
          cursor: 'pointer',
          fontFamily: DS.font.sans,
          fontSize: '0.83rem',
          fontWeight: isActive ? 600 : 400,
          textAlign: 'left',
          transition: 'background-color 120ms ease, color 120ms ease',
          '&:hover': {
            bgcolor: isActive ? DS.color.railSurface : DS.color.railHover,
            color: DS.color.railInk,
          },
        }}
      >
        <Box
          component="span"
          sx={{ display: 'flex', alignItems: 'center', gap: 1.15, minWidth: 0 }}
        >
          <Box
            component="span"
            sx={{
              display: 'flex',
              color: isActive ? DS.color.accentBright : DS.color.railMuted,
              flexShrink: 0,
            }}
          >
            {item.icon}
          </Box>
          <Box
            component="span"
            sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {item.label}
          </Box>
        </Box>
        {item.count !== undefined && (
          <Box
            component="span"
            className="tabular-nums"
            sx={{
              fontSize: '0.7rem',
              fontFamily: DS.font.mono,
              color: isActive ? DS.color.railInk : DS.color.railMuted,
            }}
          >
            {item.count}
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
      }}
    >
      {/* Left Architectural Dark Rail (Tannengrün) */}
      <Box
        component="aside"
        sx={{
          width: { xs: '100%', md: 242 },
          flexShrink: 0,
          bgcolor: DS.color.railBg,
          color: DS.color.railInk,
          borderRight: { xs: 'none', md: '1px solid #101916' },
          display: 'flex',
          flexDirection: 'column',
          position: { xs: 'static', md: 'sticky' },
          top: 0,
          height: { xs: 'auto', md: '100vh' },
        }}
      >
        {/* Practice Masthead */}
        <Box
          sx={{
            px: 2.25,
            py: 2.25,
            borderBottom: `1px solid ${DS.color.railBorder}`,
          }}
        >
          <BrandLogoLockup subtitle={t('app.subtitle')} variant="onDark" />
        </Box>

        {/* Navigation Groups */}
        <Box
          role="tablist"
          aria-orientation="vertical"
          sx={{
            px: 1.25,
            py: 2,
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            overflowY: 'auto',
          }}
        >
          <Box>
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                px: 1.35,
                mb: 0.85,
                fontFamily: DS.font.mono,
                fontSize: '0.63rem',
                fontWeight: 500,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: DS.color.railMuted,
              }}
            >
              {t('app.navPractice')}
            </Typography>
            <Stack spacing={0.35}>{practiceNavItems.map(renderNavItem)}</Stack>
          </Box>

          <Box>
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                px: 1.35,
                mb: 0.85,
                fontFamily: DS.font.mono,
                fontSize: '0.63rem',
                fontWeight: 500,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: DS.color.railMuted,
              }}
            >
              {t('app.navOperations')}
            </Typography>
            <Stack spacing={0.35}>{operationsNavItems.map(renderNavItem)}</Stack>
          </Box>
        </Box>

        {/* Rail Footer: Practitioner, Language & Quiet Status */}
        <Box
          sx={{
            px: 2,
            pt: 1.75,
            pb: { xs: 2, md: 3.5 },
            borderTop: `1px solid ${DS.color.railBorder}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.2} alignItems="center">
            <MonogramBadge initials="CW" size={28} dark />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="body2"
                noWrap
                sx={{
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  lineHeight: 1.2,
                  color: DS.color.railInk,
                }}
              >
                {t('app.activePractitionerName')}
              </Typography>
              <Typography
                variant="caption"
                noWrap
                sx={{ color: DS.color.railMuted, display: 'block', fontSize: '0.69rem' }}
              >
                {t('app.activePractitionerRole')}
              </Typography>
            </Box>
          </Stack>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            spacing={1}
          >
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.65,
                fontSize: '0.68rem',
                color: DS.color.railSecondary,
                fontFamily: DS.font.mono,
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  bgcolor: data?.mode === 'medplum' ? '#58B38B' : DS.color.accentBright,
                  flexShrink: 0,
                }}
              />
              {data?.mode === 'medplum'
                ? t('app.badgeFhirMedplum')
                : t('app.badgeFhirMock')}{' '}
              · {t('app.badgeRegion')}
            </Box>

            <Box
              role="group"
              aria-label={t('app.languageLabel')}
              sx={{
                display: 'inline-flex',
                p: '2px',
                borderRadius: DS.radius.tag,
                bgcolor: 'rgba(244, 240, 232, 0.08)',
                border: `1px solid ${DS.color.railBorder}`,
              }}
            >
              <Box
                component="button"
                type="button"
                data-testid="lang-toggle-de"
                onClick={() => handleLanguageChange('de')}
                sx={{
                  border: 'none',
                  borderRadius: '2px',
                  px: 0.9,
                  py: 0.22,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  fontFamily: DS.font.mono,
                  cursor: 'pointer',
                  bgcolor: activeLocale === 'de' ? DS.color.railInk : 'transparent',
                  color: activeLocale === 'de' ? DS.color.railBg : DS.color.railSecondary,
                }}
              >
                DE
              </Box>
              <Box
                component="button"
                type="button"
                data-testid="lang-toggle-en"
                onClick={() => handleLanguageChange('en')}
                sx={{
                  border: 'none',
                  borderRadius: '2px',
                  px: 0.9,
                  py: 0.22,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  fontFamily: DS.font.mono,
                  cursor: 'pointer',
                  bgcolor: activeLocale === 'en' ? DS.color.railInk : 'transparent',
                  color: activeLocale === 'en' ? DS.color.railBg : DS.color.railSecondary,
                }}
              >
                EN
              </Box>
            </Box>
          </Stack>
        </Box>
      </Box>

      {/* Main Warm Parchment Workspace */}
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
        {isLoading && (
          <LinearProgress
            sx={{
              height: 2,
              bgcolor: DS.color.hairlineSoft,
              '& .MuiLinearProgress-bar': { bgcolor: DS.color.accent },
            }}
          />
        )}

        <Box sx={{ maxWidth: 1260, mx: 'auto', px: { xs: 2, sm: 3.5, lg: 5 }, py: 3.5 }}>
          <EditorialPageHeader
            eyebrow={pageMeta.eyebrow}
            title={pageMeta.title}
            subtitle={pageMeta.subtitle}
            actions={
              activeTab === 0 ? (
                <>
                  <Button
                    variant="outlined"
                    startIcon={<PlusIcon />}
                    onClick={() => {
                      setPreselectedAppointmentPatientId(undefined);
                      setAppointmentDialogOpen(true);
                    }}
                    disabled={patients.length === 0 || practitioners.length === 0}
                    data-testid="open-new-appointment-btn"
                  >
                    {t('clinical.newAppointment')}
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<PlusIcon />}
                    onClick={() => setPatientDialogOpen(true)}
                    data-testid="open-new-patient-btn"
                  >
                    {t('clinical.newPatient')}
                  </Button>
                </>
              ) : undefined
            }
          />

          {error && (
            <Alert
              severity="error"
              sx={{ mb: 3 }}
              action={
                <Button color="inherit" size="small" onClick={() => void mutate()}>
                  {t('app.retry')}
                </Button>
              }
            >
              {t('app.errorLoad')} ({error.message})
            </Alert>
          )}

          {/* View 0: Asymmetric Clinical Workstation (Tagesansicht) */}
          {activeTab === 0 && (
            <Stack spacing={2.5}>
              {/* Quiet Architectural Practice Ledger Line (replaces generic 6 KPI boxes) */}
              <Stack
                direction="row"
                flexWrap="wrap"
                useFlexGap
                spacing={2.5}
                alignItems="center"
                sx={{
                  px: 0.25,
                  pb: 0.5,
                  fontFamily: DS.font.mono,
                  fontSize: '0.73rem',
                  color: DS.color.inkSecondary,
                }}
              >
                <Box data-testid="kpi-patients" className="tabular-nums">
                  <Box component="span" sx={{ color: DS.color.ink, fontWeight: 600 }}>
                    {data ? data.kpis.patients : '—'}
                  </Box>{' '}
                  {t('kpis.patients')}
                </Box>
                <Box sx={{ color: DS.color.hairlineStrong }}>/</Box>
                <Box data-testid="kpi-upcomingAppointments" className="tabular-nums">
                  <Box component="span" sx={{ color: DS.color.ink, fontWeight: 600 }}>
                    {data ? data.kpis.upcomingAppointments : '—'}
                  </Box>{' '}
                  {t('kpis.upcomingAppointments')}
                </Box>
                <Box sx={{ color: DS.color.hairlineStrong }}>/</Box>
                <Box data-testid="kpi-completedEncounters" className="tabular-nums">
                  <Box component="span" sx={{ color: DS.color.ink, fontWeight: 600 }}>
                    {data ? data.kpis.completedEncounters : '—'}
                  </Box>{' '}
                  {t('kpis.completedEncounters')}
                </Box>
                <Box sx={{ color: DS.color.hairlineStrong }}>/</Box>
                <Box data-testid="kpi-openClaimsEur" className="tabular-nums">
                  <Box component="span" sx={{ color: DS.color.accent, fontWeight: 600 }}>
                    {data ? formatEur(data.kpis.openClaimsEur, activeLocale) : '—'}
                  </Box>{' '}
                  {t('kpis.openClaimsEur')}
                </Box>
              </Stack>

              {/* Asymmetric 2-Column Clinical Split */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', lg: '1.48fr 1fr' },
                  gap: 3,
                  alignItems: 'start',
                }}
              >
                {/* Left Column: Patient Chart Register + Documentation/Billing Ledger */}
                <Stack spacing={3}>
                  {/* Patient Register */}
                  <ClinicalSheet>
                    <SheetHeader
                      kicker="FHIR R4 · PATIENT"
                      title={t('clinical.patientsTitle')}
                      meta={`${filteredPatients.length}/${patients.length}`}
                      action={
                        <TextField
                          size="small"
                          placeholder={t('clinical.searchPatientsPlaceholder')}
                          value={patientQuery}
                          onChange={(event) => setPatientQuery(event.target.value)}
                          sx={{ width: { xs: '100%', sm: 294 } }}
                          slotProps={{
                            input: {
                              startAdornment: (
                                <InputAdornment
                                  position="start"
                                  sx={{ color: DS.color.inkMuted }}
                                >
                                  <SearchIcon />
                                </InputAdornment>
                              ),
                            },
                          }}
                        />
                      }
                    />

                    <TableContainer>
                      <Table size="small" data-testid="patients-table">
                        <TableHead>
                          <TableRow>
                            <TableCell>{t('clinical.columns.name')}</TableCell>
                            <TableCell>{t('clinical.columns.birthDate')}</TableCell>
                            <TableCell>{t('clinical.columns.insurance')}</TableCell>
                            <TableCell>{t('clinical.columns.consent')}</TableCell>
                            <TableCell align="right" sx={{ width: 92 }} />
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {filteredPatients.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                                <Typography variant="body2" color="text.secondary">
                                  {isLoading ? t('app.loading') : t('clinical.emptyPatients')}
                                </Typography>
                              </TableCell>
                            </TableRow>
                          ) : (
                            filteredPatients.map((patient) => {
                              const isSelected = selectedPatientId === patient.id;
                              return (
                                <TableRow
                                  key={patient.id}
                                  hover
                                  selected={isSelected}
                                  onClick={() => setSelectedPatientId(patient.id)}
                                  data-testid={`patient-row-${patient.id}`}
                                  sx={{
                                    cursor: 'pointer',
                                    '&.Mui-selected': {
                                      bgcolor: DS.color.sheetHover,
                                      '&:hover': { bgcolor: '#EFEAE0' },
                                    },
                                  }}
                                >
                                  <TableCell
                                    sx={{
                                      borderLeft: isSelected
                                        ? `2px solid ${DS.color.accent}`
                                        : '2px solid transparent',
                                    }}
                                  >
                                    <Stack direction="row" spacing={1.25} alignItems="center">
                                      <MonogramBadge initials={getInitials(patient.fullName)} />
                                      <Box>
                                        <Typography
                                          noWrap
                                          sx={{
                                            fontSize: '0.86rem',
                                            fontWeight: 600,
                                            color: DS.color.ink,
                                            lineHeight: 1.25,
                                          }}
                                        >
                                          {patient.fullName}
                                        </Typography>
                                        <Typography
                                          variant="caption"
                                          sx={{
                                            fontFamily: DS.font.mono,
                                            fontSize: '0.7rem',
                                            color: DS.color.inkMuted,
                                            display: 'block',
                                          }}
                                        >
                                          {patient.insuranceNumber}
                                        </Typography>
                                      </Box>
                                    </Stack>
                                  </TableCell>
                                  <TableCell
                                    className="tabular-nums"
                                    sx={{
                                      fontFamily: DS.font.mono,
                                      fontSize: '0.77rem',
                                      color: DS.color.inkSecondary,
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {patient.birthDate}
                                  </TableCell>
                                  <TableCell>
                                    <CodeStamp label={patient.insuranceType} />
                                  </TableCell>
                                  <TableCell>
                                    <StatusDot
                                      tone={patient.consentSigned ? 'success' : 'warning'}
                                      label={
                                        patient.consentSigned
                                          ? t('clinical.consentSigned')
                                          : t('clinical.consentPending')
                                      }
                                    />
                                  </TableCell>
                                  <TableCell align="right">
                                    <Box
                                      component="span"
                                      sx={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 0.4,
                                        fontSize: '0.74rem',
                                        fontWeight: 500,
                                        color: isSelected
                                          ? DS.color.accent
                                          : DS.color.inkSecondary,
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {t('karteikarte.openChartHint')}
                                      <ArrowUpRightIcon />
                                    </Box>
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </ClinicalSheet>

                  {/* Unified Clinical Ledger (Encounters / Claims Switcher) */}
                  <ClinicalSheet>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1.25}
                      sx={{
                        px: 2.5,
                        py: 1.5,
                        bgcolor: DS.color.sheetSubtle,
                        borderBottom: `1px solid ${DS.color.hairline}`,
                      }}
                    >
                      <Stack direction="row" spacing={2.5} alignItems="center">
                        <Box
                          component="button"
                          type="button"
                          onClick={() => setLedgerTab('encounters')}
                          sx={{
                            border: 'none',
                            background: 'none',
                            p: 0,
                            pb: 0.5,
                            cursor: 'pointer',
                            fontFamily: DS.font.serif,
                            fontSize: '1.08rem',
                            fontWeight: 500,
                            color:
                              ledgerTab === 'encounters' ? DS.color.ink : DS.color.inkMuted,
                            borderBottom:
                              ledgerTab === 'encounters'
                                ? `2px solid ${DS.color.accent}`
                                : '2px solid transparent',
                          }}
                        >
                          {t('clinical.encountersListTitle')}{' '}
                          <Box
                            component="span"
                            sx={{ fontFamily: DS.font.mono, fontSize: '0.72rem' }}
                          >
                            ({encounters.length})
                          </Box>
                        </Box>

                        <Box
                          component="button"
                          type="button"
                          onClick={() => setLedgerTab('claims')}
                          sx={{
                            border: 'none',
                            background: 'none',
                            p: 0,
                            pb: 0.5,
                            cursor: 'pointer',
                            fontFamily: DS.font.serif,
                            fontSize: '1.08rem',
                            fontWeight: 500,
                            color: ledgerTab === 'claims' ? DS.color.ink : DS.color.inkMuted,
                            borderBottom:
                              ledgerTab === 'claims'
                                ? `2px solid ${DS.color.accent}`
                                : '2px solid transparent',
                          }}
                        >
                          {t('clinical.claimsListTitle')}{' '}
                          <Box
                            component="span"
                            sx={{ fontFamily: DS.font.mono, fontSize: '0.72rem' }}
                          >
                            ({claims.length})
                          </Box>
                        </Box>
                      </Stack>
                    </Stack>

                    {ledgerTab === 'encounters' ? (
                      <TableContainer>
                        <Table size="small" data-testid="encounters-table">
                          <TableHead>
                            <TableRow>
                              <TableCell>{t('clinical.columns.patient')}</TableCell>
                              <TableCell>{t('clinical.columns.code')}</TableCell>
                              <TableCell>{t('clinical.columns.summary')}</TableCell>
                              <TableCell>{t('clinical.columns.status')}</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {encounters.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 3.5 }}>
                                  <Typography variant="body2" color="text.secondary">
                                    {t('clinical.emptyEncounters')}
                                  </Typography>
                                </TableCell>
                              </TableRow>
                            ) : (
                              encounters.map((enc) => (
                                <TableRow
                                  key={enc.id}
                                  hover
                                  onClick={() => setSelectedPatientId(enc.patientId)}
                                  sx={{ cursor: 'pointer' }}
                                >
                                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                    <Typography variant="body2" fontWeight={500}>
                                      {enc.patientName}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      {enc.practitionerName}
                                    </Typography>
                                  </TableCell>
                                  <TableCell>
                                    <CodeStamp label={enc.gopCode} mono />
                                  </TableCell>
                                  <TableCell sx={{ maxWidth: 280 }}>
                                    <Typography
                                      variant="body2"
                                      noWrap
                                      title={enc.summary}
                                      sx={{ color: DS.color.inkSecondary }}
                                    >
                                      {enc.summary}
                                    </Typography>
                                  </TableCell>
                                  <TableCell>
                                    <StatusDot
                                      tone={enc.status === 'finished' ? 'success' : 'info'}
                                      label={t(`clinical.statuses.${enc.status}`, {
                                        defaultValue: enc.status,
                                      })}
                                    />
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    ) : (
                      <TableContainer>
                        <Table size="small" data-testid="claims-table">
                          <TableHead>
                            <TableRow>
                              <TableCell>{t('clinical.columns.patient')}</TableCell>
                              <TableCell>{t('clinical.columns.code')}</TableCell>
                              <TableCell align="right">{t('clinical.columns.amount')}</TableCell>
                              <TableCell>{t('clinical.columns.status')}</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {claims.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 3.5 }}>
                                  <Typography variant="body2" color="text.secondary">
                                    {t('clinical.emptyClaims')}
                                  </Typography>
                                </TableCell>
                              </TableRow>
                            ) : (
                              claims.map((claim) => (
                                <TableRow
                                  key={claim.id}
                                  hover
                                  onClick={() => setSelectedPatientId(claim.patientId)}
                                  sx={{ cursor: 'pointer' }}
                                >
                                  <TableCell>
                                    <Typography variant="body2" fontWeight={500}>
                                      {claim.patientName}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      {claim.insurerType}
                                    </Typography>
                                  </TableCell>
                                  <TableCell>
                                    <CodeStamp label={claim.gopCode} mono />
                                  </TableCell>
                                  <TableCell
                                    align="right"
                                    className="tabular-nums"
                                    sx={{ fontWeight: 600, fontFamily: DS.font.mono }}
                                  >
                                    {formatEur(claim.amountEur, activeLocale)}
                                  </TableCell>
                                  <TableCell>
                                    <StatusDot
                                      tone={claim.status === 'active' ? 'warning' : 'neutral'}
                                      label={t(`clinical.statuses.${claim.status}`, {
                                        defaultValue: claim.status,
                                      })}
                                    />
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </ClinicalSheet>
                </Stack>

                {/* Right Column: Vertical Clinical Agenda + Quartalsabrechnung */}
                <Stack spacing={3} sx={{ position: { lg: 'sticky' }, top: { lg: 24 } }}>
                  {/* Vertical Session Agenda */}
                  <ClinicalSheet data-testid="appointments-table">
                    <SheetHeader
                      kicker={activeLocale === 'de' ? 'SPRECHSTUNDE · AGENDA' : 'CLINICAL AGENDA'}
                      title={t('clinical.appointmentsTitle')}
                      meta={String(appointments.length)}
                    />

                    {appointments.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>
                        {isLoading ? t('app.loading') : t('clinical.emptyAppointments')}
                      </Typography>
                    ) : (
                      <Box>
                        {appointments.map((apt, idx) => {
                          const canComplete =
                            apt.status === 'booked' ||
                            apt.status === 'arrived' ||
                            apt.status === 'pending';
                          const isBusy = completingAppointmentId === apt.id;
                          return (
                            <Box
                              key={apt.id}
                              sx={{
                                p: 2.25,
                                borderBottom:
                                  idx < appointments.length - 1
                                    ? `1px solid ${DS.color.hairlineSoft}`
                                    : 'none',
                                borderLeft: `3px solid ${
                                  apt.status === 'fulfilled'
                                    ? DS.color.success
                                    : DS.color.accent
                                }`,
                                transition: 'background-color 120ms ease',
                                '&:hover': { bgcolor: DS.color.sheetHover },
                              }}
                            >
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                                spacing={1}
                                mb={0.75}
                              >
                                <Typography
                                  className="tabular-nums"
                                  sx={{
                                    fontFamily: DS.font.mono,
                                    fontSize: '0.75rem',
                                    fontWeight: 500,
                                    color: DS.color.inkSecondary,
                                  }}
                                >
                                  {formatDateTime(apt.start, activeLocale)} ·{' '}
                                  {apt.durationMinutes} {t('clinical.minutesShort')}
                                </Typography>
                                <StatusDot
                                  tone={
                                    apt.status === 'fulfilled'
                                      ? 'success'
                                      : apt.status === 'cancelled'
                                        ? 'neutral'
                                        : 'info'
                                  }
                                  label={t(`clinical.statuses.${apt.status}`, {
                                    defaultValue: apt.status,
                                  })}
                                />
                              </Stack>

                              <Typography
                                onClick={() => setSelectedPatientId(apt.patientId)}
                                sx={{
                                  fontFamily: DS.font.serif,
                                  fontSize: '1.12rem',
                                  fontWeight: 500,
                                  color: DS.color.ink,
                                  cursor: 'pointer',
                                  lineHeight: 1.25,
                                  '&:hover': { color: DS.color.accent },
                                }}
                              >
                                {apt.patientName}
                              </Typography>

                              <Stack
                                direction="row"
                                spacing={1}
                                alignItems="center"
                                mt={0.5}
                                mb={1.5}
                              >
                                <CodeStamp
                                  label={t(`clinical.sessionTypes.${apt.sessionType}`)}
                                />
                                <Typography variant="caption" color="text.secondary">
                                  {apt.practitionerName}
                                </Typography>
                              </Stack>

                              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={() => setSelectedPatientId(apt.patientId)}
                                >
                                  {t('karteikarte.openChartHint')}
                                </Button>
                                {canComplete && (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    disabled={completingAppointmentId !== null}
                                    onClick={() => void handleCompleteSession(apt)}
                                    data-testid={`complete-appointment-${apt.id}`}
                                  >
                                    {isBusy
                                      ? t('clinical.completingSession')
                                      : t('clinical.completeAndBill')}
                                  </Button>
                                )}
                              </Stack>
                            </Box>
                          );
                        })}
                      </Box>
                    )}
                  </ClinicalSheet>

                  {/* Quartalsabrechnung Compact Ledger */}
                  <ClinicalSheet sx={{ bgcolor: DS.color.sheetSubtle }}>
                    <Box sx={{ p: 2.5 }}>
                      <Typography
                        variant="caption"
                        sx={{
                          fontFamily: DS.font.mono,
                          fontSize: '0.66rem',
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: DS.color.inkMuted,
                          display: 'block',
                        }}
                      >
                        {activeLocale === 'de'
                          ? 'QUARTALSABRECHNUNG · EBM / GOÄ'
                          : 'QUARTERLY BILLING · EBM / GOÄ'}
                      </Typography>

                      <Typography
                        className="tabular-nums"
                        sx={{
                          fontFamily: DS.font.serif,
                          fontSize: '1.9rem',
                          fontWeight: 500,
                          color: DS.color.ink,
                          letterSpacing: '-0.02em',
                          mt: 0.4,
                          lineHeight: 1.15,
                        }}
                      >
                        {data ? formatEur(data.kpis.openClaimsEur, activeLocale) : '—'}
                      </Typography>

                      <Box
                        sx={{
                          mt: 2,
                          pt: 1.75,
                          borderTop: `1px solid ${DS.color.hairline}`,
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: 1.5,
                        }}
                      >
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{ color: DS.color.inkMuted, display: 'block' }}
                          >
                            GKV
                          </Typography>
                          <Typography
                            className="tabular-nums"
                            sx={{
                              fontFamily: DS.font.mono,
                              fontWeight: 500,
                              fontSize: '0.88rem',
                            }}
                          >
                            {gkvCount}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{ color: DS.color.inkMuted, display: 'block' }}
                          >
                            PKV / Priv.
                          </Typography>
                          <Typography
                            className="tabular-nums"
                            sx={{
                              fontFamily: DS.font.mono,
                              fontWeight: 500,
                              fontSize: '0.88rem',
                            }}
                          >
                            {pkvCount}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{ color: DS.color.inkMuted, display: 'block' }}
                          >
                            Claims
                          </Typography>
                          <Typography
                            className="tabular-nums"
                            sx={{
                              fontFamily: DS.font.mono,
                              fontWeight: 500,
                              fontSize: '0.88rem',
                            }}
                          >
                            {claims.length}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  </ClinicalSheet>
                </Stack>
              </Box>
            </Stack>
          )}

          {/* View 1: Telemedicine */}
          {activeTab === 1 && (
            <TelemedicinePanel
              defaultProvider={data?.videoProviderDefault ?? 'twilio'}
              appointments={appointments.map((apt) => ({
                id: apt.id,
                patientName: apt.patientName,
                practitionerName: apt.practitionerName,
                start: apt.start,
                sessionType: apt.sessionType,
              }))}
            />
          )}

          {/* View 2: Clinical Notes & Audio */}
          {activeTab === 2 && <AiVoicePanel />}

          {/* View 3: Medplum Bots */}
          {activeTab === 3 && (
            <BotsConsolePanel
              onBotExecuted={() => {
                void mutate();
              }}
            />
          )}
        </Box>
      </Box>

      <PatientKarteikarte
        patient={selectedPatient}
        practitioners={practitioners}
        appointments={appointments}
        encounters={encounters}
        claims={claims}
        defaultVideoProvider={data?.videoProviderDefault ?? 'twilio'}
        locale={activeLocale}
        completingAppointmentId={completingAppointmentId}
        onClose={() => setSelectedPatientId(null)}
        onBookAppointment={(patientId) => {
          setPreselectedAppointmentPatientId(patientId);
          setAppointmentDialogOpen(true);
        }}
        onCompleteAppointment={handleCompleteSession}
        onEncounterCreated={async (message) => {
          await mutate();
          setToast({ severity: 'success', message });
        }}
      />

      <PatientFormDialog
        open={patientDialogOpen}
        onClose={() => setPatientDialogOpen(false)}
        onCreated={async () => {
          await mutate();
        }}
      />

      <AppointmentFormDialog
        open={appointmentDialogOpen}
        onClose={() => {
          setAppointmentDialogOpen(false);
          setPreselectedAppointmentPatientId(undefined);
        }}
        onCreated={async () => {
          await mutate();
        }}
        initialPatientId={preselectedAppointmentPatientId}
        patients={patients.map((patient) => ({
          id: patient.id,
          label: `${patient.fullName} (${patient.insuranceType})`,
        }))}
        practitioners={practitioners.map((practitioner) => ({
          id: practitioner.id,
          label: `${practitioner.fullName} · ${practitioner.qualification}`,
        }))}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4500}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {toast ? (
          <Alert
            severity={toast.severity}
            onClose={() => setToast(null)}
            variant="filled"
            sx={{
              bgcolor: toast.severity === 'success' ? DS.color.primary : DS.color.danger,
              color: DS.color.railInk,
              borderRadius: DS.radius.control,
            }}
          >
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
