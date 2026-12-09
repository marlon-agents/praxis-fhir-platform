'use client';

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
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
import { createPatientSchema, type CreatePatientInput } from '@/lib/schemas';

interface PatientFormDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void | Promise<void>;
}

const DEFAULT_VALUES: CreatePatientInput = {
  givenName: '',
  familyName: '',
  birthDate: '',
  gender: 'female',
  email: '',
  insuranceType: 'GKV',
  insuranceNumber: '',
  consentSigned: false,
};

export function PatientFormDialog({ open, onClose, onCreated }: PatientFormDialogProps) {
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePatientInput>({
    resolver: zodResolver(createPatientSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const handleClose = () => {
    if (!isSubmitting) {
      setSubmitError(null);
      reset(DEFAULT_VALUES);
      onClose();
    }
  };

  const onSubmit = async (values: CreatePatientInput) => {
    setSubmitError(null);
    try {
      const response = await fetch('/api/fhir/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errPayload?.error ?? t('patientForm.errorSubmit'));
      }

      await onCreated();
      reset(DEFAULT_VALUES);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('patientForm.errorSubmit'));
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
            FHIR R4 · PATIENT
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
            {t('patientForm.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
            {t('patientForm.subtitle')}
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ px: 3, pt: 2.5, pb: 2.5 }}>
          <Stack spacing={2.25} sx={{ mt: 0.5 }}>
            {submitError && <Alert severity="error">{submitError}</Alert>}

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
              }}
            >
              <TextField
                label={t('patientForm.givenName')}
                size="small"
                fullWidth
                required
                error={Boolean(errors.givenName)}
                helperText={errors.givenName?.message}
                {...register('givenName')}
              />

              <TextField
                label={t('patientForm.familyName')}
                size="small"
                fullWidth
                required
                error={Boolean(errors.familyName)}
                helperText={errors.familyName?.message}
                {...register('familyName')}
              />
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
              }}
            >
              <TextField
                label={t('patientForm.birthDate')}
                type="date"
                size="small"
                fullWidth
                required
                slotProps={{ inputLabel: { shrink: true } }}
                error={Boolean(errors.birthDate)}
                helperText={errors.birthDate?.message}
                {...register('birthDate')}
              />

              <Controller
                name="gender"
                control={control}
                render={({ field }) => (
                  <FormControl size="small" fullWidth error={Boolean(errors.gender)}>
                    <InputLabel id="patient-gender-label">
                      {t('patientForm.gender')}
                    </InputLabel>
                    <Select
                      labelId="patient-gender-label"
                      label={t('patientForm.gender')}
                      {...field}
                    >
                      <MenuItem value="female">{t('patientForm.genders.female')}</MenuItem>
                      <MenuItem value="male">{t('patientForm.genders.male')}</MenuItem>
                      <MenuItem value="other">{t('patientForm.genders.other')}</MenuItem>
                      <MenuItem value="unknown">
                        {t('patientForm.genders.unknown')}
                      </MenuItem>
                    </Select>
                    {errors.gender && (
                      <FormHelperText>{errors.gender.message}</FormHelperText>
                    )}
                  </FormControl>
                )}
              />
            </Box>

            <TextField
              label={t('patientForm.email')}
              type="email"
              size="small"
              fullWidth
              required
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
              {...register('email')}
            />

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
              }}
            >
              <Controller
                name="insuranceType"
                control={control}
                render={({ field }) => (
                  <FormControl
                    size="small"
                    fullWidth
                    error={Boolean(errors.insuranceType)}
                  >
                    <InputLabel id="patient-insurance-type-label">
                      {t('patientForm.insuranceType')}
                    </InputLabel>
                    <Select
                      labelId="patient-insurance-type-label"
                      label={t('patientForm.insuranceType')}
                      {...field}
                    >
                      <MenuItem value="GKV">
                        {t('patientForm.insuranceTypes.GKV')}
                      </MenuItem>
                      <MenuItem value="PKV">
                        {t('patientForm.insuranceTypes.PKV')}
                      </MenuItem>
                      <MenuItem value="Selbstzahler">
                        {t('patientForm.insuranceTypes.Selbstzahler')}
                      </MenuItem>
                    </Select>
                    {errors.insuranceType && (
                      <FormHelperText>{errors.insuranceType.message}</FormHelperText>
                    )}
                  </FormControl>
                )}
              />

              <TextField
                label={t('patientForm.insuranceNumber')}
                size="small"
                fullWidth
                required
                placeholder="A123456789"
                error={Boolean(errors.insuranceNumber)}
                helperText={errors.insuranceNumber?.message}
                {...register('insuranceNumber')}
              />
            </Box>

            <Controller
              name="consentSigned"
              control={control}
              render={({ field }) => (
                <FormControl error={Boolean(errors.consentSigned)}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        name="consentSigned"
                        checked={Boolean(field.value)}
                        onChange={(event) => field.onChange(event.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="body2">
                        {t('patientForm.consentLabel')}
                      </Typography>
                    }
                  />
                  {errors.consentSigned && (
                    <FormHelperText>{errors.consentSigned.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button onClick={handleClose} disabled={isSubmitting}>
            {t('patientForm.cancel')}
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isSubmitting}
            data-testid="patient-submit-btn"
          >
            {isSubmitting ? t('patientForm.submitting') : t('patientForm.submit')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
