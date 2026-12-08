'use client';

import React, { useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  LinearProgress,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Toolbar,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import type {
  AppointmentSummary,
  ClinicalOverviewResponse,
} from '@/modules/fhir/types';
import type { SupportedLocale } from '@/locales/i18n';
import { AiVoicePanel } from './AiVoicePanel';
import { AppointmentFormDialog } from './AppointmentFormDialog';
import { BotsConsolePanel } from './BotsConsolePanel';
import { PatientFormDialog } from './PatientFormDialog';
import { TelemedicinePanel } from './TelemedicinePanel';

function BrandPulseIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="#0F4C5C" />
      <path
        d="M5.5 14.5H9.5L12 9L15.5 19L18 14.5H22.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 5V19M5 12H19"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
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

  const patients = data?.patients ?? [];
  const practitioners = data?.practitioners ?? [];
  const appointments = data?.appointments ?? [];
  const encounters = data?.encounters ?? [];
  const claims = data?.claims ?? [];

  const kpiCards = [
    {
      key: 'patients',
      label: t('kpis.patients'),
      value: data ? String(data.kpis.patients) : '—',
      accent: '#0F4C5C',
    },
    {
      key: 'practitioners',
      label: t('kpis.practitioners'),
      value: data ? String(data.kpis.practitioners) : '—',
      accent: '#1D5E78',
    },
    {
      key: 'upcomingAppointments',
      label: t('kpis.upcomingAppointments'),
      value: data ? String(data.kpis.upcomingAppointments) : '—',
      accent: '#2A9D8F',
    },
    {
      key: 'completedEncounters',
      label: t('kpis.completedEncounters'),
      value: data ? String(data.kpis.completedEncounters) : '—',
      accent: '#1F7A63',
    },
    {
      key: 'openClaimsEur',
      label: t('kpis.openClaimsEur'),
      value: data ? formatEur(data.kpis.openClaimsEur, activeLocale) : '—',
      accent: '#B76E14',
    },
    {
      key: 'activeBots',
      label: t('kpis.activeBots'),
      value: data ? String(data.kpis.activeBots) : '10',
      accent: '#0F4C5C',
    },
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: 6 }}>
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{
          bgcolor: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid rgba(15, 76, 92, 0.12)',
          borderTop: 'none',
          borderLeft: 'none',
          borderRight: 'none',
        }}
      >
        <Container maxWidth="xl">
          <Toolbar
            disableGutters
            sx={{
              minHeight: 68,
              py: 1,
              gap: 2,
              flexWrap: 'wrap',
              justifyContent: 'space-between',
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <BrandPulseIcon />
              <Box>
                <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
                  {t('app.brand')}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('app.subtitle')}
                </Typography>
              </Box>
            </Stack>

            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Chip
                size="small"
                color={data?.mode === 'medplum' ? 'success' : 'primary'}
                variant="outlined"
                label={
                  data?.mode === 'medplum'
                    ? t('app.badgeFhirMedplum')
                    : t('app.badgeFhirMock')
                }
              />
              <Chip
                size="small"
                variant="outlined"
                label={`GCP ${data?.region ?? 'europe-west3'}`}
              />
              <Chip size="small" color="secondary" label={t('app.badgeDsgvo')} />

              <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

              <Stack
                direction="row"
                spacing={0.5}
                role="group"
                aria-label={t('app.languageLabel')}
                sx={{
                  p: 0.35,
                  borderRadius: 2.5,
                  bgcolor: '#EEF3F5',
                  border: '1px solid rgba(15, 76, 92, 0.12)',
                }}
              >
                <Button
                  size="small"
                  variant={activeLocale === 'de' ? 'contained' : 'text'}
                  color="primary"
                  onClick={() => handleLanguageChange('de')}
                  data-testid="lang-toggle-de"
                  sx={{ minWidth: 42, py: 0.25, px: 1.25, borderRadius: 2 }}
                >
                  DE
                </Button>
                <Button
                  size="small"
                  variant={activeLocale === 'en' ? 'contained' : 'text'}
                  color="primary"
                  onClick={() => handleLanguageChange('en')}
                  data-testid="lang-toggle-en"
                  sx={{ minWidth: 42, py: 0.25, px: 1.25, borderRadius: 2 }}
                >
                  EN
                </Button>
              </Stack>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      {isLoading && <LinearProgress color="secondary" sx={{ height: 3 }} />}

      <Container maxWidth="xl" sx={{ mt: 3 }}>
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

        {/* 6 KPI Summary Cards */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
              xl: 'repeat(6, 1fr)',
            },
            gap: 2,
            mb: 3,
          }}
        >
          {kpiCards.map((kpi) => (
            <Card key={kpi.key} data-testid={`kpi-${kpi.key}`}>
              <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
                <Box
                  sx={{
                    width: 28,
                    height: 4,
                    borderRadius: 99,
                    bgcolor: kpi.accent,
                    mb: 1.25,
                  }}
                />
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  {kpi.label}
                </Typography>
                <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
                  {kpi.value}
                </Typography>
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Primary Workspace Tabs */}
        <Paper sx={{ mb: 3, px: 1.5, borderRadius: 3 }}>
          <Tabs
            value={activeTab}
            onChange={(_event, nextTab: number) => setActiveTab(nextTab)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label={t('tabs.clinical')} data-testid="tab-clinical" />
            <Tab label={t('tabs.telemedicine')} data-testid="tab-telemedicine" />
            <Tab label={t('tabs.ai')} data-testid="tab-ai" />
            <Tab label={t('tabs.bots')} data-testid="tab-bots" />
          </Tabs>
        </Paper>

        {/* Tab 0: Clinical & FHIR R4 */}
        {activeTab === 0 && (
          <Stack spacing={3}>
            {/* Patients Table */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1.5}
                  mb={2}
                >
                  <Typography variant="h6">{t('clinical.patientsTitle')}</Typography>
                  <Button
                    variant="contained"
                    startIcon={<PlusIcon />}
                    onClick={() => setPatientDialogOpen(true)}
                    data-testid="open-new-patient-btn"
                  >
                    {t('clinical.newPatient')}
                  </Button>
                </Stack>

                <TableContainer>
                  <Table size="small" data-testid="patients-table">
                    <TableHead>
                      <TableRow>
                        <TableCell>{t('clinical.columns.name')}</TableCell>
                        <TableCell>{t('clinical.columns.birthDate')}</TableCell>
                        <TableCell>{t('clinical.columns.insurance')}</TableCell>
                        <TableCell>{t('clinical.columns.insuranceNumber')}</TableCell>
                        <TableCell>{t('clinical.columns.consent')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {patients.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 3 }}>
                            <Typography variant="body2" color="text.secondary">
                              {isLoading ? t('app.loading') : t('clinical.emptyPatients')}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        patients.map((patient) => (
                          <TableRow key={patient.id} hover>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>
                                {patient.fullName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {patient.email}
                              </Typography>
                            </TableCell>
                            <TableCell>{patient.birthDate}</TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                variant="outlined"
                                color={
                                  patient.insuranceType === 'GKV' ? 'primary' : 'secondary'
                                }
                                label={patient.insuranceType}
                              />
                            </TableCell>
                            <TableCell sx={{ fontFamily: 'monospace' }}>
                              {patient.insuranceNumber}
                            </TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                color={patient.consentSigned ? 'success' : 'warning'}
                                label={
                                  patient.consentSigned
                                    ? t('clinical.consentSigned')
                                    : t('clinical.consentPending')
                                }
                              />
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>

            {/* Appointments Table */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1.5}
                  mb={2}
                >
                  <Typography variant="h6">{t('clinical.appointmentsTitle')}</Typography>
                  <Button
                    variant="outlined"
                    startIcon={<PlusIcon />}
                    onClick={() => setAppointmentDialogOpen(true)}
                    disabled={patients.length === 0 || practitioners.length === 0}
                    data-testid="open-new-appointment-btn"
                  >
                    {t('clinical.newAppointment')}
                  </Button>
                </Stack>

                <TableContainer>
                  <Table size="small" data-testid="appointments-table">
                    <TableHead>
                      <TableRow>
                        <TableCell>{t('clinical.columns.patient')}</TableCell>
                        <TableCell>{t('clinical.columns.practitioner')}</TableCell>
                        <TableCell>{t('clinical.columns.dateTime')}</TableCell>
                        <TableCell>{t('clinical.columns.sessionType')}</TableCell>
                        <TableCell>{t('clinical.columns.duration')}</TableCell>
                        <TableCell>{t('clinical.columns.status')}</TableCell>
                        <TableCell align="right">{t('clinical.columns.action')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {appointments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                            <Typography variant="body2" color="text.secondary">
                              {isLoading
                                ? t('app.loading')
                                : t('clinical.emptyAppointments')}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        appointments.map((apt) => {
                          const canComplete =
                            apt.status === 'booked' ||
                            apt.status === 'arrived' ||
                            apt.status === 'pending';
                          const isBusy = completingAppointmentId === apt.id;
                          return (
                            <TableRow key={apt.id} hover>
                              <TableCell sx={{ fontWeight: 600 }}>
                                {apt.patientName}
                              </TableCell>
                              <TableCell>{apt.practitionerName}</TableCell>
                              <TableCell>
                                {formatDateTime(apt.start, activeLocale)}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={t(`clinical.sessionTypes.${apt.sessionType}`)}
                                />
                              </TableCell>
                              <TableCell>
                                {apt.durationMinutes} {t('clinical.minutesShort')}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  color={
                                    apt.status === 'fulfilled'
                                      ? 'success'
                                      : apt.status === 'cancelled'
                                        ? 'default'
                                        : 'info'
                                  }
                                  label={t(`clinical.statuses.${apt.status}`, {
                                    defaultValue: apt.status,
                                  })}
                                />
                              </TableCell>
                              <TableCell align="right">
                                {canComplete ? (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="secondary"
                                    disabled={completingAppointmentId !== null}
                                    onClick={() => void handleCompleteSession(apt)}
                                    data-testid={`complete-appointment-${apt.id}`}
                                  >
                                    {isBusy
                                      ? t('clinical.completingSession')
                                      : t('clinical.completeAndBill')}
                                  </Button>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">
                                    —
                                  </Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>

            {/* Encounters & Billing Claims */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h6" mb={2}>
                  {t('clinical.encountersTitle')}
                </Typography>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', lg: '1.25fr 1fr' },
                    gap: 3,
                  }}
                >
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
                            <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('clinical.emptyEncounters')}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          encounters.map((enc) => (
                            <TableRow key={enc.id} hover>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>
                                  {enc.patientName}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {enc.practitionerName}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={enc.gopCode}
                                  sx={{ fontFamily: 'monospace' }}
                                />
                              </TableCell>
                              <TableCell sx={{ maxWidth: 260 }}>
                                <Typography variant="body2" noWrap title={enc.summary}>
                                  {enc.summary}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  color={enc.status === 'finished' ? 'success' : 'info'}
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

                  <TableContainer>
                    <Table size="small" data-testid="claims-table">
                      <TableHead>
                        <TableRow>
                          <TableCell>{t('clinical.columns.patient')}</TableCell>
                          <TableCell>{t('clinical.columns.code')}</TableCell>
                          <TableCell>{t('clinical.columns.amount')}</TableCell>
                          <TableCell>{t('clinical.columns.status')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {claims.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('clinical.emptyClaims')}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          claims.map((claim) => (
                            <TableRow key={claim.id} hover>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>
                                  {claim.patientName}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {claim.insurerType}
                                </Typography>
                              </TableCell>
                              <TableCell sx={{ fontFamily: 'monospace' }}>
                                {claim.gopCode}
                              </TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>
                                {formatEur(claim.amountEur, activeLocale)}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  color={claim.status === 'active' ? 'warning' : 'default'}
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
                </Box>
              </CardContent>
            </Card>
          </Stack>
        )}

        {/* Tab 1: Telemedicine Video Adapter */}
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

        {/* Tab 2: Gemini EU + ElevenLabs DSGVO Guard */}
        {activeTab === 2 && <AiVoicePanel />}

        {/* Tab 3: 10 Medplum Bots Console */}
        {activeTab === 3 && (
          <BotsConsolePanel
            onBotExecuted={() => {
              void mutate();
            }}
          />
        )}
      </Container>

      <PatientFormDialog
        open={patientDialogOpen}
        onClose={() => setPatientDialogOpen(false)}
        onCreated={async () => {
          await mutate();
        }}
      />

      <AppointmentFormDialog
        open={appointmentDialogOpen}
        onClose={() => setAppointmentDialogOpen(false)}
        onCreated={async () => {
          await mutate();
        }}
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
          >
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
