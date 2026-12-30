import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Search,
  Wand2,
  Star,
  Copy,
  Trash2,
  Archive,
  Edit3,
  FolderOpen,
  LayoutTemplate,
  Palette,
  AlertCircle,
  CheckCircle2,
  Settings,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SMART_COLOR_THEMES, resolveEventTheme } from '../lib/themes';
import {
  AI_STYLE_OPTIONS,
  DESIGN_CATEGORIES,
  DIMENSION_PRESETS,
  STUDIO_TEMPLATES,
  convertToPx,
  getAiPromptSuggestions,
  type StudioTemplateDef,
} from '../components/design-studio/catalog';
import { CanvasEditor } from '../components/design-studio/CanvasEditor';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type {
  AIStatus,
  DesignPage,
  DesignRecord,
  DesignVersion,
  Event,
  EventBrandKit,
} from '../types';

const uid = () => Math.random().toString(36).slice(2, 10);

interface EditorSession {
  designId?: string | null;
  title: string;
  category: string;
  subcategory: string;
  presetId: string;
  widthPx: number;
  heightPx: number;
  unit: 'px' | 'in' | 'cm' | 'mm';
  widthVal: number;
  heightVal: number;
  dpi: number;
  pages: DesignPage[];
  colorThemeId?: string;
  isAiGenerated?: boolean;
  aiPrompt?: string;
  versions?: DesignVersion[];
}

export function DesignStudioPage() {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { events } = useAuth();

  const [selectedEventId, setSelectedEventId] = useState<string>(eventId || '');
  const activeEvent: Event | null = useMemo(
    () => events.find((e) => e.id === (eventId || selectedEventId)) || null,
    [events, eventId, selectedEventId]
  );
  const theme = resolveEventTheme(activeEvent);

  const [brandKit, setBrandKit] = useState<EventBrandKit | null>(null);
  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [tab, setTab] = useState<'home' | 'templates' | 'my-designs' | 'ai'>('home');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [designFilter, setDesignFilter] = useState<'Recent' | 'All' | 'Saved' | 'Draft' | 'AI' | 'Favorites' | 'Archived'>('Recent');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DesignRecord | null>(null);
  const [renameTarget, setRenameTarget] = useState<DesignRecord | null>(null);
  const [renameText, setRenameText] = useState('');

  // New design dialog
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    title: '',
    category: 'Promotional Material',
    subcategory: 'Posters',
    presetId: 'instagram_post',
    unit: 'px' as 'px' | 'in' | 'cm' | 'mm',
    widthVal: 1080,
    heightVal: 1080,
    dpi: 300,
  });

  // AI Generator state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiStyle, setAiStyle] = useState(AI_STYLE_OPTIONS[0]);
  const [aiColorTheme, setAiColorTheme] = useState(SMART_COLOR_THEMES[0].name);
  const [aiPresetId, setAiPresetId] = useState('stage_backdrop');
  const [aiVariations, setAiVariations] = useState(1);
  const [aiIncludeEvent, setAiIncludeEvent] = useState(true);
  const [aiRefUrl, setAiRefUrl] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiEnhancing, setAiEnhancing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNotice, setAiNotice] = useState('');
  const [aiResults, setAiResults] = useState<Array<{ url: string; assetId: string }>>([]);

  // Active editor session
  const [session, setSession] = useState<EditorSession | null>(null);

  const loadDesigns = async () => {
    const params = new URLSearchParams();
    if (eventId) params.set('eventId', eventId);
    const res = await apiFetch<{ designs: DesignRecord[] }>(`/api/designs?${params.toString()}`);
    setDesigns(res.designs || []);
  };

  useEffect(() => {
    loadDesigns().catch(() => {});
    apiFetch<AIStatus>('/api/ai/status').then(setAiStatus).catch(() => {});
  }, [eventId]);

  useEffect(() => {
    const eid = eventId || selectedEventId;
    if (!eid) {
      setBrandKit(null);
      return;
    }
    apiFetch<{ brandKit: EventBrandKit }>(`/api/events/${eid}/brand-kit`)
      .then((r) => setBrandKit(r.brandKit))
      .catch(() => setBrandKit(null));
  }, [eventId, selectedEventId]);

  // Honor ?preset= shortcut from EventWorkspacePage
  useEffect(() => {
    const presetParam = searchParams.get('preset');
    if (presetParam) {
      const catMatch = DESIGN_CATEGORIES.find((c) => c.subcategories.includes(presetParam));
      setNewForm((p) => ({
        ...p,
        title: `${activeEvent ? activeEvent.name + ' — ' : ''}${presetParam}`,
        category: catMatch?.id || 'Promotional Material',
        subcategory: presetParam,
        presetId: catMatch?.defaultPresetId || 'instagram_post',
      }));
      setNewModalOpen(true);
    }
  }, [searchParams, activeEvent?.name]);

  const startFromTemplate = (tpl: StudioTemplateDef) => {
    const dim = DIMENSION_PRESETS.find((d) => d.id === tpl.presetId) || DIMENSION_PRESETS[0];
    const page = tpl.buildPage(activeEvent, brandKit);
    setSession({
      designId: null,
      title: activeEvent ? `${activeEvent.name} — ${tpl.subcategory}` : tpl.name,
      category: tpl.category,
      subcategory: tpl.subcategory,
      presetId: dim.id,
      widthPx: dim.width_px,
      heightPx: dim.height_px,
      unit: dim.unit,
      widthVal: dim.width_value,
      heightVal: dim.height_value,
      dpi: dim.dpi,
      pages: [page],
    });
  };

  const openSavedDesign = async (rec: DesignRecord) => {
    const res = await apiFetch<{ design: DesignRecord; versions: DesignVersion[] }>(`/api/designs/${rec.id}`);
    const d = res.design;
    let parsedPages: DesignPage[] = [];
    try {
      parsedPages = JSON.parse(d.canvas_pages_json || '[]');
    } catch {
      parsedPages = [];
    }
    setSession({
      designId: d.id,
      title: d.title,
      category: d.category,
      subcategory: d.subcategory,
      presetId: d.dimension_preset,
      widthPx: d.width_px,
      heightPx: d.height_px,
      unit: d.unit,
      widthVal: d.width_value,
      heightVal: d.height_value,
      dpi: d.dpi,
      pages: parsedPages.length > 0 ? parsedPages : [{ id: uid(), name: 'Page 1', backgroundColor: '#FFFFFF', elements: [] }],
      colorThemeId: d.color_theme_id,
      isAiGenerated: Boolean(d.is_ai_generated),
      aiPrompt: d.ai_prompt,
      versions: res.versions || [],
    });
  };

  const createBlankDesign = () => {
    const dim = DIMENSION_PRESETS.find((d) => d.id === newForm.presetId) || DIMENSION_PRESETS[0];
    const wPx = newForm.presetId === 'custom' ? convertToPx(newForm.widthVal, newForm.unit, newForm.dpi) : dim.width_px;
    const hPx = newForm.presetId === 'custom' ? convertToPx(newForm.heightVal, newForm.unit, newForm.dpi) : dim.height_px;
    setNewModalOpen(false);
    setSession({
      designId: null,
      title: newForm.title.trim() || `${newForm.subcategory} Design`,
      category: newForm.category,
      subcategory: newForm.subcategory,
      presetId: newForm.presetId,
      widthPx: wPx,
      heightPx: hPx,
      unit: newForm.presetId === 'custom' ? newForm.unit : dim.unit,
      widthVal: newForm.presetId === 'custom' ? newForm.widthVal : dim.width_value,
      heightVal: newForm.presetId === 'custom' ? newForm.heightVal : dim.height_value,
      dpi: newForm.dpi,
      pages: [
        {
          id: uid(),
          name: 'Page 1',
          backgroundColor: brandKit?.background_color || '#FFFFFF',
          elements: [
            {
              id: uid(),
              type: 'text',
              name: 'Event Title',
              x: Math.round(wPx * 0.1),
              y: Math.round(hPx * 0.35),
              width: Math.round(wPx * 0.8),
              height: Math.round(hPx * 0.2),
              rotation: 0,
              opacity: 1,
              fill: brandKit?.primary_color || '#17172B',
              text: activeEvent?.name || 'Your Design Title',
              fontFamily: brandKit?.heading_font || "'Plus Jakarta Sans', sans-serif",
              fontSize: Math.max(36, Math.round(Math.min(wPx, hPx) * 0.08)),
              fontWeight: '800',
              textAlign: 'center',
              brandRole: 'heading',
            },
            {
              id: uid(),
              type: 'text',
              name: 'Subtitle',
              x: Math.round(wPx * 0.15),
              y: Math.round(hPx * 0.56),
              width: Math.round(wPx * 0.7),
              height: 80,
              rotation: 0,
              opacity: 0.85,
              fill: '#475569',
              text: activeEvent ? `${activeEvent.start_date} • ${activeEvent.venue}` : 'Double-click any text to edit',
              fontFamily: brandKit?.body_font || 'Inter',
              fontSize: Math.max(20, Math.round(Math.min(wPx, hPx) * 0.032)),
              fontWeight: '600',
              textAlign: 'center',
              brandRole: 'body',
            },
          ],
        },
      ],
    });
  };

  const handleEnhancePrompt = async () => {
    if (!aiPrompt.trim()) return;
    setAiEnhancing(true);
    setAiError('');
    setAiNotice('');
    try {
      const res = await apiFetch<{ enhancedPrompt: string; mode: string; note?: string }>('/api/ai/enhance-prompt', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt,
          style: aiStyle,
          colorTheme: aiColorTheme,
          subcategory: DIMENSION_PRESETS.find((d) => d.id === aiPresetId)?.label,
          eventContext: activeEvent
            ? { name: activeEvent.name, category: activeEvent.category, start_date: activeEvent.start_date, venue: activeEvent.venue }
            : undefined,
        }),
      });
      setAiPrompt(res.enhancedPrompt);
      setAiNotice(res.mode === 'ai_provider' ? 'Prompt enhanced by your configured AI model.' : res.note || 'Applied event-aware structured prompt enhancement.');
    } catch (e: any) {
      setAiError(e.message);
    } finally {
      setAiEnhancing(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) {
      setAiError('Describe what you want to design first.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    setAiNotice('');
    try {
      const dim = DIMENSION_PRESETS.find((d) => d.id === aiPresetId) || DIMENSION_PRESETS[0];
      const res = await apiFetch<{ images: Array<{ url: string; assetId: string }>; provider: string }>('/api/ai/generate-image', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt,
          style: aiStyle,
          colorTheme: aiColorTheme,
          width_px: dim.width_px,
          height_px: dim.height_px,
          event_id: activeEvent?.id || null,
          variations: aiVariations,
          includeEventInfo: aiIncludeEvent,
          eventContext: activeEvent
            ? { name: activeEvent.name, category: activeEvent.category, venue: activeEvent.venue }
            : undefined,
        }),
      });
      setAiResults(res.images || []);
      setAiNotice(`Generated ${res.images.length} image(s) via ${res.provider}. Click "Open in Editor" to add editable titles, logos & shapes on top.`);
    } catch (e: any) {
      setAiError(e.message);
    } finally {
      setAiLoading(false);
    }
  };

  const openAiImageInEditor = (imgUrl: string) => {
    const dim = DIMENSION_PRESETS.find((d) => d.id === aiPresetId) || DIMENSION_PRESETS[0];
    const els = [];
    if (aiIncludeEvent && activeEvent) {
      els.push(
        {
          id: uid(),
          type: 'text' as const,
          name: 'Editable Event Title',
          x: Math.round(dim.width_px * 0.1),
          y: Math.round(dim.height_px * 0.34),
          width: Math.round(dim.width_px * 0.8),
          height: Math.round(dim.height_px * 0.22),
          rotation: 0,
          opacity: 1,
          fill: '#FFFFFF',
          text: activeEvent.name,
          fontFamily: brandKit?.heading_font || theme.headingFont,
          fontSize: Math.round(Math.min(dim.width_px, dim.height_px) * 0.08),
          fontWeight: '800' as const,
          textAlign: 'center' as const,
          shadow: true,
          brandRole: 'heading' as const,
        },
        {
          id: uid(),
          type: 'text' as const,
          name: 'Editable Date & Venue',
          x: Math.round(dim.width_px * 0.15),
          y: Math.round(dim.height_px * 0.6),
          width: Math.round(dim.width_px * 0.7),
          height: 80,
          rotation: 0,
          opacity: 0.95,
          fill: '#F1F5F9',
          text: `${activeEvent.start_date} • ${activeEvent.venue}`,
          fontFamily: "'Inter', sans-serif",
          fontSize: Math.round(Math.min(dim.width_px, dim.height_px) * 0.03),
          fontWeight: '600' as const,
          textAlign: 'center' as const,
          shadow: true,
          brandRole: 'body' as const,
        }
      );
      if (brandKit?.logo_url || activeEvent.logo_url) {
        els.push({
          id: uid(),
          type: 'image' as const,
          name: 'Event Logo',
          x: Math.round(dim.width_px / 2 - 70),
          y: Math.round(dim.height_px * 0.12),
          width: 140,
          height: 110,
          rotation: 0,
          opacity: 1,
          src: brandKit?.logo_url || activeEvent.logo_url,
          objectFit: 'contain' as const,
        });
      }
    }
    setSession({
      designId: null,
      title: `AI — ${activeEvent?.name || dim.label}`,
      category: 'Promotional Material',
      subcategory: dim.label,
      presetId: dim.id,
      widthPx: dim.width_px,
      heightPx: dim.height_px,
      unit: dim.unit,
      widthVal: dim.width_value,
      heightVal: dim.height_value,
      dpi: dim.dpi,
      isAiGenerated: true,
      aiPrompt,
      pages: [{ id: uid(), name: 'AI Design Page 1', backgroundColor: '#0F172A', backgroundImage: imgUrl, backgroundOpacity: 1, elements: els }],
    });
  };

  if (session) {
    return (
      <CanvasEditor
        designId={session.designId}
        initialTitle={session.title}
        initialCategory={session.category}
        initialSubcategory={session.subcategory}
        initialPresetId={session.presetId}
        initialWidthPx={session.widthPx}
        initialHeightPx={session.heightPx}
        initialUnit={session.unit}
        initialWidthVal={session.widthVal}
        initialHeightVal={session.heightVal}
        initialDpi={session.dpi}
        initialPages={session.pages}
        initialColorThemeId={session.colorThemeId}
        initialIsAiGenerated={session.isAiGenerated}
        initialAiPrompt={session.aiPrompt}
        initialVersions={session.versions}
        event={activeEvent}
        brandKit={brandKit}
        onBack={() => {
          setSession(null);
          loadDesigns().catch(() => {});
        }}
        onSaved={() => {
          loadDesigns().catch(() => {});
        }}
      />
    );
  }

  const filteredTemplates = STUDIO_TEMPLATES.filter((t) => {
    const matchCat = categoryFilter === 'All' || t.category === categoryFilter;
    const q = search.toLowerCase();
    const matchQ = !q || `${t.name} ${t.category} ${t.subcategory} ${t.themeTag}`.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const filteredDesigns = designs.filter((d) => {
    if (designFilter === 'Recent' && d.status === 'Archived') return false;
    if (designFilter === 'Saved' && d.status !== 'Saved') return false;
    if (designFilter === 'Draft' && d.status !== 'Draft') return false;
    if (designFilter === 'Archived' && d.status !== 'Archived') return false;
    if (designFilter === 'AI' && !d.is_ai_generated) return false;
    if (designFilter === 'Favorites' && !d.is_favorite) return false;
    const q = search.toLowerCase();
    return !q || `${d.title} ${d.category} ${d.subcategory}`.toLowerCase().includes(q);
  });

  const promptSuggestions = getAiPromptSuggestions(activeEvent);

  return (
    <div className="space-y-6">
      {/* STUDIO HERO */}
      <div className="rounded-3xl bg-mesh-hero p-6 sm:p-8 text-white shadow-xl border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/20 px-3 py-1 text-[11px] font-bold text-[#EEEAFE]">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> XEGVA Creative Design Studio
            {activeEvent && <span className="text-white/70">• Synced to {activeEvent.name}</span>}
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Design backdrops, certificates, passes & event visuals.
          </h1>
          <p className="text-sm text-slate-300">
            Editable multi-page canvas, smart Brand Kit syncing, event-aware templates, and optional live AI image generation — all inside one studio.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          {!eventId && events.length > 0 && (
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="rounded-xl bg-white/10 border border-white/20 px-3 py-2.5 text-xs font-semibold text-white"
            >
              <option value="" className="text-slate-900">No Event Context</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id} className="text-slate-900">{ev.name}</option>
              ))}
            </select>
          )}
          <button
            onClick={() => setTab('ai')}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/25 transition"
          >
            <Wand2 className="h-4 w-4 text-cyan-300" /> AI Design Generator
          </button>
          <button
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#6254E8]/35 hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Create New Design
          </button>
        </div>
      </div>

      {/* NAV TABS + SEARCH */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit">
          {[
            { id: 'home' as const, label: 'Studio Home' },
            { id: 'templates' as const, label: 'Templates' },
            { id: 'my-designs' as const, label: `My Designs (${designs.length})` },
            { id: 'ai' as const, label: 'AI Generator' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id ? 'bg-[#6254E8] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates or saved designs..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm focus:border-[#6254E8] focus:outline-none"
          />
        </div>
      </div>

      {/* HOME TAB */}
      {tab === 'home' && (
        <div className="space-y-8">
          {/* Design Categories */}
          <div>
            <h2 className="text-base font-extrabold text-[#17172B] mb-3">Design Categories</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {DESIGN_CATEGORIES.map((cat) => (
                <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#6254E8]/50 hover:shadow-md transition space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-[#17172B]">{cat.label}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>
                    </div>
                    <button
                      onClick={() => { setCategoryFilter(cat.id); setTab('templates'); }}
                      className="text-[11px] font-bold text-[#6254E8] hover:underline shrink-0"
                    >
                      Browse →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.subcategories.map((sub) => (
                      <button
                        key={sub}
                        onClick={() => {
                          setNewForm({
                            title: activeEvent ? `${activeEvent.name} — ${sub}` : sub,
                            category: cat.id,
                            subcategory: sub,
                            presetId: cat.defaultPresetId,
                            unit: 'px',
                            widthVal: 1080,
                            heightVal: 1080,
                            dpi: 300,
                          });
                          setNewModalOpen(true);
                        }}
                        className="rounded-lg bg-[#F8F8FC] border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-[#EEEAFE] hover:text-[#6254E8] hover:border-[#6254E8]/30 transition"
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Popular Templates */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-extrabold text-[#17172B]">Popular Editable Templates</h2>
              <button onClick={() => setTab('templates')} className="text-xs font-bold text-[#6254E8] hover:underline">
                View All Templates →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {STUDIO_TEMPLATES.slice(0, 6).map((tpl) => (
                <div
                  key={tpl.id}
                  onClick={() => startFromTemplate(tpl)}
                  className="group cursor-pointer rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#6254E8] hover:shadow-lg transition"
                >
                  <div className="h-36 p-4 flex flex-col justify-between relative" style={{ background: tpl.previewBg }}>
                    <span className="self-start rounded-full bg-black/30 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                      {tpl.themeTag}
                    </span>
                    <div style={{ color: tpl.previewText }}>
                      <p className="text-lg font-extrabold leading-tight line-clamp-2">{tpl.name}</p>
                      <p className="text-[11px] opacity-80 mt-0.5">{tpl.subcategory}</p>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">{tpl.category}</span>
                    <span className="font-bold text-[#6254E8] group-hover:translate-x-0.5 transition">Edit Template →</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recently Edited */}
          {designs.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-extrabold text-[#17172B]">Recently Edited</h2>
                <button onClick={() => setTab('my-designs')} className="text-xs font-bold text-[#6254E8] hover:underline">
                  Manage All Designs →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {designs.slice(0, 4).map((d) => (
                  <button
                    key={d.id}
                    onClick={() => openSavedDesign(d)}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#6254E8] text-left transition"
                  >
                    <div className="h-32 bg-slate-100 flex items-center justify-center overflow-hidden">
                      {d.thumbnail_data_url ? (
                        <img src={d.thumbnail_data_url} alt={d.title} className="w-full h-full object-contain" />
                      ) : (
                        <LayoutTemplate className="h-8 w-8 text-slate-300" />
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-bold text-[#17172B] truncate">{d.title}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{d.subcategory} • {d.status}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TEMPLATES TAB */}
      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {['All', ...DESIGN_CATEGORIES.map((c) => c.id)].map((c) => (
              <button
                key={c}
                onClick={() => setCategoryFilter(c)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  categoryFilter === c ? 'bg-[#17172B] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTemplates.map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => startFromTemplate(tpl)}
                className="group cursor-pointer rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#6254E8] hover:shadow-lg transition"
              >
                <div className="h-40 p-5 flex flex-col justify-between" style={{ background: tpl.previewBg }}>
                  <span className="self-start rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {tpl.themeTag}
                  </span>
                  <div style={{ color: tpl.previewText }}>
                    <h3 className="text-lg font-extrabold leading-tight">{tpl.name}</h3>
                    <p className="text-xs opacity-80 mt-0.5">{tpl.subcategory}</p>
                  </div>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">{tpl.category}</span>
                  <span className="font-bold text-[#6254E8]">Use Template →</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MY DESIGNS TAB */}
      {tab === 'my-designs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['Recent', 'All', 'Saved', 'Draft', 'AI', 'Favorites', 'Archived'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setDesignFilter(f)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  designFilter === f ? 'bg-[#6254E8] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f === 'AI' ? 'AI Generated' : f}
              </button>
            ))}
          </div>
          {filteredDesigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
              <p className="text-base font-bold text-[#17172B]">No designs found here yet</p>
              <p className="text-sm text-slate-500">Pick a template or create a blank canvas to get started.</p>
              <button onClick={() => setNewModalOpen(true)} className="mt-2 rounded-xl bg-[#6254E8] px-4 py-2 text-xs font-bold text-white">
                + Create Design
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredDesigns.map((d) => (
                <div key={d.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition flex flex-col">
                  <div
                    onClick={() => openSavedDesign(d)}
                    className="h-36 bg-slate-100 flex items-center justify-center cursor-pointer relative overflow-hidden"
                  >
                    {d.thumbnail_data_url ? (
                      <img src={d.thumbnail_data_url} alt={d.title} className="w-full h-full object-contain" />
                    ) : (
                      <Palette className="h-10 w-10 text-slate-300" />
                    )}
                    {Boolean(d.is_ai_generated) && (
                      <span className="absolute top-2 left-2 rounded-full bg-[#17172B]/80 text-white px-2 py-0.5 text-[10px] font-bold">
                        AI
                      </span>
                    )}
                    <span className="absolute top-2 right-2 rounded-full bg-white/90 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                      {d.status}
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col">
                    <h4 className="font-bold text-sm text-[#17172B] truncate">{d.title}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {d.subcategory} • {d.width_px}×{d.height_px}px • v{d.version_count || 1}
                    </p>
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1">
                      <button onClick={() => openSavedDesign(d)} className="inline-flex items-center gap-1 rounded-lg bg-[#EEEAFE] px-2.5 py-1.5 text-[11px] font-bold text-[#6254E8]">
                        <FolderOpen className="h-3 w-3" /> Open
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={async () => {
                            await apiFetch(`/api/designs/${d.id}/favorite`, { method: 'POST' });
                            loadDesigns();
                          }}
                          title="Favorite"
                          className={`p-1.5 rounded-lg hover:bg-amber-50 ${d.is_favorite ? 'text-amber-500' : 'text-slate-400'}`}
                        >
                          <Star className="h-3.5 w-3.5" fill={d.is_favorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          onClick={() => { setRenameTarget(d); setRenameText(d.title); }}
                          title="Rename"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await apiFetch(`/api/designs/${d.id}/duplicate`, { method: 'POST' });
                            loadDesigns();
                          }}
                          title="Duplicate"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await apiFetch(`/api/designs/${d.id}/archive`, { method: 'POST' });
                            loadDesigns();
                          }}
                          title="Archive / Restore"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(d)}
                          title="Delete"
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI GENERATOR TAB */}
      {tab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#17172B] flex items-center gap-2">
                  <Wand2 className="h-5 w-5 text-[#6254E8]" /> Event-Aware AI Design Generator
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeEvent
                    ? `Automatically tuned for "${activeEvent.name}" (${theme.name} theme).`
                    : 'Select an event context above to auto-populate event info and theme suggestions.'}
                </p>
              </div>
              {aiStatus && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                    aiStatus.configured
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {aiStatus.configured ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> {aiStatus.provider.toUpperCase()} Ready
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3.5 w-3.5" /> Provider Not Configured
                    </>
                  )}
                </span>
              )}
            </div>

            {aiStatus && !aiStatus.configured && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2 text-xs text-amber-900">
                <p className="font-bold">Live AI Image Provider Required</p>
                <p>{aiStatus.configurationGuide?.summary}</p>
                <ul className="list-disc pl-5 space-y-1">
                  {aiStatus.configurationGuide?.options.map((opt, i) => (
                    <li key={i}>{opt}</li>
                  ))}
                </ul>
                <button
                  onClick={() => navigate('/settings')}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-900"
                >
                  <Settings className="h-3.5 w-3.5" /> Configure AI Provider in Settings
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Describe what you want to design...</label>
              <textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe what you want to design..."
                className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:border-[#6254E8] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {promptSuggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAiPrompt(s)}
                    className="rounded-lg bg-[#EEEAFE]/70 px-2.5 py-1 text-[11px] font-medium text-[#6254E8] hover:bg-[#EEEAFE] text-left"
                  >
                    {s.slice(0, 58)}...
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Format / Dimensions</label>
                <select value={aiPresetId} onChange={(e) => setAiPresetId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  {DIMENSION_PRESETS.filter((d) => d.id !== 'custom').map((d) => (
                    <option key={d.id} value={d.id}>{d.label} ({d.width_px}×{d.height_px}px)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Visual Style</label>
                <select value={aiStyle} onChange={(e) => setAiStyle(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  {AI_STYLE_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Color Theme</label>
                <select value={aiColorTheme} onChange={(e) => setAiColorTheme(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  {SMART_COLOR_THEMES.map((t) => (
                    <option key={t.id} value={t.name}>{t.group}: {t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Variations</label>
                <select value={aiVariations} onChange={(e) => setAiVariations(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  <option value={1}>1 Variation</option>
                  <option value={2}>2 Variations</option>
                  <option value={3}>3 Variations</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input type="checkbox" checked={aiIncludeEvent} onChange={(e) => setAiIncludeEvent(e.target.checked)} />
                Layer editable event title, date, venue & logo on top
              </label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-[#6254E8] hover:underline">
                <Upload className="h-3.5 w-3.5" /> {aiRefUrl ? 'Reference uploaded ✓' : 'Upload reference image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const up = await uploadFile(f);
                      setAiRefUrl(up.url);
                    }
                  }}
                />
              </label>
            </div>

            {aiError && <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">{aiError}</div>}
            {aiNotice && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">{aiNotice}</div>}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={aiEnhancing}
                onClick={handleEnhancePrompt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Sparkles className="h-4 w-4 text-[#6254E8]" /> {aiEnhancing ? 'Enhancing...' : 'Enhance Prompt'}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleGenerateAi}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95 disabled:opacity-50"
              >
                {aiLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                {aiLoading ? 'Generating...' : aiResults.length > 0 ? 'Regenerate Design' : 'Generate Design'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h3 className="text-sm font-extrabold text-[#17172B]">Generated Variations</h3>
            {aiResults.length === 0 ? (
              <div className="h-64 rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-400">
                <Wand2 className="h-8 w-8 opacity-40" />
                <p className="text-xs">Live AI-generated graphics appear here. Every generated image opens in the editable canvas so you can add editable titles, logos, and shapes on top.</p>
                <button
                  onClick={() => setTab('templates')}
                  className="mt-2 rounded-lg bg-[#EEEAFE] px-3 py-1.5 text-[11px] font-bold text-[#6254E8]"
                >
                  Browse Editable Templates Instead
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {aiResults.map((img) => (
                  <div key={img.assetId} className="rounded-xl border border-slate-200 overflow-hidden">
                    <img src={img.url} alt="AI generated" className="w-full max-h-60 object-cover" />
                    <div className="p-2.5 flex justify-end">
                      <button
                        onClick={() => openAiImageInEditor(img.url)}
                        className="rounded-lg bg-[#6254E8] px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Open in Editable Canvas →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NEW DESIGN MODAL */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Create New Design"
        subtitle="Choose a smart dimension preset or custom size in px, inches, cm, or mm."
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Design Title</label>
            <input
              value={newForm.title}
              onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
              placeholder="e.g., Main Stage Backdrop 2026"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={newForm.category}
                onChange={(e) => {
                  const cat = DESIGN_CATEGORIES.find((c) => c.id === e.target.value);
                  setNewForm({ ...newForm, category: e.target.value, subcategory: cat?.subcategories[0] || 'Custom Design', presetId: cat?.defaultPresetId || 'custom' });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {DESIGN_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Format Preset</label>
              <select
                value={newForm.presetId}
                onChange={(e) => setNewForm({ ...newForm, presetId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {DIMENSION_PRESETS.map((d) => (
                  <option key={d.id} value={d.id}>{d.label} ({d.note})</option>
                ))}
              </select>
            </div>
          </div>

          {newForm.presetId === 'custom' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Width</label>
                <input type="number" min={1} value={newForm.widthVal} onChange={(e) => setNewForm({ ...newForm, widthVal: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Height</label>
                <input type="number" min={1} value={newForm.heightVal} onChange={(e) => setNewForm({ ...newForm, heightVal: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                <select value={newForm.unit} onChange={(e) => setNewForm({ ...newForm, unit: e.target.value as any })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  <option value="px">Pixels (px)</option>
                  <option value="in">Inches (in)</option>
                  <option value="cm">Centimeters (cm)</option>
                  <option value="mm">Millimeters (mm)</option>
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button onClick={() => setNewModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">
              Cancel
            </button>
            <button onClick={createBlankDesign} className="rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2 text-xs font-bold text-white">
              Launch Canvas Editor
            </button>
          </div>
        </div>
      </Modal>

      {/* RENAME MODAL */}
      <Modal open={Boolean(renameTarget)} onClose={() => setRenameTarget(null)} title="Rename Design" maxWidth="max-w-sm">
        <div className="space-y-4">
          <input value={renameText} onChange={(e) => setRenameText(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setRenameTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Cancel</button>
            <button
              onClick={async () => {
                if (!renameTarget || !renameText.trim()) return;
                await apiFetch(`/api/designs/${renameTarget.id}`, { method: 'PUT', body: JSON.stringify({ title: renameText.trim() }) });
                setRenameTarget(null);
                loadDesigns();
              }}
              className="rounded-xl bg-[#6254E8] px-4 py-2 text-xs font-bold text-white"
            >
              Save Name
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await apiFetch(`/api/designs/${deleteTarget.id}`, { method: 'DELETE' });
          setDeleteTarget(null);
          loadDesigns();
        }}
        title="Delete Design?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}" and its version history?`}
      />
    </div>
  );
}
