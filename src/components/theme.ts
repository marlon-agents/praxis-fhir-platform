'use client';

import { createTheme } from '@mui/material/styles';
import { DS } from '@/design-system/tokens';

export const clinicalTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: DS.color.primary,
      light: DS.color.primaryHover,
      dark: '#101815',
      contrastText: DS.color.railInk,
    },
    secondary: {
      main: DS.color.accent,
      light: DS.color.accentBright,
      dark: '#853222',
      contrastText: '#FCFBF8',
    },
    background: {
      default: DS.color.canvas,
      paper: DS.color.sheet,
    },
    text: {
      primary: DS.color.ink,
      secondary: DS.color.inkSecondary,
    },
    divider: DS.color.hairline,
    success: {
      main: DS.color.success,
      light: DS.color.successSoft,
    },
    warning: {
      main: DS.color.warning,
      light: DS.color.warningSoft,
    },
    error: {
      main: DS.color.danger,
      light: DS.color.dangerSoft,
    },
    info: {
      main: DS.color.info,
      light: DS.color.infoSoft,
    },
  },
  shape: {
    borderRadius: 4,
  },
  typography: {
    fontFamily: DS.font.sans,
    h4: {
      fontFamily: DS.font.serif,
      fontWeight: 500,
      letterSpacing: '-0.02em',
      color: DS.color.ink,
    },
    h5: {
      fontFamily: DS.font.serif,
      fontWeight: 500,
      letterSpacing: '-0.015em',
      color: DS.color.ink,
    },
    h6: {
      fontFamily: DS.font.serif,
      fontWeight: 500,
      fontSize: '1.1rem',
      letterSpacing: '-0.01em',
      color: DS.color.ink,
    },
    subtitle1: {
      fontWeight: 600,
      fontSize: '0.9rem',
      letterSpacing: '-0.005em',
    },
    subtitle2: {
      fontWeight: 600,
      fontSize: '0.82rem',
    },
    body1: {
      fontSize: '0.89rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.83rem',
      lineHeight: 1.48,
    },
    caption: {
      fontSize: '0.74rem',
      lineHeight: 1.4,
    },
    button: {
      textTransform: 'none',
      fontWeight: 500,
      fontSize: '0.82rem',
      letterSpacing: '0.005em',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: DS.color.canvas,
          color: DS.color.ink,
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: DS.color.sheet,
          border: `1px solid ${DS.color.hairline}`,
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          borderRadius: 5,
          backgroundColor: DS.color.sheet,
          border: `1px solid ${DS.color.hairline}`,
          boxShadow: 'none',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
        disableRipple: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 4,
          paddingInline: 14,
          paddingBlock: 6,
          transition: `transform 130ms ${DS.motion.easeOut}, background-color 140ms ease, border-color 140ms ease, color 140ms ease`,
          '&:active': {
            transform: 'scale(0.98)',
          },
        },
        containedPrimary: {
          backgroundColor: DS.color.primary,
          color: DS.color.railInk,
          '&:hover': {
            backgroundColor: DS.color.primaryHover,
          },
        },
        containedSecondary: {
          backgroundColor: DS.color.accent,
          color: '#FCFBF8',
          '&:hover': {
            backgroundColor: '#8E3524',
          },
        },
        outlined: {
          borderColor: DS.color.hairlineStrong,
          color: DS.color.ink,
          backgroundColor: DS.color.sheet,
          '&:hover': {
            borderColor: DS.color.ink,
            backgroundColor: DS.color.sheetSubtle,
          },
        },
        sizeSmall: {
          fontSize: '0.78rem',
          paddingInline: 10,
          paddingBlock: 4,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontFamily: DS.font.mono,
          fontWeight: 500,
          fontSize: '0.67rem',
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: DS.color.inkMuted,
          backgroundColor: DS.color.sheetSubtle,
          borderBottom: `1px solid ${DS.color.hairline}`,
          paddingBlock: 9,
        },
        body: {
          fontSize: '0.83rem',
          color: DS.color.ink,
          borderBottom: `1px solid ${DS.color.hairlineSoft}`,
          paddingBlock: 11,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.MuiTableRow-hover:hover': {
            backgroundColor: DS.color.sheetHover,
          },
          '&:last-of-type td': {
            borderBottom: 'none',
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          backgroundColor: '#FFFFFF',
          fontSize: '0.84rem',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: DS.color.hairlineStrong,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: DS.color.inkSecondary,
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: DS.color.primary,
            borderWidth: 1.5,
          },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          fontSize: '0.82rem',
        },
        standardInfo: {
          backgroundColor: DS.color.infoSoft,
          color: '#203E4E',
          border: `1px solid ${DS.color.infoBorder}`,
        },
        standardWarning: {
          backgroundColor: DS.color.warningSoft,
          color: '#6E460D',
          border: `1px solid ${DS.color.warningBorder}`,
        },
        standardError: {
          backgroundColor: DS.color.dangerSoft,
          color: '#7E2722',
          border: `1px solid ${DS.color.dangerBorder}`,
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontSize: '0.78rem',
          fontWeight: 500,
          paddingBlock: 4,
          paddingInline: 11,
          borderColor: DS.color.hairline,
          color: DS.color.inkSecondary,
          backgroundColor: DS.color.sheet,
          '&.Mui-selected': {
            backgroundColor: DS.color.primary,
            color: DS.color.railInk,
            borderColor: DS.color.primary,
            '&:hover': {
              backgroundColor: DS.color.primaryHover,
            },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 6,
          backgroundColor: DS.color.sheet,
          border: `1px solid ${DS.color.hairlineStrong}`,
          boxShadow: '0 24px 60px rgba(24, 36, 32, 0.18)',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${DS.color.hairline}`,
          backgroundColor: DS.color.sheetSubtle,
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          borderTop: `1px solid ${DS.color.hairline}`,
          backgroundColor: DS.color.sheetSubtle,
        },
      },
    },
  },
});
