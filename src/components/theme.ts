'use client';

import { createTheme } from '@mui/material/styles';

export const clinicalTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0F4C5C',
      light: '#2A6F81',
      dark: '#0A333E',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#2A9D8F',
      light: '#54B7AA',
      dark: '#1D746A',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#F6F8F9',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#162831',
      secondary: '#4E636E',
    },
    divider: 'rgba(15, 76, 92, 0.12)',
    success: {
      main: '#1F7A63',
      light: '#E6F4F0',
    },
    warning: {
      main: '#B76E14',
      light: '#FDF4E6',
    },
    error: {
      main: '#B43E3E',
      light: '#FDECEC',
    },
    info: {
      main: '#1D5E78',
      light: '#EAF3F7',
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily:
      '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    h4: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
      color: '#102A34',
    },
    h5: {
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: '#102A34',
    },
    h6: {
      fontWeight: 650,
      letterSpacing: '-0.01em',
      color: '#102A34',
    },
    subtitle1: {
      fontWeight: 600,
    },
    subtitle2: {
      fontWeight: 600,
      letterSpacing: '0.01em',
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F6F8F9',
          color: '#162831',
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
          border: '1px solid rgba(15, 76, 92, 0.11)',
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          borderRadius: 14,
          border: '1px solid rgba(15, 76, 92, 0.11)',
          boxShadow: '0 1px 2px rgba(15, 76, 92, 0.04)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          paddingInline: 16,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 600,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 700,
          fontSize: '0.78rem',
          letterSpacing: '0.03em',
          textTransform: 'uppercase',
          color: '#465D68',
          backgroundColor: '#F1F5F7',
          borderBottom: '1px solid rgba(15, 76, 92, 0.14)',
        },
        body: {
          fontSize: '0.88rem',
          borderBottom: '1px solid rgba(15, 76, 92, 0.08)',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 46,
          fontWeight: 600,
          fontSize: '0.92rem',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
        },
      },
    },
  },
});
