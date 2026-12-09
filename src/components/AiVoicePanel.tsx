'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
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
  SheetHeader,
  StatusDot,
} from '@/design-system/primitives';
import { DS } from '@/design-system/tokens';

type AiFocus = 'soap' | 'homework' | 'risk-screening';

interface AiSummarizeResponse {
  mode: 'mock' | 'live';
  region: string;
  model: string;
  correlationId: string;
  sanitizedInput: string;
  redactionCount: number;
  redactedCategories: string[];
  structuredOutput: {
    title: string;
    sections: Array<{ heading: string; content: string }>;
    clinicalDisclaimer: string;
  };
}

interface VoiceBriefingResponse {
  mode: 'mock' | 'live';
  voiceId: string;
  correlationId: string;
  dpaGuardPassed: boolean;
  mimeType: string;
  durationEstimateSec: number;
  note: string;
}

const DEFAULT_GERMAN_THERAPY_NOTE =
  'Frau Hannah Keller, geb. 18.04.1991, Versichertennummer A123456789 (Kontakt: hannah.keller@example.de, Tel. +49 170 4829103), berichtete in der heutigen Einzeltherapie über anhaltende Schlafstörungen seit zwei Wochen sowie Anspannung vor Teampräsentationen. Kognitive Umstrukturierung und Atemübungen wurden als hilfreich erlebt; keine akute Suizidalität.';

const CLEAN_VOICE_SAMPLE_DE =
  'Willkommen zur heutigen Atemübung. Atmen Sie vier Sekunden ruhig ein, halten Sie vier Sekunden inne und atmen Sie sechs Sekunden entspannt aus.';

const PHI_VOICE_TEST_SAMPLE =
  'Briefing für Frau Hannah Keller, geb. 18.04.1991, Versichertennummer A123456789.';

export function AiVoicePanel() {
  const { t, i18n } = useTranslation();
  const activeLocale: 'de' | 'en' = i18n.language.startsWith('en') ? 'en' : 'de';

  const [sessionNotes, setSessionNotes] = useState(DEFAULT_GERMAN_THERAPY_NOTE);
  const [focus, setFocus] = useState<AiFocus>('soap');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiSummarizeResponse | null>(null);

  const [voiceText, setVoiceText] = useState(CLEAN_VOICE_SAMPLE_DE);
  const [confirmNoPhi, setConfirmNoPhi] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<{ status: number; message: string } | null>(
    null,
  );
  const [voiceResult, setVoiceResult] = useState<VoiceBriefingResponse | null>(null);

  const handleSummarize = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionNotes,
          locale: activeLocale,
          focus,
        }),
      });

      const payload = (await response.json()) as AiSummarizeResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? t('ai.errorSummarize'));
      }
      setAiResult(payload);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t('ai.errorSummarize'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateVoice = async () => {
    setVoiceLoading(true);
    setVoiceError(null);
    setVoiceResult(null);
    try {
      const response = await fetch('/api/ai/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: voiceText,
          locale: activeLocale,
          confirmNoPhi,
        }),
      });

      const payload = (await response.json()) as VoiceBriefingResponse & { error?: string };
      if (!response.ok) {
        setVoiceError({
          status: response.status,
          message: payload.error ?? t('ai.errorVoice'),
        });
        return;
      }
      setVoiceResult(payload);
    } catch (err) {
      setVoiceError({
        status: 500,
        message: err instanceof Error ? err.message : t('ai.errorVoice'),
      });
    } finally {
      setVoiceLoading(false);
    }
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '1.28fr 1fr' },
        gap: 3,
        alignItems: 'start',
      }}
    >
      {/* Left Sheet: Pseudonymized Session Structuring */}
      <ClinicalSheet>
        <SheetHeader
          kicker="PHI PSEUDONYMIZER · EUROPE-WEST3"
          title={t('ai.geminiTitle')}
          action={<CodeStamp mono label="Gemini EU" />}
        />

        <Box sx={{ p: 2.5 }}>
          <Typography variant="body2" color="text.secondary" mb={2.25}>
            {t('ai.geminiSubtitle')}
          </Typography>

          <Stack spacing={2}>
            <TextField
              label={t('ai.notesLabel')}
              multiline
              minRows={4}
              fullWidth
              value={sessionNotes}
              onChange={(event) => setSessionNotes(event.target.value)}
              inputProps={{ 'data-testid': 'ai-notes-input' }}
            />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <FormControl size="small" sx={{ minWidth: 225 }}>
                <InputLabel id="ai-focus-select-label">{t('ai.focusLabel')}</InputLabel>
                <Select
                  labelId="ai-focus-select-label"
                  label={t('ai.focusLabel')}
                  value={focus}
                  onChange={(event) => setFocus(event.target.value as AiFocus)}
                >
                  <MenuItem value="soap">{t('ai.focuses.soap')}</MenuItem>
                  <MenuItem value="homework">{t('ai.focuses.homework')}</MenuItem>
                  <MenuItem value="risk-screening">
                    {t('ai.focuses.risk-screening')}
                  </MenuItem>
                </Select>
              </FormControl>

              <Button
                variant="contained"
                onClick={handleSummarize}
                disabled={aiLoading || sessionNotes.trim().length < 15}
                data-testid="ai-summarize-btn"
              >
                {aiLoading ? t('ai.summarizing') : t('ai.summarizeBtn')}
              </Button>
            </Stack>

            {aiError && <Alert severity="error">{aiError}</Alert>}

            {aiResult && (
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Divider />

                <Stack direction="row" spacing={1.25} flexWrap="wrap" alignItems="center" useFlexGap>
                  <CodeStamp
                    testId="ai-redaction-badge"
                    tone="success"
                    label={t('ai.redactionBadge', { count: aiResult.redactionCount })}
                  />
                  <Typography
                    variant="caption"
                    sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
                  >
                    {aiResult.region} · {aiResult.model} ({aiResult.mode})
                  </Typography>
                </Stack>

                <Box
                  sx={{
                    p: 2,
                    borderRadius: DS.radius.control,
                    bgcolor: DS.color.sheetSubtle,
                    border: `1px solid ${DS.color.hairline}`,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: DS.font.mono,
                      color: DS.color.inkMuted,
                      fontWeight: 500,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      display: 'block',
                      mb: 0.75,
                    }}
                  >
                    {t('ai.sanitizedPreviewTitle')}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      fontFamily: DS.font.mono,
                      fontSize: '0.78rem',
                      whiteSpace: 'pre-wrap',
                      color: DS.color.ink,
                    }}
                    data-testid="ai-sanitized-preview"
                  >
                    {aiResult.sanitizedInput}
                  </Typography>
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontFamily: DS.font.serif,
                      fontSize: '1.1rem',
                      fontWeight: 500,
                      mb: 1.25,
                    }}
                  >
                    {aiResult.structuredOutput.title}
                  </Typography>
                  <Box
                    sx={{
                      border: `1px solid ${DS.color.hairline}`,
                      borderRadius: DS.radius.control,
                      overflow: 'hidden',
                    }}
                  >
                    {aiResult.structuredOutput.sections.map((section, idx) => (
                      <Box
                        key={section.heading}
                        sx={{
                          px: 2.25,
                          py: 1.5,
                          bgcolor: DS.color.sheet,
                          borderBottom:
                            idx < aiResult.structuredOutput.sections.length - 1
                              ? `1px solid ${DS.color.hairlineSoft}`
                              : 'none',
                        }}
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{ color: DS.color.ink, mb: 0.35 }}
                        >
                          {section.heading}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {section.content}
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  <Alert severity="info" sx={{ mt: 1.75 }}>
                    {aiResult.structuredOutput.clinicalDisclaimer}
                  </Alert>

                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    mt={1}
                    sx={{ fontFamily: DS.font.mono }}
                  >
                    {t('ai.correlationId')}: {aiResult.correlationId}
                  </Typography>
                </Box>
              </Stack>
            )}
          </Stack>
        </Box>
      </ClinicalSheet>

      {/* Right Sheet: Audio Exercise (Zero-PHI Guard) */}
      <ClinicalSheet>
        <SheetHeader
          kicker="ELEVENLABS · HTTP 422 GUARD"
          title={t('ai.voiceTitle')}
          action={<CodeStamp tone="accent" mono label="Zero-PHI" />}
        />

        <Box sx={{ p: 2.5 }}>
          <Typography variant="body2" color="text.secondary" mb={2.25}>
            {t('ai.voiceSubtitle')}
          </Typography>

          <Stack spacing={2}>
            <TextField
              label={t('ai.voiceTextLabel')}
              multiline
              minRows={4}
              fullWidth
              value={voiceText}
              onChange={(event) => setVoiceText(event.target.value)}
              inputProps={{ 'data-testid': 'voice-text-input' }}
            />

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setVoiceText(PHI_VOICE_TEST_SAMPLE)}
                data-testid="voice-insert-phi-btn"
              >
                {t('ai.voicePhiSampleBtn')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setVoiceText(t('ai.voiceDefaultText'))}
              >
                {t('ai.voiceCleanSampleBtn')}
              </Button>
            </Stack>

            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={confirmNoPhi}
                  onChange={(event) => setConfirmNoPhi(event.target.checked)}
                  inputProps={{ 'aria-label': t('ai.confirmNoPhiLabel') }}
                  data-testid="voice-confirm-nophi"
                />
              }
              label={<Typography variant="body2">{t('ai.confirmNoPhiLabel')}</Typography>}
            />

            <Button
              variant="contained"
              onClick={handleGenerateVoice}
              disabled={voiceLoading || voiceText.trim().length < 5}
              data-testid="voice-generate-btn"
            >
              {voiceLoading ? t('ai.generatingVoice') : t('ai.generateVoiceBtn')}
            </Button>

            {voiceError && (
              <Alert
                severity={voiceError.status === 422 ? 'warning' : 'error'}
                data-testid="voice-error-alert"
              >
                <Typography variant="subtitle2" gutterBottom>
                  {voiceError.status === 422 ? t('ai.phiBlockedTitle') : t('ai.errorVoice')}
                </Typography>
                <Typography variant="body2">{voiceError.message}</Typography>
              </Alert>
            )}

            {voiceResult && (
              <Box
                data-testid="voice-result"
                sx={{
                  p: 2,
                  borderRadius: DS.radius.control,
                  bgcolor: DS.color.successSoft,
                  border: `1px solid ${DS.color.successBorder}`,
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="center" mb={1} flexWrap="wrap">
                  <StatusDot tone="success" label={t('ai.dpaGuardPassed')} />
                  <Typography
                    variant="caption"
                    sx={{ fontFamily: DS.font.mono, color: '#335B4A' }}
                  >
                    {voiceResult.mode.toUpperCase()} · {voiceResult.mimeType}
                  </Typography>
                </Stack>
                <Typography variant="body2" mb={1} color="text.primary">
                  {voiceResult.note}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#335B4A',
                    display: 'block',
                    fontFamily: DS.font.mono,
                  }}
                >
                  {t('ai.voiceIdLabel')}: {voiceResult.voiceId} · {t('ai.durationLabel')}:{' '}
                  {voiceResult.durationEstimateSec} {t('ai.secondsShort')}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#335B4A',
                    display: 'block',
                    fontFamily: DS.font.mono,
                    mt: 0.35,
                  }}
                >
                  {t('ai.correlationId')}: {voiceResult.correlationId}
                </Typography>
              </Box>
            )}
          </Stack>
        </Box>
      </ClinicalSheet>
    </Box>
  );
}
