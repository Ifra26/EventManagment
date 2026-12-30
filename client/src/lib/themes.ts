import type { CSSProperties } from 'react';
import type { Event } from '../types';

export type ThemePresetId =
  | 'technology'
  | 'wedding'
  | 'birthday'
  | 'corporate'
  | 'festival'
  | 'university'
  | 'workshop'
  | 'sports'
  | 'awards'
  | 'custom';

export type ThemePattern = 'circuits' | 'floral' | 'confetti' | 'geometric' | 'cultural' | 'dots' | 'none';
export type CardStyleId = 'rounded' | 'sharp' | 'glass' | 'ornate' | 'playful';
export type HeaderStyleId = 'futuristic' | 'editorial' | 'festive' | 'executive' | 'vibrant' | 'modern';

export interface EventThemePreset {
  id: ThemePresetId;
  name: string;
  tagline: string;
  badgeText: string;
  isDark: boolean;
  primary: string;
  secondary: string;
  accent: string;
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  softSurface: string;
  textPrimary: string;
  textMuted: string;
  sidebarAccent: string;
  bannerGradient: string;
  headingFont: string;
  bodyFont: string;
  cardStyle: CardStyleId;
  headerStyle: HeaderStyleId;
  pattern: ThemePattern;
  glowColor: string;
  chartColors: string[];
  buttonTextColor: string;
  idCardLayout: 'modern' | 'classic' | 'badge' | 'minimal';
  certLayout: 'classic_gold' | 'modern_minimal' | 'academic_crest' | 'tech_dark';
}

export const FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans (Modern)', value: "'Plus Jakarta Sans', 'Inter', sans-serif" },
  { label: 'Space Grotesk (Futuristic)', value: "'Space Grotesk', 'Inter', sans-serif" },
  { label: 'Orbitron (Sci-Fi Tech)', value: "'Orbitron', 'Space Grotesk', sans-serif" },
  { label: 'Playfair Display (Luxury Serif)', value: "'Playfair Display', Georgia, serif" },
  { label: 'Cormorant Garamond (Editorial)', value: "'Cormorant Garamond', Georgia, serif" },
  { label: 'Fredoka (Playful Festive)', value: "'Fredoka', 'Poppins', sans-serif" },
  { label: 'Poppins (Geometric Friendly)', value: "'Poppins', 'Inter', sans-serif" },
  { label: 'Inter (Clean Executive)', value: "'Inter', sans-serif" },
];

export const PATTERN_OPTIONS: Array<{ id: ThemePattern; label: string }> = [
  { id: 'circuits', label: 'Circuit Grid' },
  { id: 'floral', label: 'Floral Damask' },
  { id: 'confetti', label: 'Confetti & Dots' },
  { id: 'geometric', label: 'Executive Lines' },
  { id: 'cultural', label: 'Festival Motif' },
  { id: 'dots', label: 'Minimal Dots' },
  { id: 'none', label: 'Clean Solid' },
];

export const EVENT_TYPE_OPTIONS = [
  'Technology & IT Events',
  'Conferences & Seminars',
  'University Events',
  'Hackathons & Competitions',
  'Corporate Events',
  'Weddings',
  'Birthdays',
  'Engagement Ceremonies',
  'Anniversaries',
  'Cultural Festivals',
  'Sports Events',
  'Workshops & Bootcamps',
  'Award Ceremonies',
  'Exhibitions',
  'Custom Events',
];

export const VISUAL_STYLE_OPTIONS = [
  { id: 'auto', label: 'Auto-Match Event Type' },
  { id: 'futuristic', label: 'Futuristic Tech & Neon' },
  { id: 'luxury', label: 'Luxury Editorial & Floral' },
  { id: 'playful', label: 'Colorful & Playful' },
  { id: 'executive', label: 'Minimal Executive' },
  { id: 'vibrant', label: 'Vibrant Cultural' },
];

export const EVENT_THEMES: Record<ThemePresetId, EventThemePreset> = {
  technology: {
    id: 'technology',
    name: 'Futuristic Tech',
    tagline: 'Dark navy, electric blue, purple & cyan neon geometry',
    badgeText: 'Tech Summit Experience',
    isDark: true,
    primary: '#3B82F6',
    secondary: '#8B5CF6',
    accent: '#22D3EE',
    pageBg: '#070B1A',
    cardBg: '#0F1630',
    cardBorder: '#1E2A52',
    softSurface: '#121B3B',
    textPrimary: '#F1F5F9',
    textMuted: '#94A3B8',
    sidebarAccent: '#22D3EE',
    bannerGradient: 'linear-gradient(135deg, #060918 0%, #171546 48%, #0C4A6E 100%)',
    headingFont: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'glass',
    headerStyle: 'futuristic',
    pattern: 'circuits',
    glowColor: 'rgba(34, 211, 238, 0.25)',
    chartColors: ['#22D3EE', '#8B5CF6', '#3B82F6', '#34D399', '#F472B6'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'tech_dark',
  },
  wedding: {
    id: 'wedding',
    name: 'Luxury Wedding',
    tagline: 'Champagne gold, ivory, blush pink & timeless serif elegance',
    badgeText: 'Royal Wedding Suite',
    isDark: false,
    primary: '#B0894F',
    secondary: '#B76E79',
    accent: '#D4AF37',
    pageBg: '#FBF8F3',
    cardBg: '#FFFDF9',
    cardBorder: '#E7DAC6',
    softSurface: '#F6EFE4',
    textPrimary: '#2D241E',
    textMuted: '#7C6A5B',
    sidebarAccent: '#B0894F',
    bannerGradient: 'linear-gradient(135deg, #4A3B32 0%, #7C5C3D 52%, #B76E79 100%)',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'ornate',
    headerStyle: 'editorial',
    pattern: 'floral',
    glowColor: 'rgba(212, 175, 55, 0.22)',
    chartColors: ['#B0894F', '#B76E79', '#D4AF37', '#9C7A63', '#D8A7B1'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'classic',
    certLayout: 'classic_gold',
  },
  birthday: {
    id: 'birthday',
    name: 'Birthday Celebration',
    tagline: 'Pastel pink, lavender, peach, sky blue & joyful confetti',
    badgeText: 'Party & Celebration',
    isDark: false,
    primary: '#EC4899',
    secondary: '#A855F7',
    accent: '#FB923C',
    pageBg: '#FFF7FB',
    cardBg: '#FFFFFF',
    cardBorder: '#FBCFE8',
    softSurface: '#FDF2F8',
    textPrimary: '#3B0764',
    textMuted: '#9D174D',
    sidebarAccent: '#EC4899',
    bannerGradient: 'linear-gradient(135deg, #F472B6 0%, #A855F7 48%, #38BDF8 100%)',
    headingFont: "'Fredoka', 'Poppins', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'playful',
    headerStyle: 'festive',
    pattern: 'confetti',
    glowColor: 'rgba(236, 72, 153, 0.22)',
    chartColors: ['#EC4899', '#A855F7', '#38BDF8', '#FB923C', '#34D399'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'badge',
    certLayout: 'modern_minimal',
  },
  corporate: {
    id: 'corporate',
    name: 'Executive Corporate',
    tagline: 'Crisp navy, pure white, slate grey & minimal authority',
    badgeText: 'Corporate Executive',
    isDark: false,
    primary: '#1E3A5F',
    secondary: '#334155',
    accent: '#0284C7',
    pageBg: '#F4F6F9',
    cardBg: '#FFFFFF',
    cardBorder: '#D5DCE4',
    softSurface: '#EEF2F6',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    sidebarAccent: '#1E3A5F',
    bannerGradient: 'linear-gradient(135deg, #0F172A 0%, #1E3A5F 58%, #0369A1 100%)',
    headingFont: "'Plus Jakarta Sans', 'Inter', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'sharp',
    headerStyle: 'executive',
    pattern: 'geometric',
    glowColor: 'rgba(2, 132, 199, 0.16)',
    chartColors: ['#1E3A5F', '#0284C7', '#475569', '#0F766E', '#64748B'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'minimal',
    certLayout: 'classic_gold',
  },
  festival: {
    id: 'festival',
    name: 'Cultural & Festival',
    tagline: 'Rich marigold, magenta, emerald & heritage pattern energy',
    badgeText: 'Cultural Showcase',
    isDark: false,
    primary: '#EA580C',
    secondary: '#DB2777',
    accent: '#059669',
    pageBg: '#FFF8F1',
    cardBg: '#FFFFFF',
    cardBorder: '#FED7AA',
    softSurface: '#FFF1E6',
    textPrimary: '#431407',
    textMuted: '#9A3412',
    sidebarAccent: '#EA580C',
    bannerGradient: 'linear-gradient(135deg, #C2410C 0%, #DB2777 55%, #7C3AED 100%)',
    headingFont: "'Poppins', 'Fredoka', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'rounded',
    headerStyle: 'vibrant',
    pattern: 'cultural',
    glowColor: 'rgba(234, 88, 12, 0.2)',
    chartColors: ['#EA580C', '#DB2777', '#059669', '#7C3AED', '#F59E0B'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'badge',
    certLayout: 'modern_minimal',
  },
  university: {
    id: 'university',
    name: 'University & Campus',
    tagline: 'XEGVA violet, royal indigo, sky blue & academic energy',
    badgeText: 'Campus Edition',
    isDark: false,
    primary: '#6254E8',
    secondary: '#8B5CF6',
    accent: '#0EA5E9',
    pageBg: '#F6F6FD',
    cardBg: '#FFFFFF',
    cardBorder: '#DCD6FE',
    softSurface: '#EEEAFE',
    textPrimary: '#17172B',
    textMuted: '#4F467A',
    sidebarAccent: '#6254E8',
    bannerGradient: 'linear-gradient(135deg, #2E2478 0%, #6254E8 55%, #0284C7 100%)',
    headingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'rounded',
    headerStyle: 'modern',
    pattern: 'dots',
    glowColor: 'rgba(98, 84, 232, 0.2)',
    chartColors: ['#6254E8', '#8B5CF6', '#0EA5E9', '#10B981', '#F59E0B'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'academic_crest',
  },
  workshop: {
    id: 'workshop',
    name: 'Workshop & Bootcamp',
    tagline: 'Fresh emerald, crisp studio grid & hands-on learning feel',
    badgeText: 'Interactive Lab',
    isDark: false,
    primary: '#059669',
    secondary: '#0D9488',
    accent: '#F59E0B',
    pageBg: '#F2FBF7',
    cardBg: '#FFFFFF',
    cardBorder: '#A7F3D0',
    softSurface: '#ECFDF5',
    textPrimary: '#064E3B',
    textMuted: '#047857',
    sidebarAccent: '#10B981',
    bannerGradient: 'linear-gradient(135deg, #064E3B 0%, #059669 58%, #0D9488 100%)',
    headingFont: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'rounded',
    headerStyle: 'modern',
    pattern: 'dots',
    glowColor: 'rgba(16, 185, 129, 0.2)',
    chartColors: ['#059669', '#0D9488', '#F59E0B', '#0284C7', '#6254E8'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'modern_minimal',
  },
  sports: {
    id: 'sports',
    name: 'Sports & Arena',
    tagline: 'High-contrast charcoal, electric lime, crimson & motion energy',
    badgeText: 'Arena Championship',
    isDark: true,
    primary: '#EF4444',
    secondary: '#F97316',
    accent: '#84CC16',
    pageBg: '#0C0F14',
    cardBg: '#161B24',
    cardBorder: '#2A3342',
    softSurface: '#1E2532',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    sidebarAccent: '#EF4444',
    bannerGradient: 'linear-gradient(135deg, #0C0F14 0%, #7F1D1D 55%, #EA580C 100%)',
    headingFont: "'Orbitron', 'Space Grotesk', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'sharp',
    headerStyle: 'futuristic',
    pattern: 'geometric',
    glowColor: 'rgba(239, 68, 68, 0.24)',
    chartColors: ['#EF4444', '#F97316', '#84CC16', '#38BDF8', '#FACC15'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'badge',
    certLayout: 'tech_dark',
  },
  awards: {
    id: 'awards',
    name: 'Awards & Gala',
    tagline: 'Obsidian black, champagne gold, spotlight elegance & prestige',
    badgeText: 'Prestige Gala',
    isDark: true,
    primary: '#D4AF37',
    secondary: '#A16207',
    accent: '#FDE68A',
    pageBg: '#0D0B10',
    cardBg: '#17141D',
    cardBorder: '#3C3220',
    softSurface: '#211C26',
    textPrimary: '#FAF6EE',
    textMuted: '#C7B89A',
    sidebarAccent: '#D4AF37',
    bannerGradient: 'linear-gradient(135deg, #0D0B10 0%, #3F2E12 58%, #A16207 100%)',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'ornate',
    headerStyle: 'editorial',
    pattern: 'floral',
    glowColor: 'rgba(212, 175, 55, 0.28)',
    chartColors: ['#D4AF37', '#FDE68A', '#B45309', '#E5E7EB', '#9CA3AF'],
    buttonTextColor: '#17172B',
    idCardLayout: 'classic',
    certLayout: 'classic_gold',
  },
  custom: {
    id: 'custom',
    name: 'XEGVA Signature',
    tagline: 'Balanced purple-violet modern workspace tailored by you',
    badgeText: 'Custom Experience',
    isDark: false,
    primary: '#6254E8',
    secondary: '#8B5CF6',
    accent: '#EEEAFE',
    pageBg: '#F8F8FC',
    cardBg: '#FFFFFF',
    cardBorder: '#E5E3F5',
    softSurface: '#EEEAFE',
    textPrimary: '#17172B',
    textMuted: '#5B597A',
    sidebarAccent: '#6254E8',
    bannerGradient: 'linear-gradient(135deg, #17172B 0%, #6254E8 58%, #8B5CF6 100%)',
    headingFont: "'Plus Jakarta Sans', 'Inter', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardStyle: 'rounded',
    headerStyle: 'modern',
    pattern: 'dots',
    glowColor: 'rgba(98, 84, 232, 0.2)',
    chartColors: ['#6254E8', '#8B5CF6', '#38BDF8', '#10B981', '#F59E0B'],
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'modern_minimal',
  },
};

export function suggestThemeForCategory(category: string, eventType = '', name = ''): ThemePresetId {
  const combined = `${category || ''} ${eventType || ''} ${name || ''}`.toLowerCase();
  if (combined.includes('wedding') || combined.includes('nikah') || combined.includes('bridal') || combined.includes('engagement') || combined.includes('anniversary') || combined.includes('mehndi') || combined.includes('reception')) {
    return 'wedding';
  }
  if (combined.includes('birthday') || combined.includes('bday') || combined.includes('baby shower')) {
    return 'birthday';
  }
  if (combined.includes('tech') || combined.includes(' ai ') || combined.includes('ai &') || combined.includes('cloud') || combined.includes('hack') || combined.includes('cyber') || combined.includes('software') || combined.includes('it ') || combined.includes('developer') || combined.includes('data science') || combined.includes('robotics')) {
    return 'technology';
  }
  if (combined.includes('sport') || combined.includes('tournament') || combined.includes('marathon') || combined.includes('football') || combined.includes('cricket')) {
    return 'sports';
  }
  if (combined.includes('award') || combined.includes('gala') || combined.includes('ceremony')) {
    return 'awards';
  }
  if (combined.includes('cultur') || combined.includes('fest') || combined.includes('concert') || combined.includes('eid') || combined.includes('diwali') || combined.includes('music')) {
    return 'festival';
  }
  if (combined.includes('work') || combined.includes('boot') || combined.includes('train') || combined.includes('lab')) {
    return 'workshop';
  }
  if (combined.includes('univ') || combined.includes('college') || combined.includes('campus') || combined.includes('student') || combined.includes('academic')) {
    return 'university';
  }
  if (combined.includes('corp') || combined.includes('summit') || combined.includes('business') || combined.includes('board') || combined.includes('seminar') || combined.includes('conference') || combined.includes('exhibition')) {
    return 'corporate';
  }
  return 'custom';
}

export interface ResolvedEventTheme extends EventThemePreset {
  isCustomOverride: boolean;
  recommendedPreset: ThemePresetId;
}

export function resolveEventTheme(event?: Partial<Event> | null): ResolvedEventTheme {
  if (!event) {
    return { ...EVENT_THEMES.custom, isCustomOverride: false, recommendedPreset: 'custom' };
  }

  let branding: any = {};
  try {
    branding = event.branding_json ? JSON.parse(event.branding_json) : {};
  } catch {
    branding = {};
  }

  const recommendedPreset = suggestThemeForCategory(event.category || '', event.event_type || '', event.name || '');

  const chosenPresetKey =
    (event.theme_preset && EVENT_THEMES[event.theme_preset as ThemePresetId] ? event.theme_preset : '') ||
    (branding.themePreset && EVENT_THEMES[branding.themePreset as ThemePresetId] ? branding.themePreset : '') ||
    recommendedPreset;

  const base = EVENT_THEMES[(chosenPresetKey as ThemePresetId) || 'custom'];

  const primary = branding.customPrimary || (event.theme_preset ? event.theme_color : '') || base.primary;
  const secondary = branding.customSecondary || event.secondary_color || base.secondary;
  const accent = branding.customAccent || (event.theme_preset ? event.accent_color : '') || base.accent;
  const pageBg = branding.customBackground || event.background_color || base.pageBg;
  const headingFont = branding.headingFont || event.font_family || base.headingFont;
  const cardStyle = (branding.cardStyle as CardStyleId) || base.cardStyle;
  const headerStyle = (branding.headerStyle as HeaderStyleId) || base.headerStyle;
  const pattern = (branding.pattern as ThemePattern) || base.pattern;

  const hasCustomColor = Boolean(
    branding.customPrimary || branding.customSecondary || branding.customAccent || branding.customBackground || branding.headingFont
  );

  return {
    ...base,
    primary,
    secondary,
    accent,
    pageBg,
    headingFont,
    cardStyle,
    headerStyle,
    pattern,
    sidebarAccent: primary,
    bannerGradient:
      branding.customPrimary || branding.customSecondary
        ? `linear-gradient(135deg, ${base.isDark ? '#070B1A' : primary} 0%, ${secondary} 58%, ${accent} 100%)`
        : base.bannerGradient,
    isCustomOverride: hasCustomColor || (Boolean(event.theme_preset) && event.theme_preset !== recommendedPreset),
    recommendedPreset,
  };
}

export function getThemeCssVars(theme: ResolvedEventTheme): CSSProperties {
  return {
    ['--ev-primary' as any]: theme.primary,
    ['--ev-secondary' as any]: theme.secondary,
    ['--ev-accent' as any]: theme.accent,
    ['--ev-page-bg' as any]: theme.pageBg,
    ['--ev-card-bg' as any]: theme.cardBg,
    ['--ev-card-border' as any]: theme.cardBorder,
    ['--ev-soft-surface' as any]: theme.softSurface,
    ['--ev-text' as any]: theme.textPrimary,
    ['--ev-muted' as any]: theme.textMuted,
    ['--ev-heading-font' as any]: theme.headingFont,
  };
}

export function getPatternClass(pattern: ThemePattern): string {
  switch (pattern) {
    case 'circuits':
      return 'pattern-circuits';
    case 'floral':
      return 'pattern-floral';
    case 'confetti':
      return 'pattern-confetti';
    case 'geometric':
      return 'pattern-geometric';
    case 'cultural':
      return 'pattern-cultural';
    case 'dots':
      return 'pattern-dots';
    default:
      return '';
  }
}

export function getCardClasses(theme: ResolvedEventTheme): string {
  switch (theme.cardStyle) {
    case 'playful':
      return 'rounded-3xl shadow-md';
    case 'ornate':
      return 'rounded-2xl shadow-sm ring-1 ring-inset ring-amber-500/15';
    case 'sharp':
      return 'rounded-lg shadow-xs';
    case 'glass':
      return 'rounded-2xl backdrop-blur-md shadow-lg';
    default:
      return 'rounded-2xl shadow-sm';
  }
}

export function getEventMetadata(event?: Partial<Event> | null): Record<string, any> {
  if (!event?.custom_metadata_json) return {};
  try {
    return JSON.parse(event.custom_metadata_json);
  } catch {
    return {};
  }
}

export const SMART_COLOR_THEMES = [
  // Technology
  { id: 'tech_midnight_cyan', group: 'Technology', name: 'Midnight Blue & Cyan', bg: '#070B1A', primary: '#2563EB', secondary: '#0F172A', accent: '#22D3EE', text: '#F8FAFC' },
  { id: 'tech_black_purple', group: 'Technology', name: 'Black & Electric Purple', bg: '#0A0614', primary: '#7C3AED', secondary: '#1E1B4B', accent: '#C084FC', text: '#FFFFFF' },
  { id: 'tech_navy_silver', group: 'Technology', name: 'Dark Navy & Silver', bg: '#0B1221', primary: '#3B82F6', secondary: '#1E293B', accent: '#CBD5E1', text: '#F1F5F9' },
  // Wedding
  { id: 'wed_champagne_ivory', group: 'Wedding', name: 'Champagne & Ivory', bg: '#FBF8F3', primary: '#B0894F', secondary: '#E7DAC6', accent: '#D4AF37', text: '#2D241E' },
  { id: 'wed_blush_gold', group: 'Wedding', name: 'Blush Pink & Gold', bg: '#FFF5F5', primary: '#C07A86', secondary: '#F8DCE0', accent: '#D4AF37', text: '#3E272B' },
  { id: 'wed_sage_cream', group: 'Wedding', name: 'Sage Green & Cream', bg: '#F7F8F3', primary: '#5F7A61', secondary: '#D7E0D3', accent: '#B0894F', text: '#243127' },
  // Birthday
  { id: 'bday_pastel_rainbow', group: 'Birthday', name: 'Pastel Rainbow', bg: '#FFF8FB', primary: '#EC4899', secondary: '#38BDF8', accent: '#FBBF24', text: '#3B0764' },
  { id: 'bday_pink_lavender', group: 'Birthday', name: 'Pink & Lavender', bg: '#FDF2F8', primary: '#DB2777', secondary: '#A855F7', accent: '#F472B6', text: '#4A044E' },
  { id: 'bday_peach_sky', group: 'Birthday', name: 'Peach & Sky Blue', bg: '#FFF7ED', primary: '#F97316', secondary: '#38BDF8', accent: '#FDBA74', text: '#431407' },
  // Corporate
  { id: 'corp_navy_white', group: 'Corporate', name: 'Navy & White', bg: '#FFFFFF', primary: '#1E3A5F', secondary: '#334155', accent: '#0284C7', text: '#0F172A' },
  { id: 'corp_slate_silver', group: 'Corporate', name: 'Slate & Silver', bg: '#F1F5F9', primary: '#334155', secondary: '#64748B', accent: '#0F172A', text: '#0F172A' },
  { id: 'corp_royal_grey', group: 'Corporate', name: 'Royal Blue & Grey', bg: '#F8FAFC', primary: '#1D4ED8', secondary: '#475569', accent: '#60A5FA', text: '#0F172A' },
  // XEGVA
  { id: 'xegva_signature', group: 'XEGVA', name: 'XEGVA Violet', bg: '#F8F8FC', primary: '#6254E8', secondary: '#8B5CF6', accent: '#38BDF8', text: '#17172B' },
];
