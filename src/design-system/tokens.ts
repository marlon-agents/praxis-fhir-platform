/**
 * Praxis Editorial Clinical Design System — Core Tokens
 *
 * Inspired by German/Swiss editorial functionalism (Braun, Doctolib Oxygen,
 * HelloBetter warm paper, RED medical signal accent).
 * Deliberately rejects generic teal SaaS templates, glassy shadows, and bubbly cards.
 */

export const DS = {
  color: {
    // Architectural dark navigation rail (Tannengrün)
    railBg: '#182420',
    railSurface: '#23332D',
    railHover: '#1E2C27',
    railBorder: 'rgba(243, 239, 230, 0.12)',
    railInk: '#F4F0E8',
    railSecondary: '#B3BEB8',
    railMuted: '#7E8D86',

    // Warm uncoated paper & archival ivory surfaces
    canvas: '#F2EEE5',
    sheet: '#FCFBF8',
    sheetSubtle: '#F7F4EC',
    sheetHover: '#F5F1E8',

    // Hairline architectural rules
    hairline: '#DDD6C7',
    hairlineSoft: '#EAE4D8',
    hairlineStrong: '#C5BCAE',

    // Warm charcoal typography
    ink: '#1A1917',
    inkSecondary: '#58534B',
    inkMuted: '#867F74',

    // Primary actions (deep pine charcoal)
    primary: '#182420',
    primaryHover: '#243630',

    // Single bespoke signal accent (German Klinker / Terracotta)
    accent: '#A8422E',
    accentBright: '#D0634D',
    accentSoft: '#F8ECE8',
    accentBorder: '#E7C5BC',

    // Restrained clinical semantics
    success: '#255C45',
    successSoft: '#EBF3EE',
    successBorder: '#C3DACB',

    warning: '#8F5B12',
    warningSoft: '#F8F0E1',
    warningBorder: '#E5CFA8',

    danger: '#9E322B',
    dangerSoft: '#FAECEB',
    dangerBorder: '#E7C2BF',

    info: '#294C5E',
    infoSoft: '#ECF2F5',
    infoBorder: '#C7D8E1',
  },
  font: {
    serif: 'var(--font-newsreader), Georgia, "Times New Roman", serif',
    sans: 'var(--font-plex-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: 'var(--font-plex-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  radius: {
    tag: '3px',
    control: '4px',
    sheet: '5px',
    dialog: '6px',
  },
  motion: {
    easeOut: 'cubic-bezier(0.23, 1, 0.32, 1)',
    easeDrawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
  },
} as const;
