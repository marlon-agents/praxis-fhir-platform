'use client';

import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DS } from '@/design-system/tokens';
import {
  createAppointmentSchema,
  type CreateAppointmentFormValues,
  type CreateAppointmentInput,
} from '@/lib/schemas';

export interface SelectablePerson {
  id: string;
  label: string;
}

interface AppointmentFormDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void | Promise<void>;
  patients: SelectablePerson[];
  practitioners: SelectablePerson[];
  initialPatientId?: string;
}

function getDefaultStartIso(): string {
  const nextDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const year = nextDay.getFullYear();
  const month = String(nextDay.getMonth() + 1).padStart(2, '0');
  const day = String(nextDay.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T10:00`;
}

export function AppointmentFormDialog({
  open,
  onClose,
  onCreated,
  patients,
  practitioners,
  initialPatientId,
}: AppointmentFormDialogProps) {
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateAppointmentFormValues, unknown, CreateAppointmentInput>({
    resolver: zodResolver(createAppointmentSchema),
    defaultValues: {
      patientId: '',
      practitionerId: '',
      start: '',
      durationMinutes: 50,
      sessionType: 'einzeltherapie',
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      const preselected =
        initialPatientId && patients.some((p) => p.id === initialPatientId)
          ? initialPatientId
          : (patients[0]?.id ?? '');
      reset({
        patientId: preselected,
        practitionerId: practitioners[0]?.id ?? '',
        start: getDefaultStartIso(),
        durationMinutes: 50,
        sessionType: 'einzeltherapie',
        notes: '',
      });
    }
  }, [initialPatientId, open, patients, practitioners, reset]);

  const handleClose = () => {
    if (!isSubmitting) {
      setSubmitError(null);
      onClose();
    }
  };

  const onSubmit = async (values: CreateAppointmentInput) => {
    setSubmitError(null);
    try {
      const response = await fetch('/api/fhir/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          notes: values.notes?.trim() ? values.notes.trim() : undefined,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errPayload?.error ?? t('appointmentForm.errorSubmit'));
      }

      await onCreated();
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : t('appointmentForm.errorSubmit'),
      );
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle sx={{ px: 3, py: 2 }}>
          <Typography
            variant="caption"
            component="span"
            sx={{
              display: 'block',
              fontFamily: DS.font.mono,
              fontSize: '0.66rem',
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: DS.color.accent,
              mb: 0.35,
            }}
          >
            FHIR R4 · APPOINTMENT
          </Typography>
          <Typography
            component="span"
            display="block"
            sx={{
              fontFamily: DS.font.serif,
              fontSize: '1.3rem',
              fontWeight: 500,
              color: DS.color.ink,
              lineHeight: 1.2,
            }}
          >
            {t('appointmentForm.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
            {t('appointmentForm.subtitle')}
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ px: 3, pt: 2.5, pb: 2.5 }}>
          <Stack spacing={2.25} sx={{ mt: 0.5 }}>
            {submitError && <Alert severity="error">{submitError}</Alert>}

            <Controller
              name="patientId"
              control={control}
              render={({ field }) => (
                <FormControl size="small" fullWidth error={Boolean(errors.patientId)}>
                  <InputLabel id="appointment-patient-label">
                    {t('appointmentForm.patient')}
                  </InputLabel>
                  <Select
                    labelId="appointment-patient-label"
                    label={t('appointmentForm.patient')}
                    {...field}
                  >
                    {patients.map((patient) => (
                      <MenuItem key={patient.id} value={patient.id}>
                        {patient.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.patientId && (
                    <FormHelperText>{errors.patientId.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            <Controller
              name="practitionerId"
              control={control}
              render={({ field }) => (
                <FormControl
                  size="small"
                  fullWidth
                  error={Boolean(errors.practitionerId)}
                >
                  <InputLabel id="appointment-practitioner-label">
                    {t('appointmentForm.practitioner')}
                  </InputLabel>
                  <Select
                    labelId="appointment-practitioner-label"
                    label={t('appointmentForm.practitioner')}
                    {...field}
                  >
                    {practitioners.map((practitioner) => (
                      <MenuItem key={practitioner.id} value={practitioner.id}>
                        {practitioner.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.practitionerId && (
                    <FormHelperText>{errors.practitionerId.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1.35fr 0.65fr' },
                gap: 2,
              }}
            >
              <TextField
                label={t('appointmentForm.start')}
                type="datetime-local"
                size="small"
                fullWidth
                required
                slotProps={{ inputLabel: { shrink: true } }}
                error={Boolean(errors.start)}
                helperText={errors.start?.message}
                {...register('start')}
              />

              <TextField
                label={t('appointmentForm.durationMinutes')}
                type="number"
                size="small"
                fullWidth
                required
                slotProps={{ htmlInput: { min: 25, max: 100, step: 5 } }}
                error={Boolean(errors.durationMinutes)}
                helperText={errors.durationMinutes?.message}
                {...register('durationMinutes')}
              />
            </Box>

            <Controller
              name="sessionType"
              control={control}
              render={({ field }) => (
                <FormControl size="small" fullWidth error={Boolean(errors.sessionType)}>
                  <InputLabel id="appointment-session-type-label">
                    {t('appointmentForm.sessionType')}
                  </InputLabel>
                  <Select
                    labelId="appointment-session-type-label"
                    label={t('appointmentForm.sessionType')}
                    {...field}
                  >
                    <MenuItem value="erstgespraech">
                      {t('clinical.sessionTypes.erstgespraech')}
                    </MenuItem>
                    <MenuItem value="einzeltherapie">
                      {t('clinical.sessionTypes.einzeltherapie')}
                    </MenuItem>
                    <MenuItem value="akutbehandlung">
                      {t('clinical.sessionTypes.akutbehandlung')}
                    </MenuItem>
                    <MenuItem value="gruppentherapie">
                      {t('clinical.sessionTypes.gruppentherapie')}
                    </MenuItem>
                  </Select>
                  {errors.sessionType && (
                    <FormHelperText>{errors.sessionType.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            <TextField
              label={t('appointmentForm.notes')}
              size="small"
              fullWidth
              multiline
              minRows={2}
              error={Boolean(errors.notes)}
              helperText={errors.notes?.message}
              {...register('notes')}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button onClick={handleClose} disabled={isSubmitting}>
            {t('appointmentForm.cancel')}
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isSubmitting}
            data-testid="appointment-submit-btn"
          >
            {isSubmitting ? t('appointmentForm.submitting') : t('appointmentForm.submit')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
