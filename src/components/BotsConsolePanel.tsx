'use client';

import React, { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { ClinicalSheet, CodeStamp, StatusDot } from '@/design-system/primitives';
import { DS } from '@/design-system/tokens';

export type BotCategory = 'notifications' | 'billing' | 'automation';

export interface BotCatalogEntry {
  id: string;
  name: string;
  category: BotCategory;
  trigger: string;
  description: string;
  fhirOutputs: string[];
}

interface BotsCatalogResponse {
  bots: BotCatalogEntry[];
}

interface BotRunResponse {
  ok: boolean;
  botId: string;
  correlationId: string;
  idempotencyKey: string;
  deduplicated: boolean;
  summary: string;
  createdResources: string[];
  durationMs: number;
}

interface BotsConsolePanelProps {
  onBotExecuted?: () => void;
}

type CategoryFilter = 'all' | BotCategory;

export function BotsConsolePanel({ onBotExecuted }: BotsConsolePanelProps) {
  const { t } = useTranslation();
  const { data, error, isLoading } = useSWR<BotsCatalogResponse>('/api/bots');

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [runningBotId, setRunningBotId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<BotRunResponse | null>(null);
  const [lastKeyByBot, setLastKeyByBot] = useState<Record<string, string>>({});
  const runSequenceRef = useRef(0);

  const bots = data?.bots ?? [];
  const filteredBots =
    categoryFilter === 'all'
      ? bots
      : bots.filter((bot) => bot.category === categoryFilter);

  const executeBot = async (botId: string, reuseIdempotencyKey: boolean) => {
    setRunningBotId(botId);
    setRunError(null);
    let keyToUse: string;
    if (reuseIdempotencyKey) {
      keyToUse = lastKeyByBot[botId] ?? `idem-replay-${botId}`;
    } else {
      runSequenceRef.current += 1;
      keyToUse = `ui-${botId}-run-${runSequenceRef.current}`;
    }

    try {
      const response = await fetch('/api/bots/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botId,
          idempotencyKey: keyToUse,
        }),
      });

      const payload = (await response.json()) as BotRunResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? t('bots.errorRun'));
      }

      setLastKeyByBot((prev) => ({ ...prev, [botId]: payload.idempotencyKey }));
      setLastResult(payload);
      onBotExecuted?.();
    } catch (err) {
      setRunError(err instanceof Error ? err.message : t('bots.errorRun'));
    } finally {
      setRunningBotId(null);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1.5}
      >
        <ToggleButtonGroup
          size="small"
          exclusive
          value={categoryFilter}
          onChange={(_event, next: CategoryFilter | null) => {
            if (next) {
              setCategoryFilter(next);
            }
          }}
        >
          <ToggleButton value="all">{t('bots.filterAll')}</ToggleButton>
          <ToggleButton value="notifications">
            {t('bots.categories.notifications')}
          </ToggleButton>
          <ToggleButton value="billing">{t('bots.categories.billing')}</ToggleButton>
          <ToggleButton value="automation">
            {t('bots.categories.automation')}
          </ToggleButton>
        </ToggleButtonGroup>

        <Typography
          variant="caption"
          className="tabular-nums"
          sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
        >
          {filteredBots.length} / {bots.length}
        </Typography>
      </Stack>

      {runError && <Alert severity="error">{runError}</Alert>}

      {lastResult && (
        <Box
          data-testid="bot-execution-result"
          sx={{
            p: 2.25,
            borderRadius: DS.radius.sheet,
            border: '1px solid',
            borderLeft: `3px solid ${
              lastResult.deduplicated ? DS.color.warning : DS.color.success
            }`,
            borderColor: lastResult.deduplicated
              ? DS.color.warningBorder
              : DS.color.successBorder,
            bgcolor: lastResult.deduplicated ? DS.color.warningSoft : DS.color.successSoft,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1}
            mb={1}
          >
            <Stack direction="row" spacing={1.25} alignItems="baseline" flexWrap="wrap">
              <Typography
                sx={{ fontFamily: DS.font.serif, fontSize: '1.05rem', fontWeight: 500 }}
              >
                {t('bots.lastExecutionTitle')}
              </Typography>
              <CodeStamp mono label={lastResult.botId} />
            </Stack>

            <Stack direction="row" spacing={1.5} alignItems="center">
              <StatusDot
                testId="bot-deduplicated-chip"
                tone={lastResult.deduplicated ? 'warning' : 'success'}
                label={
                  lastResult.deduplicated
                    ? t('bots.deduplicatedTrue')
                    : t('bots.deduplicatedFalse')
                }
              />
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{ fontFamily: DS.font.mono, color: DS.color.inkMuted }}
              >
                {lastResult.durationMs} ms
              </Typography>
            </Stack>
          </Stack>

          <Typography variant="body2" mb={1.25} color="text.primary">
            {lastResult.summary}
          </Typography>

          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              variant="caption"
              sx={{ fontFamily: DS.font.mono, color: DS.color.inkSecondary }}
            >
              {t('bots.correlationId')}: {lastResult.correlationId}
            </Typography>
            <Typography
              variant="caption"
              sx={{ fontFamily: DS.font.mono, color: DS.color.inkSecondary }}
            >
              {t('bots.idempotencyKeyLabel')}: {lastResult.idempotencyKey}
            </Typography>
          </Stack>

          {lastResult.createdResources.length > 0 && (
            <Stack direction="row" spacing={0.75} mt={1.25} flexWrap="wrap" useFlexGap>
              {lastResult.createdResources.map((resource) => (
                <CodeStamp key={resource} mono label={resource} />
              ))}
            </Stack>
          )}
        </Box>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={22} sx={{ color: DS.color.primary }} />
        </Box>
      ) : error ? (
        <Alert severity="error">{error.message}</Alert>
      ) : (
        <ClinicalSheet>
          {filteredBots.map((bot, idx) => {
            const isRunning = runningBotId === bot.id;
            return (
              <Box
                key={bot.id}
                sx={{
                  px: 2.5,
                  py: 2.1,
                  borderBottom:
                    idx < filteredBots.length - 1
                      ? `1px solid ${DS.color.hairlineSoft}`
                      : 'none',
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr auto' },
                  gap: 2,
                  alignItems: 'center',
                  transition: 'background-color 120ms ease',
                  '&:hover': {
                    bgcolor: DS.color.sheetHover,
                  },
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="baseline" flexWrap="wrap" mb={0.35}>
                    <Typography
                      sx={{
                        fontFamily: DS.font.serif,
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: DS.color.ink,
                      }}
                    >
                      {bot.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        fontFamily: DS.font.mono,
                        color: DS.color.inkMuted,
                        fontSize: '0.7rem',
                      }}
                    >
                      {bot.id}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {bot.description}
                  </Typography>
                </Box>

                <Box>
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: DS.font.mono,
                      color: DS.color.ink,
                      display: 'block',
                      mb: 0.65,
                    }}
                  >
                    {bot.trigger}
                  </Typography>
                  <Stack direction="row" spacing={0.65} flexWrap="wrap" useFlexGap>
                    <CodeStamp label={t(`bots.categories.${bot.category}`)} />
                    {bot.fhirOutputs.map((output) => (
                      <CodeStamp key={output} mono label={output} />
                    ))}
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} justifyContent={{ xs: 'flex-start', lg: 'flex-end' }}>
                  <Button
                    size="small"
                    variant="contained"
                    disabled={runningBotId !== null}
                    onClick={() => executeBot(bot.id, false)}
                    data-testid={`run-bot-${bot.id}`}
                  >
                    {isRunning ? t('bots.runningBot') : t('bots.runBotBtn')}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={runningBotId !== null}
                    onClick={() => executeBot(bot.id, true)}
                    data-testid={`idempotency-bot-${bot.id}`}
                  >
                    {t('bots.idempotencyTestBtn')}
                  </Button>
                </Stack>
              </Box>
            );
          })}
        </ClinicalSheet>
      )}
    </Stack>
  );
}
