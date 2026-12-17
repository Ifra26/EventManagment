import type { Event } from '../types';

export type ThemePresetId =
  | 'birthday'
  | 'wedding'
  | 'technology'
  | 'university'
  | 'conference'
  | 'festival'
  | 'workshop';

export interface EventThemePreset {
  id: ThemePresetId;
  name: string;
  tagline: string;
  badgeText: string;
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
  cardClass: string;
  buttonTextColor: string;
  idCardLayout: 'modern' | 'classic' | 'badge' | 'minimal';
  certLayout: 'classic_gold' | 'modern_minimal' | 'academic_crest' | 'tech_dark';
}

export const EVENT_THEMES: Record<ThemePresetId, EventThemePreset> = {
  birthday: {
    id: 'birthday',
    name: 'Birthday Celebration',
    tagline: 'Playful pastels, confetti & joyful invitation aesthetics',
    badgeText: 'Celebration Edition',
    primary: '#ec4899',
    secondary: '#a855f7',
    accent: '#f97316',
    pageBg: '#fff7fb',
    cardBg: '#ffffff',
    cardBorder: '#fbcfe8',
    softSurface: '#fdf2f8',
    textPrimary: '#3b0764',
    textMuted: '#86198f',
    sidebarAccent: '#ec4899',
    bannerGradient: 'linear-gradient(135deg, #ec4899 0%, #a855f7 52%, #f97316 100%)',
    headingFont: "'Fredoka', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-3xl border-pink-200/80 shadow-pink-100/60',
    buttonTextColor: '#ffffff',
    idCardLayout: 'badge',
    certLayout: 'modern_minimal',
  },
  wedding: {
    id: 'wedding',
    name: 'Luxury Wedding',
    tagline: 'Ivory, champagne gold, editorial serif & floral elegance',
    badgeText: 'Couture Suite',
    primary: '#a16207',
    secondary: '#be185d',
    accent: '#d97706',
    pageBg: '#fdfaf4',
    cardBg: '#fffdf9',
    cardBorder: '#e7dcc8',
    softSurface: '#f8f2e6',
    textPrimary: '#292524',
    textMuted: '#78716c',
    sidebarAccent: '#b45309',
    bannerGradient: 'linear-gradient(135deg, #44403c 0%, #78350f 55%, #b45309 100%)',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-2xl border-amber-200/80 shadow-amber-100/40',
    buttonTextColor: '#ffffff',
    idCardLayout: 'classic',
    certLayout: 'classic_gold',
  },
  technology: {
    id: 'technology',
    name: 'Tech & Innovation',
    tagline: 'Futuristic navy, electric blue, cyan & circuit geometry',
    badgeText: 'Tech Summit OS',
    primary: '#2563eb',
    secondary: '#7c3aed',
    accent: '#06b6d4',
    pageBg: '#f1f5fb',
    cardBg: '#ffffff',
    cardBorder: '#cbd5e1',
    softSurface: '#eff6ff',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    sidebarAccent: '#3b82f6',
    bannerGradient: 'linear-gradient(135deg, #090d1f 0%, #1e1b4b 50%, #0369a1 100%)',
    headingFont: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-2xl border-slate-200 shadow-blue-900/5',
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'tech_dark',
  },
  university: {
    id: 'university',
    name: 'University & Campus',
    tagline: 'Youthful royal blue, violet & modern academic energy',
    badgeText: 'Campus Edition',
    primary: '#4f46e5',
    secondary: '#7c3aed',
    accent: '#0ea5e9',
    pageBg: '#f5f7ff',
    cardBg: '#ffffff',
    cardBorder: '#c7d2fe',
    softSurface: '#eef2ff',
    textPrimary: '#1e1b4b',
    textMuted: '#4338ca',
    sidebarAccent: '#6366f1',
    bannerGradient: 'linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #0284c7 100%)',
    headingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-2xl border-indigo-200/80 shadow-indigo-100/50',
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'academic_crest',
  },
  conference: {
    id: 'conference',
    name: 'Conference & Corporate',
    tagline: 'Executive deep navy, slate & structured boardroom clarity',
    badgeText: 'Executive Summit',
    primary: '#1e3a5f',
    secondary: '#0f766e',
    accent: '#0284c7',
    pageBg: '#f8fafc',
    cardBg: '#ffffff',
    cardBorder: '#cbd5e1',
    softSurface: '#f1f5f9',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    sidebarAccent: '#0f766e',
    bannerGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 60%, #0f766e 100%)',
    headingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-2xl border-slate-200 shadow-slate-200/50',
    buttonTextColor: '#ffffff',
    idCardLayout: 'minimal',
    certLayout: 'classic_gold',
  },
  festival: {
    id: 'festival',
    name: 'Festival & Cultural',
    tagline: 'Energetic marigold, magenta & vibrant celebratory gradients',
    badgeText: 'Festival Vibe',
    primary: '#ea580c',
    secondary: '#db2777',
    accent: '#059669',
    pageBg: '#fffaf5',
    cardBg: '#ffffff',
    cardBorder: '#fed7aa',
    softSurface: '#fff7ed',
    textPrimary: '#431407',
    textMuted: '#9a3412',
    sidebarAccent: '#ea580c',
    bannerGradient: 'linear-gradient(135deg, #ea580c 0%, #db2777 55%, #7c3aed 100%)',
    headingFont: "'Fredoka', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-3xl border-orange-200 shadow-orange-100/50',
    buttonTextColor: '#ffffff',
    idCardLayout: 'badge',
    certLayout: 'modern_minimal',
  },
  workshop: {
    id: 'workshop',
    name: 'Workshop & Bootcamp',
    tagline: 'Fresh emerald, crisp studio grid & interactive learning feel',
    badgeText: 'Hands-On Lab',
    primary: '#059669',
    secondary: '#0d9488',
    accent: '#f59e0b',
    pageBg: '#f4fbf8',
    cardBg: '#ffffff',
    cardBorder: '#a7f3d0',
    softSurface: '#ecfdf5',
    textPrimary: '#064e3b',
    textMuted: '#047857',
    sidebarAccent: '#10b981',
    bannerGradient: 'linear-gradient(135deg, #064e3b 0%, #059669 58%, #0d9488 100%)',
    headingFont: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    cardClass: 'rounded-2xl border-emerald-200/80 shadow-emerald-100/50',
    buttonTextColor: '#ffffff',
    idCardLayout: 'modern',
    certLayout: 'modern_minimal',
  },
};

export const EVENT_CATEGORY_OPTIONS = [
  'Birthday Party',
  'Wedding & Social Events',
  'Tech Exhibitions',
  'University Events',
  'Conferences & Seminars',
  'Festivals & Celebrations',
  'Workshops & Bootcamps',
  'Competitions & Hackathons',
  'Corporate Events',
  'Award Ceremonies',
  'Other Gatherings',
];

export function suggestThemeForCategory(category: string): ThemePresetId {
  const c = (category || '').toLowerCase();
  if (c.includes('birth')) return 'birthday';
  if (c.includes('wed') || c.includes('social')) return 'wedding';
  if (c.includes('tech') || c.includes('hack') || c.includes('jtech') || c.includes('comp')) return 'technology';
  if (c.includes('univ') || c.includes('college') || c.includes('student')) return 'university';
  if (c.includes('fest') || c.includes('award') || c.includes('celebrat')) return 'festival';
  if (c.includes('work') || c.includes('boot') || c.includes('train')) return 'workshop';
  return 'conference';
}

export interface ResolvedEventTheme extends EventThemePreset {
  isCustomColor: boolean;
}

export function resolveEventTheme(event?: Partial<Event> | null): ResolvedEventTheme {
  if (!event) {
    return { ...EVENT_THEMES.conference, isCustomColor: false };
  }

  let branding: any = {};
  try {
    branding = event.branding_json ? JSON.parse(event.branding_json) : {};
  } catch {
    branding = {};
  }

  const presetKey: ThemePresetId =
    branding.themePreset && EVENT_THEMES[branding.themePreset as ThemePresetId]
      ? (branding.themePreset as ThemePresetId)
      : suggestThemeForCategory(event.category || '');

  const base = EVENT_THEMES[presetKey];
  const primary = branding.customPrimary || event.theme_color || base.primary;
  const accent = branding.customAccent || event.accent_color || base.accent;
  const headingFont = branding.headingFont || base.headingFont;

  return {
    ...base,
    primary,
    accent,
    headingFont,
    sidebarAccent: primary,
    bannerGradient:
      branding.customPrimary || (event.theme_color && event.theme_color !== base.primary)
        ? `linear-gradient(135deg, ${primary} 0%, ${base.secondary} 55%, ${accent} 100%)`
        : base.bannerGradient,
    isCustomColor: Boolean(branding.customPrimary),
  };
}
