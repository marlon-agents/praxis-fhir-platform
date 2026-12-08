'use client';

import React, { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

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

const CATEGORY_COLORS: Record<BotCategory, 'info' | 'warning' | 'secondary'> = {
  notifications: 'info',
  billing: 'warning',
  automation: 'secondary',
};

function BotCircuitIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="4"
        y="6"
        width="16"
        height="13"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M12 2.5V6M9 12H9.01M15 12H15.01M9.5 15.5H14.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
    <Stack spacing={3}>
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                <Box sx={{ color: 'primary.main', display: 'flex' }}>
                  <BotCircuitIcon />
                </Box>
                <Typography variant="h6">{t('bots.title')}</Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('bots.subtitle')}
              </Typography>
            </Box>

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
          </Stack>
        </CardContent>
      </Card>

      {runError && <Alert severity="error">{runError}</Alert>}

      {lastResult && (
        <Card
          data-testid="bot-execution-result"
          sx={{
            borderColor: lastResult.deduplicated
              ? 'rgba(183, 110, 20, 0.4)'
              : 'rgba(31, 122, 99, 0.35)',
            bgcolor: lastResult.deduplicated ? '#FDF8EE' : '#F2FAF7',
          }}
        >
          <CardContent sx={{ p: 2.5 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={1}
              mb={1.25}
            >
              <Typography variant="subtitle1" fontWeight={700}>
                {t('bots.lastExecutionTitle')}: {lastResult.botId}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  color={lastResult.deduplicated ? 'warning' : 'success'}
                  label={
                    lastResult.deduplicated
                      ? t('bots.deduplicatedTrue')
                      : t('bots.deduplicatedFalse')
                  }
                  data-testid="bot-deduplicated-chip"
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${t('bots.durationMs')}: ${lastResult.durationMs} ms`}
                />
              </Stack>
            </Stack>

            <Typography variant="body2" mb={1.5}>
              {lastResult.summary}
            </Typography>

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              alignItems={{ xs: 'flex-start', md: 'center' }}
              flexWrap="wrap"
              useFlexGap
            >
              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                {t('bots.correlationId')}: {lastResult.correlationId}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                {t('bots.idempotencyKeyLabel')}: {lastResult.idempotencyKey}
              </Typography>
            </Stack>

            {lastResult.createdResources.length > 0 && (
              <Box mt={1.5}>
                <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                  {t('bots.createdResources')}
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {lastResult.createdResources.map((resource) => (
                    <Chip
                      key={resource}
                      size="small"
                      variant="outlined"
                      label={resource}
                      sx={{ fontFamily: 'monospace' }}
                    />
                  ))}
                </Stack>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert severity="error">{error.message}</Alert>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            gap: 2.25,
          }}
        >
          {filteredBots.map((bot) => {
            const isRunning = runningBotId === bot.id;
            return (
              <Card key={bot.id}>
                <CardContent sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    spacing={1}
                    mb={1}
                  >
                    <Box>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {bot.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontFamily: 'monospace' }}
                      >
                        {bot.id}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      color={CATEGORY_COLORS[bot.category]}
                      label={t(`bots.categories.${bot.category}`)}
                    />
                  </Stack>

                  <Typography variant="body2" color="text.secondary" mb={1.75} sx={{ flexGrow: 1 }}>
                    {bot.description}
                  </Typography>

                  <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: '#F6F8F9', mb: 1.75 }}>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {t('bots.triggerLabel')}
                    </Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      sx={{ fontFamily: 'monospace', color: 'primary.main' }}
                    >
                      {bot.trigger}
                    </Typography>
                    <Stack direction="row" spacing={0.75} mt={1} flexWrap="wrap" useFlexGap>
                      {bot.fhirOutputs.map((output) => (
                        <Chip
                          key={output}
                          size="small"
                          variant="outlined"
                          label={output}
                          sx={{ height: 22, fontSize: '0.72rem' }}
                        />
                      ))}
                    </Stack>
                  </Box>

                  <Divider sx={{ mb: 1.75 }} />

                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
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
                </CardContent>
              </Card>
            );
          })}
        </Box>
      )}
    </Stack>
  );
}
