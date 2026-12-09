'use client';

import React from 'react';
import { Box, Typography } from '@mui/material';
import { DS } from './tokens';

interface BrandMarkProps {
  size?: number;
  variant?: 'onDark' | 'onLight';
}

/**
 * Bespoke geometric Psi (Ψ) vector emblem for Sitzung.
 * Combines the classical European psychotherapy Psi silhouette with an open
 * dialogue vessel and a single Klinker terracotta focal point.
 */
export function BrandVectorMark({ size = 32, variant = 'onDark' }: BrandMarkProps) {
  const strokeColor = variant === 'onDark' ? DS.color.railInk : DS.color.primary;
  const accentColor = variant === 'onDark' ? DS.color.accentBright : DS.color.accent;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Sitzung Logo"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Embracing dialogue / Psi bowl */}
      <path
        d="M7 9.5C7 17.2 10.8 21 16 21C21.2 21 25 17.2 25 9.5"
        stroke={strokeColor}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Central vertical axis & grounded architectural foot */}
      <path
        d="M16 16.5V26.5M12 26.5H20"
        stroke={strokeColor}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Terracotta Klinker focal point (mind / clinical presence) */}
      <circle cx="16" cy="10.2" r="2.75" fill={accentColor} />
    </svg>
  );
}

export function BrandLogoLockup({
  subtitle,
  variant = 'onDark',
}: {
  subtitle?: string;
  variant?: 'onDark' | 'onLight';
}) {
  const primaryColor = variant === 'onDark' ? DS.color.railInk : DS.color.ink;
  const mutedColor = variant === 'onDark' ? DS.color.railMuted : DS.color.inkMuted;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.35, minWidth: 0 }}>
      <BrandVectorMark size={32} variant={variant} />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontFamily: DS.font.serif,
            fontSize: '1.38rem',
            fontWeight: 500,
            lineHeight: 1.05,
            color: primaryColor,
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap',
          }}
        >
          Sitzung
        </Typography>
        {subtitle && (
          <Typography
            variant="caption"
            noWrap
            sx={{
              color: mutedColor,
              display: 'block',
              mt: 0.3,
              fontFamily: DS.font.mono,
              fontSize: '0.64rem',
              letterSpacing: '0.02em',
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
