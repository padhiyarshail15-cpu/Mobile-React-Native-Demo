export const colors = {
  primary: '#0B6B4F',
  secondary: '#14B8A6',
  accent: '#3B82F6',
  surface: '#E8F7F1',
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#111827',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  danger: '#B91C1C',
  temperature: '#F97316',
  precipitation: '#3B82F6',
  solar: '#F59E0B',
  humidity: '#14B8A6',
  // Home hero: a dark green wash over the photo, with light text on top.
  hero: '#0E3B2C',
  heroGlass: 'rgba(14, 59, 44, 0.78)',
  onDark: '#FFFFFF',
  onDarkMuted: 'rgba(255, 255, 255, 0.82)',
  leaf: '#22C55E',
  mint: '#BBF7D0',
  // How big a temperature change is (see features/warming/present.ts).
  warmingSlight: '#F59E0B',
  warmingModerate: '#F97316',
  warmingHigh: '#EF4444',
  warmingCooling: '#60A5FA',
  warmingGlow: '#FACC15',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

// The names are the fonts' PostScript names, which are also their file names (assets/fonts in apps/mobile).
// Android ignores fontWeight for custom fonts, so each weight is its own family.
// If a font is missing, React Native falls back to the system font.
export const fonts = {
  regular: 'Inter-Regular',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
} as const;

export const typography = {
  title: { fontSize: 24, lineHeight: 28, fontFamily: fonts.semibold },
  heading: { fontSize: 18, lineHeight: 24, fontFamily: fonts.semibold },
  body: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.regular },
} as const;

export type TypographyVariant = keyof typeof typography;
