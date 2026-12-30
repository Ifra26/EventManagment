import type { DesignElement, DesignPage, Event, EventBrandKit } from '../../types';
import { resolveEventTheme, getEventMetadata } from '../../lib/themes';

export interface DesignCategoryDef {
  id: string;
  label: string;
  description: string;
  subcategories: string[];
  defaultPresetId: string;
}

export const DESIGN_CATEGORIES: DesignCategoryDef[] = [
  {
    id: 'Event Backdrops',
    label: 'Event Backdrops',
    description: 'Large-format stage, media & photo booth graphics',
    subcategories: [
      'Main Stage Backdrops',
      'Welcome Backdrops',
      'Registration Backdrops',
      'Media Walls',
      'Sponsor Walls',
      'Photo Booth Backdrops',
    ],
    defaultPresetId: 'stage_backdrop',
  },
  {
    id: 'Display Material',
    label: 'Display Material',
    description: 'Standees, flex banners, welcome boards & wayfinding',
    subcategories: [
      'Roll-up Standees',
      'Flex Banners',
      'Welcome Boards',
      'Directional Signage',
      'Exhibition Displays',
    ],
    defaultPresetId: 'rollup_standee',
  },
  {
    id: 'Promotional Material',
    label: 'Promotional Material',
    description: 'Posters, flyers, invitations & social media assets',
    subcategories: [
      'Posters',
      'Flyers',
      'Invitations',
      'Social Media Posts',
      'Instagram Stories',
      'Event Announcements',
    ],
    defaultPresetId: 'instagram_post',
  },
  {
    id: 'Recognition',
    label: 'Recognition',
    description: 'Certificates, awards, shields, trophies, medals & plaques',
    subcategories: [
      'Participation Certificates',
      'Appreciation Certificates',
      'Winner Certificates',
      'Awards',
      'Shields',
      'Trophies',
      'Medals',
      'Plaques',
    ],
    defaultPresetId: 'a4_certificate',
  },
  {
    id: 'Event Stationery',
    label: 'Event Stationery',
    description: 'ID cards, VIP passes, visiting cards, lanyards & table cards',
    subcategories: [
      'ID Cards',
      'Event Passes',
      'VIP Passes',
      'Visiting Cards',
      'Lanyards',
      'Table Cards',
    ],
    defaultPresetId: 'event_pass',
  },
  {
    id: 'Custom Designs',
    label: 'Custom Designs',
    description: 'Create any custom event graphic in px, in, cm, or mm',
    subcategories: ['Custom Design'],
    defaultPresetId: 'custom',
  },
];

export interface DimensionPreset {
  id: string;
  label: string;
  width_px: number;
  height_px: number;
  unit: 'px' | 'in' | 'cm' | 'mm';
  width_value: number;
  height_value: number;
  dpi: number;
  note: string;
}

export const DIMENSION_PRESETS: DimensionPreset[] = [
  { id: 'instagram_post', label: 'Instagram Post', width_px: 1080, height_px: 1080, unit: 'px', width_value: 1080, height_value: 1080, dpi: 72, note: '1:1 Square' },
  { id: 'instagram_story', label: 'Instagram Story', width_px: 1080, height_px: 1920, unit: 'px', width_value: 1080, height_value: 1920, dpi: 72, note: '9:16 Vertical' },
  { id: 'facebook_cover', label: 'Facebook Cover', width_px: 1640, height_px: 624, unit: 'px', width_value: 1640, height_value: 624, dpi: 72, note: 'Wide Header' },
  { id: 'linkedin_banner', label: 'LinkedIn Banner', width_px: 1584, height_px: 396, unit: 'px', width_value: 1584, height_value: 396, dpi: 72, note: '4:1 Profile' },
  { id: 'a4_certificate', label: 'A4 Certificate', width_px: 1754, height_px: 1240, unit: 'mm', width_value: 297, height_value: 210, dpi: 300, note: 'Landscape Print' },
  { id: 'a3_poster', label: 'A3 Poster', width_px: 1240, height_px: 1754, unit: 'mm', width_value: 297, height_value: 420, dpi: 300, note: 'Portrait Print' },
  { id: 'stage_backdrop', label: 'Stage Backdrop', width_px: 1920, height_px: 1080, unit: 'in', width_value: 144, height_value: 81, dpi: 150, note: '16:9 Stage (12×6.75 ft)' },
  { id: 'rollup_standee', label: 'Roll-up Standee', width_px: 800, height_px: 2000, unit: 'in', width_value: 33, height_value: 81, dpi: 150, note: 'Vertical Display' },
  { id: 'flex_banner', label: 'Flex Banner', width_px: 1800, height_px: 600, unit: 'in', width_value: 120, height_value: 40, dpi: 150, note: '3:1 Horizontal' },
  { id: 'event_pass', label: 'ID Card / Event Pass', width_px: 640, height_px: 960, unit: 'mm', width_value: 90, height_value: 135, dpi: 300, note: 'Portrait Badge' },
  { id: 'custom', label: 'Custom Dimensions', width_px: 1200, height_px: 900, unit: 'px', width_value: 1200, height_value: 900, dpi: 300, note: 'Any size' },
];

export function convertToPx(value: number, unit: 'px' | 'in' | 'cm' | 'mm', dpi = 150): number {
  const safe = Math.max(1, Number(value) || 100);
  if (unit === 'px') return Math.round(safe);
  const inches = unit === 'in' ? safe : unit === 'cm' ? safe / 2.54 : safe / 25.4;
  return Math.min(4800, Math.max(100, Math.round(inches * Math.min(dpi, 150))));
}

export function getAiPromptSuggestions(event?: Partial<Event> | null): string[] {
  const theme = resolveEventTheme(event);
  if (theme.id === 'technology' || theme.id === 'sports') {
    return [
      `Create a premium futuristic black and electric blue stage backdrop for ${event?.name || 'an international AI conference'} with subtle cyan neural circuits.`,
      'Design a dark navy keynote speaker announcement graphic with glowing purple geometric waves and clean negative space.',
      'Build a sleek holographic media wall background for a global cloud & software engineering summit.',
    ];
  }
  if (theme.id === 'wedding' || theme.id === 'awards') {
    return [
      'Create an elegant ivory and champagne gold wedding welcome board with delicate floral corner decorations and luxurious space for couple names.',
      'Design a soft blush pink and muted rose reception menu backdrop with fine gold filigree frame.',
      'Generate a romantic sage green and cream botanical wedding invitation background.',
    ];
  }
  if (theme.id === 'birthday') {
    return [
      'Create a colorful pastel birthday backdrop with floating balloons, gentle confetti, and cheerful negative space for the birthday name.',
      'Design a playful pink, lavender, and sky blue photo booth background with soft birthday cake motifs.',
      'Make a bright peach and golden sparkles party invitation background.',
    ];
  }
  return [
    `Create a refined modern event backdrop tailored for ${event?.name || 'an executive corporate summit'} with balanced architectural lines.`,
    'Design a clean high-contrast promotional poster background with subtle brand-colored gradient depth.',
    'Generate a polished certificate border background with sophisticated minimalist accents.',
  ];
}

export const AI_STYLE_OPTIONS = [
  'Futuristic Neon',
  'Luxury Editorial',
  'Minimal Modern',
  'Vibrant Festive',
  'Botanical Floral',
  'Corporate Executive',
  '3D Geometric Abstract',
  'Watercolor Artistic',
];

export interface StudioTemplateDef {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  presetId: string;
  themeTag: 'technology' | 'wedding' | 'birthday' | 'corporate' | 'festival' | 'universal';
  previewBg: string;
  previewAccent: string;
  previewText: string;
  popular?: boolean;
  buildPage: (event?: Partial<Event> | null, kit?: Partial<EventBrandKit> | null) => DesignPage;
}

const uid = () => Math.random().toString(36).slice(2, 10);

function eventCtx(event?: Partial<Event> | null, kit?: Partial<EventBrandKit> | null) {
  const theme = resolveEventTheme(event);
  const meta = getEventMetadata(event);
  return {
    name: event?.name || 'Global AI & Cloud Summit 2026',
    date: event?.start_date || 'October 18, 2026',
    venue: event?.venue || 'Grand Convention Hall',
    organizer: event?.organizer_name || 'XEGVA Events',
    coupleNames: meta.coupleNames || 'Ayesha & Hamza',
    honoreeName: meta.honoreeName || 'Sara Khan',
    logoUrl: kit?.logo_url || event?.logo_url || '',
    primary: kit?.primary_color || theme.primary,
    secondary: kit?.secondary_color || theme.secondary,
    accent: kit?.accent_color || theme.accent,
    bg: kit?.background_color || theme.pageBg,
    headingFont: kit?.heading_font || theme.headingFont,
    bodyFont: kit?.body_font || 'Inter',
    theme,
  };
}

export const STUDIO_TEMPLATES: StudioTemplateDef[] = [
  {
    id: 'tech_stage_backdrop',
    name: 'Futuristic AI Stage Backdrop',
    category: 'Event Backdrops',
    subcategory: 'Main Stage Backdrops',
    presetId: 'stage_backdrop',
    themeTag: 'technology',
    previewBg: 'linear-gradient(135deg, #060918 0%, #171546 55%, #0C4A6E 100%)',
    previewAccent: '#22D3EE',
    previewText: '#FFFFFF',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      const els: DesignElement[] = [
        { id: uid(), type: 'rect', name: 'Left Glow Bar', x: 0, y: 0, width: 22, height: 1080, rotation: 0, opacity: 1, fill: '#22D3EE', brandRole: 'accent' },
        { id: uid(), type: 'rect', name: 'Right Glow Bar', x: 1898, y: 0, width: 22, height: 1080, rotation: 0, opacity: 1, fill: '#8B5CF6', brandRole: 'secondary' },
        { id: uid(), type: 'svg', name: 'Circuit Accent Top', svgKey: 'circuit_corner', x: 1460, y: 20, width: 420, height: 260, rotation: 0, opacity: 0.55, fill: '#22D3EE', brandRole: 'accent' },
        { id: uid(), type: 'svg', name: 'Circuit Accent Bottom', svgKey: 'circuit_corner', x: 40, y: 780, width: 420, height: 260, rotation: 180, opacity: 0.45, fill: '#8B5CF6', brandRole: 'secondary' },
        { id: uid(), type: 'rect', name: 'Glass Card Frame', x: 190, y: 190, width: 1540, height: 700, rotation: 0, opacity: 0.14, fill: '#3B82F6', stroke: '#22D3EE', strokeWidth: 3, borderRadius: 36, brandRole: 'border' },
        { id: uid(), type: 'badge', name: 'Summit Pill', x: 740, y: 255, width: 440, height: 64, rotation: 0, opacity: 1, fill: '#22D3EE', text: 'KEYNOTE MAIN STAGE', fontFamily: "'Space Grotesk', sans-serif", fontSize: 24, fontWeight: '700', textAlign: 'center', stroke: '#070B1A', borderRadius: 32, brandRole: 'accent' },
        { id: uid(), type: 'text', name: 'Event Title', x: 240, y: 365, width: 1440, height: 240, rotation: 0, opacity: 1, fill: '#FFFFFF', text: c.name.toUpperCase(), fontFamily: "'Orbitron', 'Space Grotesk', sans-serif", fontSize: 84, fontWeight: '800', textAlign: 'center', lineHeight: 1.15, letterSpacing: 2, shadow: true, brandRole: 'heading' },
        { id: uid(), type: 'text', name: 'Tagline', x: 340, y: 625, width: 1240, height: 70, rotation: 0, opacity: 0.9, fill: '#BAE6FD', text: 'SHAPING THE FUTURE OF INTELLIGENT SYSTEMS', fontFamily: "'Space Grotesk', sans-serif", fontSize: 30, fontWeight: '600', textAlign: 'center', letterSpacing: 4, brandRole: 'body' },
        { id: uid(), type: 'rect', name: 'Divider Line', x: 760, y: 715, width: 400, height: 5, rotation: 0, opacity: 1, fill: '#8B5CF6', borderRadius: 4, brandRole: 'secondary' },
        { id: uid(), type: 'text', name: 'Date & Venue', x: 320, y: 750, width: 1280, height: 70, rotation: 0, opacity: 0.95, fill: '#E2E8F0', text: `${c.date}   •   ${c.venue}`, fontFamily: "'Inter', sans-serif", fontSize: 32, fontWeight: '600', textAlign: 'center', brandRole: 'body' },
      ];
      if (c.logoUrl) {
        els.push({ id: uid(), type: 'image', name: 'Event Logo', x: 890, y: 70, width: 140, height: 100, rotation: 0, opacity: 1, src: c.logoUrl, objectFit: 'contain' });
      }
      return { id: uid(), name: 'Main Stage Backdrop', backgroundColor: '#070B1A', backgroundGradient: 'linear-gradient(135deg, #060918 0%, #171546 52%, #0C4A6E 100%)', elements: els };
    },
  },
  {
    id: 'wedding_welcome_board',
    name: 'Champagne Floral Welcome Board',
    category: 'Display Material',
    subcategory: 'Welcome Boards',
    presetId: 'a3_poster',
    themeTag: 'wedding',
    previewBg: '#FBF8F3',
    previewAccent: '#B0894F',
    previewText: '#2D241E',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'Wedding Welcome Board',
        backgroundColor: '#FBF8F3',
        elements: [
          { id: uid(), type: 'rect', name: 'Outer Gold Frame', x: 56, y: 56, width: 1128, height: 1642, rotation: 0, opacity: 1, fill: 'transparent', stroke: '#D4AF37', strokeWidth: 6, borderRadius: 20, brandRole: 'border' },
          { id: uid(), type: 'rect', name: 'Inner Fine Border', x: 86, y: 86, width: 1068, height: 1582, rotation: 0, opacity: 0.7, fill: 'transparent', stroke: '#B0894F', strokeWidth: 2, borderRadius: 12, brandRole: 'primary' },
          { id: uid(), type: 'svg', name: 'Floral Top Left', svgKey: 'floral_corner', x: 75, y: 75, width: 290, height: 290, rotation: 0, opacity: 0.85, fill: '#B76E79', brandRole: 'secondary' },
          { id: uid(), type: 'svg', name: 'Floral Bottom Right', svgKey: 'floral_corner', x: 875, y: 1385, width: 290, height: 290, rotation: 180, opacity: 0.85, fill: '#D4AF37', brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Welcome Label', x: 160, y: 380, width: 920, height: 80, rotation: 0, opacity: 1, fill: '#B0894F', text: 'WELCOME TO THE WEDDING OF', fontFamily: "'Inter', sans-serif", fontSize: 28, fontWeight: '600', textAlign: 'center', letterSpacing: 6, brandRole: 'primary' },
          { id: uid(), type: 'text', name: 'Couple Names', x: 120, y: 520, width: 1000, height: 300, rotation: 0, opacity: 1, fill: '#2D241E', text: c.coupleNames, fontFamily: "'Playfair Display', Georgia, serif", fontSize: 124, fontWeight: '700', fontStyle: 'italic', textAlign: 'center', lineHeight: 1.15, brandRole: 'heading' },
          { id: uid(), type: 'rect', name: 'Gold Divider', x: 470, y: 920, width: 300, height: 4, rotation: 0, opacity: 1, fill: '#D4AF37', borderRadius: 4, brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Date Text', x: 160, y: 990, width: 920, height: 80, rotation: 0, opacity: 1, fill: '#5C4A3C', text: c.date.toUpperCase(), fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 50, fontWeight: '700', textAlign: 'center', letterSpacing: 4, brandRole: 'body' },
          { id: uid(), type: 'text', name: 'Venue Text', x: 160, y: 1100, width: 920, height: 110, rotation: 0, opacity: 0.9, fill: '#7C6A5B', text: c.venue, fontFamily: "'Inter', sans-serif", fontSize: 34, fontWeight: '500', textAlign: 'center', lineHeight: 1.4, brandRole: 'body' },
          { id: uid(), type: 'text', name: 'Closing Note', x: 200, y: 1320, width: 840, height: 80, rotation: 0, opacity: 0.8, fill: '#B76E79', text: 'Thank you for celebrating our forever.', fontFamily: "'Playfair Display', Georgia, serif", fontSize: 36, fontStyle: 'italic', textAlign: 'center', brandRole: 'secondary' },
        ],
      };
    },
  },
  {
    id: 'birthday_party_backdrop',
    name: 'Pastel Confetti Birthday Backdrop',
    category: 'Event Backdrops',
    subcategory: 'Photo Booth Backdrops',
    presetId: 'instagram_post',
    themeTag: 'birthday',
    previewBg: 'linear-gradient(135deg, #FCE7F3 0%, #F3E8FF 50%, #E0F2FE 100%)',
    previewAccent: '#EC4899',
    previewText: '#3B0764',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'Birthday Celebration Poster',
        backgroundColor: '#FFF7FB',
        backgroundGradient: 'linear-gradient(135deg, #FCE7F3 0%, #F3E8FF 52%, #E0F2FE 100%)',
        elements: [
          { id: uid(), type: 'circle', name: 'Pastel Orb 1', x: -80, y: -80, width: 320, height: 320, rotation: 0, opacity: 0.35, fill: '#F472B6', brandRole: 'primary' },
          { id: uid(), type: 'circle', name: 'Pastel Orb 2', x: 840, y: 800, width: 340, height: 340, rotation: 0, opacity: 0.32, fill: '#38BDF8', brandRole: 'accent' },
          { id: uid(), type: 'svg', name: 'Balloons Left', svgKey: 'balloon_pair', x: 35, y: 120, width: 200, height: 340, rotation: -8, opacity: 0.9, fill: '#EC4899', brandRole: 'primary' },
          { id: uid(), type: 'svg', name: 'Balloons Right', svgKey: 'balloon_pair', x: 855, y: 110, width: 200, height: 340, rotation: 10, opacity: 0.9, fill: '#A855F7', brandRole: 'secondary' },
          { id: uid(), type: 'svg', name: 'Confetti Scatter', svgKey: 'confetti_cluster', x: 180, y: 40, width: 720, height: 220, rotation: 0, opacity: 0.85, fill: '#FB923C', brandRole: 'accent' },
          { id: uid(), type: 'rect', name: 'Center Card', x: 130, y: 240, width: 820, height: 610, rotation: 0, opacity: 0.92, fill: '#FFFFFF', stroke: '#F9A8D4', strokeWidth: 5, borderRadius: 48, shadow: true, brandRole: 'border' },
          { id: uid(), type: 'badge', name: 'Party Badge', x: 340, y: 295, width: 400, height: 58, rotation: 0, opacity: 1, fill: '#EC4899', text: "YOU'RE INVITED!", fontFamily: "'Fredoka', sans-serif", fontSize: 26, fontWeight: '700', textAlign: 'center', borderRadius: 30, brandRole: 'primary' },
          { id: uid(), type: 'text', name: 'Happy Birthday', x: 170, y: 390, width: 740, height: 110, rotation: 0, opacity: 1, fill: '#A855F7', text: 'Happy Birthday', fontFamily: "'Fredoka', sans-serif", fontSize: 78, fontWeight: '700', textAlign: 'center', brandRole: 'secondary' },
          { id: uid(), type: 'text', name: 'Honoree Name', x: 160, y: 505, width: 760, height: 120, rotation: 0, opacity: 1, fill: '#3B0764', text: c.honoreeName, fontFamily: "'Playfair Display', Georgia, serif", fontSize: 82, fontWeight: '700', fontStyle: 'italic', textAlign: 'center', brandRole: 'heading' },
          { id: uid(), type: 'text', name: 'Event Meta', x: 180, y: 660, width: 720, height: 120, rotation: 0, opacity: 1, fill: '#6B21A8', text: `${c.date}\n${c.venue}`, fontFamily: "'Poppins', sans-serif", fontSize: 30, fontWeight: '600', textAlign: 'center', lineHeight: 1.45, brandRole: 'body' },
        ],
      };
    },
  },
  {
    id: 'official_certificate_a4',
    name: 'Executive Gold Certificate (A4)',
    category: 'Recognition',
    subcategory: 'Participation Certificates',
    presetId: 'a4_certificate',
    themeTag: 'universal',
    previewBg: '#FFFFFF',
    previewAccent: '#D4AF37',
    previewText: '#17172B',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'Certificate Page 1',
        backgroundColor: '#FFFFFF',
        elements: [
          { id: uid(), type: 'rect', name: 'Outer Border', x: 48, y: 48, width: 1658, height: 1144, rotation: 0, opacity: 1, fill: 'transparent', stroke: c.primary, strokeWidth: 10, borderRadius: 8, brandRole: 'primary' },
          { id: uid(), type: 'rect', name: 'Gold Inner Frame', x: 74, y: 74, width: 1606, height: 1092, rotation: 0, opacity: 1, fill: 'transparent', stroke: '#D4AF37', strokeWidth: 4, borderRadius: 4, brandRole: 'accent' },
          { id: uid(), type: 'svg', name: 'Award Crest', svgKey: 'laurel_crest', x: 787, y: 120, width: 180, height: 140, rotation: 0, opacity: 0.95, fill: '#D4AF37', brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Event Header', x: 200, y: 270, width: 1354, height: 54, rotation: 0, opacity: 0.85, fill: '#64748B', text: c.name.toUpperCase(), fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 28, fontWeight: '700', textAlign: 'center', letterSpacing: 5, brandRole: 'body' },
          { id: uid(), type: 'text', name: 'Cert Title', x: 180, y: 345, width: 1394, height: 115, rotation: 0, opacity: 1, fill: c.primary, text: 'Certificate of Participation', fontFamily: "'Playfair Display', Georgia, serif", fontSize: 84, fontWeight: '700', textAlign: 'center', brandRole: 'heading' },
          { id: uid(), type: 'text', name: 'Presented To', x: 250, y: 475, width: 1254, height: 50, rotation: 0, opacity: 0.9, fill: '#B0894F', text: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO', fontFamily: "'Inter', sans-serif", fontSize: 24, fontWeight: '700', textAlign: 'center', letterSpacing: 4, brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Recipient Name', x: 220, y: 555, width: 1314, height: 120, rotation: 0, opacity: 1, fill: '#17172B', text: 'Recipient Full Name', fontFamily: "'Playfair Display', Georgia, serif", fontSize: 86, fontWeight: '700', fontStyle: 'italic', textAlign: 'center', brandRole: 'heading' },
          { id: uid(), type: 'rect', name: 'Name Underline', x: 520, y: 690, width: 714, height: 4, rotation: 0, opacity: 1, fill: '#D4AF37', brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Body Citation', x: 260, y: 730, width: 1234, height: 120, rotation: 0, opacity: 0.9, fill: '#334155', text: `in recognition of active participation and valuable contribution during ${c.name}, held on ${c.date} at ${c.venue}.`, fontFamily: "'Inter', sans-serif", fontSize: 30, fontWeight: '400', textAlign: 'center', lineHeight: 1.5, brandRole: 'body' },
          { id: uid(), type: 'rect', name: 'Date Line', x: 220, y: 1015, width: 320, height: 2, rotation: 0, opacity: 1, fill: '#94A3B8' },
          { id: uid(), type: 'text', name: 'Date Label', x: 220, y: 1030, width: 320, height: 46, rotation: 0, opacity: 1, fill: '#475569', text: c.date, fontFamily: "'Inter', sans-serif", fontSize: 24, fontWeight: '600', textAlign: 'center' },
          { id: uid(), type: 'rect', name: 'Sign Line', x: 1214, y: 1015, width: 320, height: 2, rotation: 0, opacity: 1, fill: '#94A3B8' },
          { id: uid(), type: 'text', name: 'Sign Label', x: 1180, y: 1030, width: 390, height: 46, rotation: 0, opacity: 1, fill: '#17172B', text: `${c.organizer} — Lead Organizer`, fontFamily: "'Inter', sans-serif", fontSize: 22, fontWeight: '700', textAlign: 'center' },
        ],
      };
    },
  },
  {
    id: 'corporate_rollup_standee',
    name: 'Executive Roll-up Standee',
    category: 'Display Material',
    subcategory: 'Roll-up Standees',
    presetId: 'rollup_standee',
    themeTag: 'corporate',
    previewBg: 'linear-gradient(180deg, #0F172A 0%, #1E3A5F 42%, #F8FAFC 42%)',
    previewAccent: '#0284C7',
    previewText: '#FFFFFF',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'Roll-up Standee',
        backgroundColor: '#FFFFFF',
        elements: [
          { id: uid(), type: 'rect', name: 'Top Navy Band', x: 0, y: 0, width: 800, height: 760, rotation: 0, opacity: 1, fill: '#1E3A5F', brandRole: 'primary' },
          { id: uid(), type: 'rect', name: 'Accent Diagonal Stripe', x: 0, y: 745, width: 800, height: 32, rotation: 0, opacity: 1, fill: '#0284C7', brandRole: 'accent' },
          { id: uid(), type: 'badge', name: 'Top Tag', x: 180, y: 120, width: 440, height: 58, rotation: 0, opacity: 1, fill: '#0284C7', text: 'EXECUTIVE CONFERENCE', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 22, fontWeight: '700', textAlign: 'center', borderRadius: 30, brandRole: 'accent' },
          { id: uid(), type: 'text', name: 'Title', x: 60, y: 240, width: 680, height: 280, rotation: 0, opacity: 1, fill: '#FFFFFF', text: c.name, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 66, fontWeight: '800', textAlign: 'center', lineHeight: 1.15, brandRole: 'heading' },
          { id: uid(), type: 'text', name: 'Subtitle', x: 80, y: 580, width: 640, height: 80, rotation: 0, opacity: 0.85, fill: '#CBD5E1', text: 'INSPIRE • CONNECT • LEAD', fontFamily: "'Inter', sans-serif", fontSize: 26, fontWeight: '600', textAlign: 'center', letterSpacing: 6, brandRole: 'body' },
          { id: uid(), type: 'text', name: 'Highlights', x: 80, y: 920, width: 640, height: 280, rotation: 0, opacity: 1, fill: '#0F172A', text: '• Keynote Leadership Panels\n• Industry Networking Lounge\n• Live Innovation Showcase\n• Certified Workshops', fontFamily: "'Inter', sans-serif", fontSize: 34, fontWeight: '600', textAlign: 'left', lineHeight: 1.75, brandRole: 'body' },
          { id: uid(), type: 'rect', name: 'Footer Info Box', x: 60, y: 1480, width: 680, height: 240, rotation: 0, opacity: 1, fill: '#F1F5F9', stroke: '#CBD5E1', strokeWidth: 3, borderRadius: 24 },
          { id: uid(), type: 'text', name: 'Date & Venue', x: 90, y: 1530, width: 620, height: 150, rotation: 0, opacity: 1, fill: '#1E3A5F', text: `${c.date}\n${c.venue}`, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 36, fontWeight: '700', textAlign: 'center', lineHeight: 1.45, brandRole: 'primary' },
          { id: uid(), type: 'rect', name: 'Bottom Bar', x: 0, y: 1920, width: 800, height: 80, rotation: 0, opacity: 1, fill: '#0F172A', brandRole: 'secondary' },
          { id: uid(), type: 'text', name: 'Organizer Footer', x: 40, y: 1940, width: 720, height: 42, rotation: 0, opacity: 0.9, fill: '#FFFFFF', text: `Hosted by ${c.organizer}  •  Powered by XEGVA`, fontFamily: "'Inter', sans-serif", fontSize: 22, fontWeight: '600', textAlign: 'center' },
        ],
      };
    },
  },
  {
    id: 'vip_event_pass',
    name: 'Modern VIP Event Pass',
    category: 'Event Stationery',
    subcategory: 'VIP Passes',
    presetId: 'event_pass',
    themeTag: 'universal',
    previewBg: 'linear-gradient(135deg, #17172B 0%, #6254E8 60%, #8B5CF6 100%)',
    previewAccent: '#38BDF8',
    previewText: '#FFFFFF',
    popular: true,
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'VIP Pass Front',
        backgroundColor: '#FFFFFF',
        elements: [
          { id: uid(), type: 'rect', name: 'Top Header', x: 0, y: 0, width: 640, height: 280, rotation: 0, opacity: 1, fill: c.primary, brandRole: 'primary' },
          { id: uid(), type: 'circle', name: 'Lanyard Slot Cutout', x: 265, y: 24, width: 110, height: 26, rotation: 0, opacity: 0.85, fill: '#FFFFFF', borderRadius: 20 },
          { id: uid(), type: 'text', name: 'Event Name', x: 40, y: 86, width: 560, height: 110, rotation: 0, opacity: 1, fill: '#FFFFFF', text: c.name, fontFamily: c.headingFont, fontSize: 40, fontWeight: '800', textAlign: 'center', lineHeight: 1.15, brandRole: 'heading' },
          { id: uid(), type: 'text', name: 'Event Date', x: 40, y: 215, width: 560, height: 38, rotation: 0, opacity: 0.9, fill: '#EEEAFE', text: `${c.date} • ${c.venue}`, fontFamily: "'Inter', sans-serif", fontSize: 19, fontWeight: '500', textAlign: 'center' },
          { id: uid(), type: 'circle', name: 'Avatar Frame', x: 225, y: 315, width: 190, height: 190, rotation: 0, opacity: 1, fill: '#F1F5F9', stroke: c.primary, strokeWidth: 8, brandRole: 'primary' },
          { id: uid(), type: 'text', name: 'Holder Name', x: 40, y: 540, width: 560, height: 70, rotation: 0, opacity: 1, fill: '#17172B', text: 'Alex Rivera', fontFamily: c.headingFont, fontSize: 48, fontWeight: '800', textAlign: 'center', brandRole: 'heading' },
          { id: uid(), type: 'text', name: 'Holder Role', x: 40, y: 615, width: 560, height: 42, rotation: 0, opacity: 0.75, fill: '#475569', text: 'Keynote Speaker • Cloud Labs', fontFamily: "'Inter', sans-serif", fontSize: 22, fontWeight: '500', textAlign: 'center' },
          { id: uid(), type: 'badge', name: 'VIP Pill', x: 185, y: 685, width: 270, height: 58, rotation: 0, opacity: 1, fill: c.secondary, text: 'VIP ALL ACCESS', fontFamily: "'Space Grotesk', sans-serif", fontSize: 22, fontWeight: '700', textAlign: 'center', borderRadius: 30, brandRole: 'secondary' },
          { id: uid(), type: 'rect', name: 'Footer Strip', x: 0, y: 880, width: 640, height: 80, rotation: 0, opacity: 1, fill: '#17172B' },
          { id: uid(), type: 'text', name: 'Pass Brand', x: 40, y: 904, width: 560, height: 34, rotation: 0, opacity: 0.9, fill: '#FFFFFF', text: 'XEGVA VERIFIED EVENT PASS', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 18, fontWeight: '700', textAlign: 'center', letterSpacing: 4 },
        ],
      };
    },
  },
  {
    id: 'social_story_promo',
    name: 'Instagram Story Announcement',
    category: 'Promotional Material',
    subcategory: 'Instagram Stories',
    presetId: 'instagram_story',
    themeTag: 'festival',
    previewBg: 'linear-gradient(135deg, #6254E8 0%, #DB2777 55%, #EA580C 100%)',
    previewAccent: '#FDE047',
    previewText: '#FFFFFF',
    buildPage: (event, kit) => {
      const c = eventCtx(event, kit);
      return {
        id: uid(),
        name: 'Story Slide',
        backgroundColor: '#17172B',
        backgroundGradient: `linear-gradient(155deg, ${c.primary} 0%, ${c.secondary} 58%, ${c.accent} 100%)`,
        elements: [
          { id: uid(), type: 'svg', name: 'Decorative Geometry', svgKey: 'geometric_accent', x: 0, y: 0, width: 1080, height: 420, rotation: 0, opacity: 0.25, fill: '#FFFFFF' },
          { id: uid(), type: 'badge', name: 'Live Now', x: 310, y: 260, width: 460, height: 70, rotation: 0, opacity: 1, fill: '#FFFFFF', text: 'SAVE THE DATE', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 28, fontWeight: '800', textAlign: 'center', stroke: '#17172B', borderRadius: 36 },
          { id: uid(), type: 'text', name: 'Headline', x: 90, y: 460, width: 900, height: 380, rotation: 0, opacity: 1, fill: '#FFFFFF', text: c.name, fontFamily: c.headingFont, fontSize: 98, fontWeight: '800', textAlign: 'center', lineHeight: 1.12, shadow: true, brandRole: 'heading' },
          { id: uid(), type: 'rect', name: 'Info Glass Box', x: 110, y: 1060, width: 860, height: 280, rotation: 0, opacity: 0.2, fill: '#000000', stroke: '#FFFFFF', strokeWidth: 3, borderRadius: 36 },
          { id: uid(), type: 'text', name: 'Details', x: 150, y: 1125, width: 780, height: 160, rotation: 0, opacity: 1, fill: '#FFFFFF', text: `${c.date}\n${c.venue}`, fontFamily: "'Inter', sans-serif", fontSize: 42, fontWeight: '700', textAlign: 'center', lineHeight: 1.5, brandRole: 'body' },
          { id: uid(), type: 'badge', name: 'CTA Pill', x: 250, y: 1540, width: 580, height: 96, rotation: 0, opacity: 1, fill: '#17172B', text: 'REGISTER NOW →', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 32, fontWeight: '800', textAlign: 'center', borderRadius: 48 },
        ],
      };
    },
  },
];
