'use client';

import React from 'react';
import { Box, Stack, Typography } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import { DS } from './tokens';

export function ClinicalSheet({
  children,
  sx,
  ...rest
}: React.ComponentProps<typeof Box>) {
  return (
    <Box
      {...rest}
      sx={{
        bgcolor: DS.color.sheet,
        border: `1px solid ${DS.color.hairline}`,
        borderRadius: DS.radius.sheet,
        overflow: 'hidden',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

export function SheetHeader({
  title,
  kicker,
  meta,
  action,
}: {
  title: string;
  kicker?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ xs: 'flex-start', sm: 'center' }}
      spacing={1.25}
      sx={{
        px: 2.5,
        py: 1.65,
        bgcolor: DS.color.sheetSubtle,
        borderBottom: `1px solid ${DS.color.hairline}`,
      }}
    >
      <Box>
        {kicker && (
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              fontSize: '0.66rem',
              fontWeight: 600,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: DS.color.inkMuted,
              mb: 0.2,
            }}
          >
            {kicker}
          </Typography>
        )}
        <Stack direction="row" spacing={1} alignItems="baseline">
          <Typography
            sx={{
              fontFamily: DS.font.serif,
              fontSize: '1.14rem',
              fontWeight: 500,
              letterSpacing: '-0.01em',
              color: DS.color.ink,
              lineHeight: 1.2,
            }}
          >
            {title}
          </Typography>
          {meta && (
            <Box
              component="span"
              className="tabular-nums"
              sx={{
                fontFamily: DS.font.mono,
                fontSize: '0.72rem',
                color: DS.color.inkMuted,
              }}
            >
              {meta}
            </Box>
          )}
        </Stack>
      </Box>
      {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
    </Stack>
  );
}

export function EditorialPageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      alignItems={{ xs: 'flex-start', md: 'flex-end' }}
      spacing={2}
      sx={{
        pb: 2.25,
        mb: 3,
        borderBottom: `1px solid ${DS.color.hairline}`,
      }}
    >
      <Box>
        {eyebrow && (
          <Typography
            sx={{
              fontFamily: DS.font.mono,
              fontSize: '0.7rem',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: DS.color.accent,
              fontWeight: 500,
              mb: 0.5,
            }}
          >
            {eyebrow}
          </Typography>
        )}
        <Typography
          component="h1"
          sx={{
            fontFamily: DS.font.serif,
            fontSize: { xs: '1.65rem', sm: '1.95rem' },
            fontWeight: 500,
            letterSpacing: '-0.02em',
            color: DS.color.ink,
            lineHeight: 1.12,
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            variant="body2"
            sx={{
              color: DS.color.inkSecondary,
              mt: 0.65,
              maxWidth: 640,
              lineHeight: 1.45,
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1} flexShrink={0}>
          {actions}
        </Stack>
      )}
    </Stack>
  );
}

export function StatusDot({
  tone,
  label,
  testId,
}: {
  tone: 'success' | 'warning' | 'info' | 'danger' | 'neutral';
  label: string;
  testId?: string;
}) {
  const map = {
    success: { dot: DS.color.success, text: '#1E4C39' },
    warning: { dot: DS.color.warning, text: '#73490E' },
    info: { dot: DS.color.info, text: '#224050' },
    danger: { dot: DS.color.danger, text: '#7E2722' },
    neutral: { dot: DS.color.inkMuted, text: DS.color.inkSecondary },
  }[tone];

  return (
    <Box
      component="span"
      data-testid={testId}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.7,
        fontSize: '0.79rem',
        fontWeight: 500,
        color: map.text,
        whiteSpace: 'nowrap',
      }}
    >
      <Box
        component="span"
        sx={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          bgcolor: map.dot,
          flexShrink: 0,
        }}
      />
      {label}
    </Box>
  );
}

export function CodeStamp({
  label,
  tone = 'neutral',
  mono = false,
  testId,
  sx,
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'success' | 'dark';
  mono?: boolean;
  testId?: string;
  sx?: SxProps<Theme>;
}) {
  const styles = {
    neutral: {
      bgcolor: DS.color.sheetSubtle,
      color: DS.color.inkSecondary,
      border: `1px solid ${DS.color.hairline}`,
    },
    accent: {
      bgcolor: DS.color.accentSoft,
      color: DS.color.accent,
      border: `1px solid ${DS.color.accentBorder}`,
    },
    success: {
      bgcolor: DS.color.successSoft,
      color: DS.color.success,
      border: `1px solid ${DS.color.successBorder}`,
    },
    dark: {
      bgcolor: DS.color.primary,
      color: DS.color.railInk,
      border: `1px solid ${DS.color.primary}`,
    },
  }[tone];

  return (
    <Box
      component="span"
      data-testid={testId}
      sx={{
        display: 'inline-block',
        px: 0.85,
        py: 0.18,
        borderRadius: DS.radius.tag,
        fontSize: '0.71rem',
        fontWeight: 500,
        lineHeight: 1.45,
        fontFamily: mono ? DS.font.mono : DS.font.sans,
        whiteSpace: 'nowrap',
        ...styles,
        ...sx,
      }}
    >
      {label}
    </Box>
  );
}

export function MonogramBadge({
  initials,
  size = 30,
  dark = false,
}: {
  initials: string;
  size?: number;
  dark?: boolean;
}) {
  return (
    <Box
      component="span"
      sx={{
        width: size,
        height: size,
        borderRadius: DS.radius.control,
        bgcolor: dark ? DS.color.railSurface : '#EAE4D7',
        border: dark ? `1px solid ${DS.color.railBorder}` : `1px solid ${DS.color.hairline}`,
        color: dark ? DS.color.railInk : '#33302B',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: DS.font.mono,
        fontSize: size >= 36 ? '0.76rem' : '0.68rem',
        fontWeight: 500,
        letterSpacing: '0.03em',
        flexShrink: 0,
      }}
    >
      {initials}
    </Box>
  );
}

export function SectionKicker({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="caption"
      sx={{
        display: 'block',
        fontSize: '0.66rem',
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: DS.color.inkMuted,
        mb: 1,
      }}
    >
      {children}
    </Typography>
  );
}
