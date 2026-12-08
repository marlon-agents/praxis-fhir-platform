'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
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

function SparklesIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3L14.3 9.2L20.5 11.5L14.3 13.8L12 20L9.7 13.8L3.5 11.5L9.7 9.2L12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WaveformIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 10V14M8 7V17M12 4V20M16 8V16M20 10V14"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
        gridTemplateColumns: { xs: '1fr', lg: '1.25fr 1fr' },
        gap: 3,
        alignItems: 'start',
      }}
    >
      {/* Left Card: Gemini EU Clinical Reflection Assistant */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
            <Box sx={{ color: 'primary.main', display: 'flex' }}>
              <SparklesIcon />
            </Box>
            <Typography variant="h6">{t('ai.geminiTitle')}</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" mb={2.5}>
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
              spacing={2}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <FormControl size="small" sx={{ minWidth: 230 }}>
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

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip
                    color="success"
                    size="small"
                    label={t('ai.redactionBadge', { count: aiResult.redactionCount })}
                    data-testid="ai-redaction-badge"
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${t('ai.regionLabel')}: ${aiResult.region}`}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${t('ai.modelLabel')}: ${aiResult.model} (${aiResult.mode})`}
                  />
                  {aiResult.redactedCategories.map((category) => (
                    <Chip
                      key={category}
                      size="small"
                      color="info"
                      variant="outlined"
                      label={category}
                    />
                  ))}
                </Stack>

                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: '#F1F5F7',
                    border: '1px solid rgba(15, 76, 92, 0.14)',
                  }}
                >
                  <Typography variant="caption" fontWeight={700} color="primary.main">
                    {t('ai.sanitizedPreviewTitle')}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ fontFamily: 'monospace', mt: 0.75, whiteSpace: 'pre-wrap' }}
                    data-testid="ai-sanitized-preview"
                  >
                    {aiResult.sanitizedInput}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="subtitle1" gutterBottom>
                    {aiResult.structuredOutput.title}
                  </Typography>
                  <Stack spacing={1.5}>
                    {aiResult.structuredOutput.sections.map((section) => (
                      <Box
                        key={section.heading}
                        sx={{
                          p: 1.75,
                          borderRadius: 2,
                          bgcolor: '#FFFFFF',
                          border: '1px solid rgba(15, 76, 92, 0.1)',
                        }}
                      >
                        <Typography variant="subtitle2" color="primary.main" gutterBottom>
                          {section.heading}
                        </Typography>
                        <Typography variant="body2" color="text.primary">
                          {section.content}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>

                  <Alert severity="info" sx={{ mt: 2 }}>
                    {aiResult.structuredOutput.clinicalDisclaimer}
                  </Alert>

                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    mt={1}
                    sx={{ fontFamily: 'monospace' }}
                  >
                    {t('ai.correlationId')}: {aiResult.correlationId}
                  </Typography>
                </Box>
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      {/* Right Card: ElevenLabs Voice Briefing with DSGVO/PHI Guard */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
            <Box sx={{ color: 'secondary.main', display: 'flex' }}>
              <WaveformIcon />
            </Box>
            <Typography variant="h6">{t('ai.voiceTitle')}</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" mb={2.5}>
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
                color="warning"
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
              color="secondary"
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
                  borderRadius: 2.5,
                  bgcolor: '#E6F4F0',
                  border: '1px solid rgba(31, 122, 99, 0.25)',
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={1} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    color="success"
                    label={t('ai.dpaGuardPassed')}
                  />
                  <Chip size="small" variant="outlined" label={voiceResult.mode.toUpperCase()} />
                  <Chip size="small" variant="outlined" label={voiceResult.mimeType} />
                </Stack>
                <Typography variant="body2" mb={1}>
                  {voiceResult.note}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('ai.voiceIdLabel')}: {voiceResult.voiceId} · {t('ai.durationLabel')}:{' '}
                  {voiceResult.durationEstimateSec} {t('ai.secondsShort')}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ fontFamily: 'monospace', mt: 0.5 }}
                >
                  {t('ai.correlationId')}: {voiceResult.correlationId}
                </Typography>
              </Box>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
