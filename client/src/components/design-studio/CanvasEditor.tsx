import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Save,
  Eye,
  Download,
  Type,
  Shapes,
  Upload,
  Layers,
  Palette,
  LayoutTemplate,
  Image as ImageIcon,
  Plus,
  Copy,
  Trash2,
  Lock,
  Unlock,
  EyeOff,
  ChevronUp,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  Grid3X3,
  History,
  ZoomIn,
  ZoomOut,
  X,
  RotateCw,
  Sparkles,
  Check,
  Maximize2,
} from 'lucide-react';
import {
  DIMENSION_PRESETS,
  STUDIO_TEMPLATES,
  convertToPx,
  type StudioTemplateDef,
} from './catalog';
import { exportDesignFile, generateThumbnailDataUrl } from './exportCanvas';
import { FONT_OPTIONS, SMART_COLOR_THEMES } from '../../lib/themes';
import { apiFetch, uploadFile } from '../../lib/api';
import type {
  DesignAsset,
  DesignElement,
  DesignPage,
  DesignVersion,
  Event,
  EventBrandKit,
} from '../../types';

const uid = () => Math.random().toString(36).slice(2, 10);

function SvgElementGraphic({ el }: { el: DesignElement }) {
  const col = el.fill || '#6254E8';
  if (el.svgKey === 'circuit_corner') {
    return (
      <svg viewBox="0 0 200 120" fill="none" className="w-full h-full">
        <path d="M20 18H110L144 48H190M50 42H90L130 86H190" stroke={col} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="20" cy="18" r="6" fill={col} />
        <circle cx="110" cy="18" r="5" fill={col} />
        <circle cx="190" cy="48" r="6" fill={col} />
        <circle cx="50" cy="42" r="5" fill={col} />
        <circle cx="190" cy="86" r="6" fill={col} />
      </svg>
    );
  }
  if (el.svgKey === 'floral_corner') {
    return (
      <svg viewBox="0 0 200 200" fill="none" className="w-full h-full">
        <circle cx="56" cy="56" r="42" stroke={col} strokeWidth="3" />
        <circle cx="110" cy="36" r="22" fill={col} fillOpacity="0.65" />
        <circle cx="36" cy="110" r="22" fill={col} fillOpacity="0.65" />
        <path d="M12 170Q30 30 170 12" stroke={col} strokeWidth="4" strokeLinecap="round" />
        <circle cx="145" cy="60" r="7" fill={col} />
        <circle cx="60" cy="145" r="7" fill={col} />
      </svg>
    );
  }
  if (el.svgKey === 'confetti_cluster') {
    const pal = [col, '#EC4899', '#A855F7', '#38BDF8', '#FBBF24'];
    return (
      <svg viewBox="0 0 400 120" fill="none" className="w-full h-full">
        {Array.from({ length: 18 }).map((_, i) => {
          const cx = ((i * 73) % 92 + 4) * 4;
          const cy = ((i * 41) % 82 + 8) * 1.2;
          return i % 2 === 0 ? (
            <circle key={i} cx={cx} cy={cy} r="7" fill={pal[i % pal.length]} />
          ) : (
            <rect key={i} x={cx} y={cy} width="14" height="6" rx="2" transform={`rotate(${i * 25} ${cx} ${cy})`} fill={pal[i % pal.length]} />
          );
        })}
      </svg>
    );
  }
  if (el.svgKey === 'balloon_pair') {
    return (
      <svg viewBox="0 0 120 200" fill="none" className="w-full h-full">
        <ellipse cx="44" cy="56" rx="30" ry="38" fill={col} />
        <ellipse cx="82" cy="76" rx="28" ry="34" fill="#38BDF8" />
        <path d="M44 94Q36 144 54 192M82 110Q88 152 66 192" stroke="#94A3B8" strokeWidth="2.5" />
      </svg>
    );
  }
  if (el.svgKey === 'laurel_crest') {
    return (
      <svg viewBox="0 0 160 120" fill="none" className="w-full h-full">
        <circle cx="80" cy="60" r="42" stroke={col} strokeWidth="4" strokeDasharray="10 6" />
        <circle cx="80" cy="60" r="24" fill={col} fillOpacity="0.2" stroke={col} strokeWidth="3" />
        <path d="M80 44L85 56L98 56L87 64L91 76L80 68L69 76L73 64L62 56L75 56Z" fill={col} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 160" fill="none" className="w-full h-full">
      <rect x="0" y="32" width="400" height="24" fill={col} fillOpacity="0.35" />
      <path d="M0 105L200 16L400 105" stroke={col} strokeWidth="6" />
    </svg>
  );
}

interface CanvasEditorProps {
  designId?: string | null;
  initialTitle: string;
  initialCategory: string;
  initialSubcategory: string;
  initialPresetId: string;
  initialWidthPx: number;
  initialHeightPx: number;
  initialUnit: 'px' | 'in' | 'cm' | 'mm';
  initialWidthVal: number;
  initialHeightVal: number;
  initialDpi: number;
  initialPages: DesignPage[];
  initialColorThemeId?: string;
  initialIsAiGenerated?: boolean;
  initialAiPrompt?: string;
  initialVersions?: DesignVersion[];
  event?: Event | null;
  brandKit?: EventBrandKit | null;
  onBack: () => void;
  onSaved?: (designId: string) => void;
}

type LeftTab = 'templates' | 'elements' | 'text' | 'uploads' | 'backgrounds' | 'layers' | 'brandkit' | 'themes';

export function CanvasEditor({
  designId: propDesignId,
  initialTitle,
  initialCategory,
  initialSubcategory,
  initialPresetId,
  initialWidthPx,
  initialHeightPx,
  initialUnit,
  initialWidthVal,
  initialHeightVal,
  initialDpi,
  initialPages,
  initialColorThemeId = '',
  initialIsAiGenerated = false,
  initialAiPrompt = '',
  initialVersions = [],
  event,
  brandKit,
  onBack,
  onSaved,
}: CanvasEditorProps) {
  const [designId, setDesignId] = useState<string | null>(propDesignId || null);
  const [title, setTitle] = useState(initialTitle);
  const [widthPx, setWidthPx] = useState(initialWidthPx);
  const [heightPx, setHeightPx] = useState(initialHeightPx);
  const [unit, setUnit] = useState<'px' | 'in' | 'cm' | 'mm'>(initialUnit);
  const [widthVal, setWidthVal] = useState(initialWidthVal);
  const [heightVal, setHeightVal] = useState(initialHeightVal);
  const [dpi, setDpi] = useState(initialDpi);
  const [colorThemeId, setColorThemeId] = useState(initialColorThemeId);

  const [pages, setPages] = useState<DesignPage[]>(initialPages.length > 0 ? initialPages : [{ id: uid(), name: 'Page 1', backgroundColor: '#FFFFFF', elements: [] }]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const [history, setHistory] = useState<DesignPage[][]>([initialPages]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [leftTab, setLeftTab] = useState<LeftTab>('elements');
  const [zoom, setZoom] = useState(0.5);
  const [showGrid, setShowGrid] = useState(false);
  const [showSafeMargin, setShowSafeMargin] = useState(true);
  const [snapLines, setSnapLines] = useState<{ v?: number; h?: number }>({});

  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<DesignVersion[]>(initialVersions);
  const [assets, setAssets] = useState<DesignAsset[]>([]);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    elId: string;
    handle?: string;
    startX: number;
    startY: number;
    orig: DesignElement;
  } | null>(null);

  const activePage = pages[activePageIdx] || pages[0];
  const selectedEl = useMemo(
    () => activePage?.elements.find((e) => e.id === selectedId) || null,
    [activePage, selectedId]
  );

  const sponsorLogos: Array<{ id: string; name: string; url: string }> = useMemo(() => {
    try {
      return brandKit?.sponsor_logos_json ? JSON.parse(brandKit.sponsor_logos_json) : [];
    } catch {
      return [];
    }
  }, [brandKit]);

  // Fit zoom automatically on mount/dimension change
  const fitToViewport = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const pad = 80;
    const availW = Math.max(300, el.clientWidth - pad);
    const availH = Math.max(240, el.clientHeight - pad);
    const scale = Math.min(availW / widthPx, availH / heightPx, 1);
    setZoom(Math.max(0.18, Math.round(scale * 100) / 100));
  }, [widthPx, heightPx]);

  useEffect(() => {
    fitToViewport();
    window.addEventListener('resize', fitToViewport);
    return () => window.removeEventListener('resize', fitToViewport);
  }, [fitToViewport]);

  // Load assets
  useEffect(() => {
    const q = event?.id ? `?eventId=${event.id}` : '';
    apiFetch<{ assets: DesignAsset[] }>(`/api/design-assets${q}`)
      .then((r) => setAssets(r.assets || []))
      .catch(() => {});
  }, [event?.id]);

  const pushHistory = useCallback(
    (nextPages: DesignPage[]) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, JSON.parse(JSON.stringify(nextPages))].slice(-40);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const commitPages = useCallback(
    (nextPages: DesignPage[], record = true) => {
      setPages(nextPages);
      if (record) pushHistory(nextPages);
    },
    [pushHistory]
  );

  const updateActivePage = useCallback(
    (fn: (p: DesignPage) => DesignPage, record = true) => {
      const next = pages.map((p, i) => (i === activePageIdx ? fn(p) : p));
      commitPages(next, record);
    },
    [pages, activePageIdx, commitPages]
  );

  const updateElement = useCallback(
    (elId: string, patch: Partial<DesignElement>, record = true) => {
      updateActivePage(
        (p) => ({
          ...p,
          elements: p.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
        }),
        record
      );
    },
    [updateActivePage]
  );

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    setHistoryIdx(prevIdx);
    setPages(JSON.parse(JSON.stringify(history[prevIdx])));
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setPages(JSON.parse(JSON.stringify(history[nextIdx])));
  };

  // Drag / Resize / Rotate pointer handling
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (ev.clientX - d.startX) / zoom;
      const dy = (ev.clientY - d.startY) / zoom;

      if (d.mode === 'move') {
        let nx = Math.round(d.orig.x + dx);
        let ny = Math.round(d.orig.y + dy);
        const cx = nx + d.orig.width / 2;
        const cy = ny + d.orig.height / 2;
        const lines: { v?: number; h?: number } = {};
        if (Math.abs(cx - widthPx / 2) < 12) {
          nx = Math.round(widthPx / 2 - d.orig.width / 2);
          lines.v = widthPx / 2;
        }
        if (Math.abs(cy - heightPx / 2) < 12) {
          ny = Math.round(heightPx / 2 - d.orig.height / 2);
          lines.h = heightPx / 2;
        }
        setSnapLines(lines);
        updateElement(d.elId, { x: nx, y: ny }, false);
      } else if (d.mode === 'resize' && d.handle) {
        let { x, y, width, height } = d.orig;
        if (d.handle.includes('e')) width = Math.max(24, Math.round(d.orig.width + dx));
        if (d.handle.includes('s')) height = Math.max(20, Math.round(d.orig.height + dy));
        if (d.handle.includes('w')) {
          const newW = Math.max(24, Math.round(d.orig.width - dx));
          x = d.orig.x + (d.orig.width - newW);
          width = newW;
        }
        if (d.handle.includes('n')) {
          const newH = Math.max(20, Math.round(d.orig.height - dy));
          y = d.orig.y + (d.orig.height - newH);
          height = newH;
        }
        updateElement(d.elId, { x, y, width, height }, false);
      } else if (d.mode === 'rotate') {
        const angle = Math.round(d.orig.rotation + dx * 0.6);
        updateElement(d.elId, { rotation: ((angle % 360) + 360) % 360 }, false);
      }
    };

    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setSnapLines({});
        pushHistory(pages);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom, widthPx, heightPx, pages, pushHistory, updateElement]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (editingTextId) return;
      const tag = (ev.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        handleSave(false);
        return;
      }
      if (selectedId && (ev.key === 'Delete' || ev.key === 'Backspace')) {
        ev.preventDefault();
        deleteElement(selectedId);
      }
      if (selectedId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) {
        ev.preventDefault();
        const step = ev.shiftKey ? 10 : 2;
        const el = activePage.elements.find((x) => x.id === selectedId);
        if (!el || el.locked) return;
        const patch =
          ev.key === 'ArrowUp'
            ? { y: el.y - step }
            : ev.key === 'ArrowDown'
              ? { y: el.y + step }
              : ev.key === 'ArrowLeft'
                ? { x: el.x - step }
                : { x: el.x + step };
        updateElement(selectedId, patch);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addElement = (el: Omit<DesignElement, 'id'>) => {
    const newEl: DesignElement = { ...el, id: uid() };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, newEl] }));
    setSelectedId(newEl.id);
  };

  const duplicateElement = (id: string) => {
    const el = activePage.elements.find((e) => e.id === id);
    if (!el) return;
    const copy: DesignElement = { ...el, id: uid(), name: `${el.name} Copy`, x: el.x + 28, y: el.y + 28 };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, copy] }));
    setSelectedId(copy.id);
  };

  const deleteElement = (id: string) => {
    updateActivePage((p) => ({ ...p, elements: p.elements.filter((e) => e.id !== id) }));
    if (selectedId === id) setSelectedId(null);
  };

  const reorderLayer = (id: string, dir: 'up' | 'down') => {
    updateActivePage((p) => {
      const idx = p.elements.findIndex((e) => e.id === id);
      if (idx === -1) return p;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= p.elements.length) return p;
      const arr = [...p.elements];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return { ...p, elements: arr };
    });
  };

  const handleUploadAsset = async (file: File) => {
    try {
      const up = await uploadFile(file);
      const saved = await apiFetch<{ asset: DesignAsset }>('/api/design-assets', {
        method: 'POST',
        body: JSON.stringify({
          event_id: event?.id || null,
          name: file.name,
          url: up.url,
          asset_type: 'upload',
          mime_type: up.mimetype,
          size_bytes: up.size,
        }),
      });
      setAssets((prev) => [saved.asset, ...prev]);
      addElement({
        type: 'image',
        name: file.name,
        x: Math.round(widthPx * 0.25),
        y: Math.round(heightPx * 0.25),
        width: Math.round(Math.min(widthPx, heightPx) * 0.4),
        height: Math.round(Math.min(widthPx, heightPx) * 0.4),
        rotation: 0,
        opacity: 1,
        src: up.url,
        objectFit: 'contain',
      });
    } catch (e: any) {
      setSaveToast(`Upload failed: ${e.message}`);
    }
  };

  const applySmartColorTheme = (themeId: string) => {
    const t = SMART_COLOR_THEMES.find((x) => x.id === themeId);
    if (!t) return;
    setColorThemeId(t.id);
    updateActivePage((p) => ({
      ...p,
      backgroundColor: t.bg,
      backgroundGradient: undefined,
      elements: p.elements.map((el) => {
        if (el.brandRole === 'primary') return { ...el, fill: el.type === 'rect' && el.fill === 'transparent' ? 'transparent' : t.primary, stroke: el.stroke ? t.primary : el.stroke };
        if (el.brandRole === 'secondary') return { ...el, fill: t.secondary };
        if (el.brandRole === 'accent') return { ...el, fill: t.accent, stroke: el.stroke ? t.accent : el.stroke };
        if (el.brandRole === 'border') return { ...el, stroke: t.accent };
        if (el.brandRole === 'heading' && el.type === 'text') return { ...el, fill: t.text };
        if (el.brandRole === 'body' && el.type === 'text') return { ...el, fill: t.text };
        return el;
      }),
    }));
    setSaveToast(`Applied "${t.name}" palette!`);
    setTimeout(() => setSaveToast(''), 2200);
  };

  const applyTemplateToPage = (tpl: StudioTemplateDef) => {
    const preset = DIMENSION_PRESETS.find((d) => d.id === tpl.presetId);
    if (preset) {
      setWidthPx(preset.width_px);
      setHeightPx(preset.height_px);
      setUnit(preset.unit);
      setWidthVal(preset.width_value);
      setHeightVal(preset.height_value);
      setDpi(preset.dpi);
    }
    const built = tpl.buildPage(event, brandKit);
    updateActivePage(() => built);
    setSelectedId(null);
    setSaveToast(`Loaded "${tpl.name}"`);
    setTimeout(() => setSaveToast(''), 2200);
  };

  const handleSave = async (saveVersion = false) => {
    setSaving(true);
    try {
      const thumb = await generateThumbnailDataUrl(activePage, widthPx, heightPx);
      const payload = {
        event_id: event?.id || null,
        title: title.trim() || 'Untitled Design',
        category: initialCategory,
        subcategory: initialSubcategory,
        dimension_preset: initialPresetId,
        width_px: widthPx,
        height_px: heightPx,
        unit,
        width_value: widthVal,
        height_value: heightVal,
        dpi,
        status: 'Saved' as const,
        is_ai_generated: initialIsAiGenerated,
        ai_prompt: initialAiPrompt,
        thumbnail_data_url: thumb,
        color_theme_id: colorThemeId,
        canvas_pages_json: JSON.stringify(pages),
        saveVersion,
        versionLabel: saveVersion ? `Snapshot ${new Date().toLocaleTimeString()}` : undefined,
      };
      if (designId) {
        const res = await apiFetch<{ design: any; versions: DesignVersion[] }>(`/api/designs/${designId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setVersions(res.versions || []);
      } else {
        const res = await apiFetch<{ design: any; versions: DesignVersion[] }>('/api/designs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setDesignId(res.design.id);
        setVersions(res.versions || []);
        onSaved?.(res.design.id);
      }
      setSaveToast(saveVersion ? 'Saved with version snapshot!' : 'Design saved to database!');
      setTimeout(() => setSaveToast(''), 2500);
    } catch (e: any) {
      setSaveToast(`Save error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (vId: string) => {
    if (!designId) return;
    try {
      const res = await apiFetch<{ design: any }>(`/api/designs/${designId}/versions/${vId}/restore`, {
        method: 'POST',
      });
      const restoredPages = JSON.parse(res.design.canvas_pages_json || '[]');
      if (Array.isArray(restoredPages) && restoredPages.length > 0) {
        commitPages(restoredPages);
        setActivePageIdx(0);
        setSelectedId(null);
        setVersionsOpen(false);
        setSaveToast('Version restored!');
        setTimeout(() => setSaveToast(''), 2500);
      }
    } catch (e: any) {
      setSaveToast(e.message);
    }
  };

  const handleExport = async (format: 'png' | 'jpg' | 'pdf', mult: number) => {
    setExportOpen(false);
    setSaveToast(`Exporting ${format.toUpperCase()}...`);
    try {
      await exportDesignFile(pages, activePageIdx, widthPx, heightPx, title, format, mult, false);
      setSaveToast(`Exported ${title}.${format}`);
      setTimeout(() => setSaveToast(''), 2500);
    } catch (e: any) {
      setSaveToast(`Export failed: ${e.message}`);
    }
  };

  const safeMarginPx = Math.round(Math.min(widthPx, heightPx) * 0.045);

  const leftNavItems: Array<{ id: LeftTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'elements', label: 'Elements', icon: Shapes },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'uploads', label: 'Uploads', icon: Upload },
    { id: 'backgrounds', label: 'BG', icon: ImageIcon },
    { id: 'brandkit', label: 'Brand Kit', icon: Sparkles },
    { id: 'themes', label: 'Themes', icon: Palette },
    { id: 'layers', label: 'Layers', icon: Layers },
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F1F1F7] text-[#17172B]">
      {/* TOP TOOLBAR */}
      <header className="h-14 shrink-0 bg-[#121126] text-white px-4 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Studio
          </button>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-transparent border border-transparent hover:border-white/20 focus:border-[#8B5CF6] rounded-lg px-2.5 py-1 text-sm font-bold text-white w-48 sm:w-72 focus:outline-none truncate"
          />
          {saveToast && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
              <Check className="h-3 w-3" /> {saveToast}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button onClick={handleUndo} disabled={historyIdx <= 0} title="Undo (Ctrl+Z)" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-35">
            <Undo2 className="h-4 w-4" />
          </button>
          <button onClick={handleRedo} disabled={historyIdx >= history.length - 1} title="Redo (Ctrl+Shift+Z)" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-35">
            <Redo2 className="h-4 w-4" />
          </button>
          {designId && (
            <button onClick={() => setVersionsOpen(true)} title="Version History" className="rounded-lg p-2 hover:bg-white/10">
              <History className="h-4 w-4" />
            </button>
          )}
          <button onClick={() => setPreviewOpen(true)} className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">
            <Eye className="h-3.5 w-3.5" /> Preview
          </button>
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6254E8] px-3.5 py-1.5 text-xs font-bold hover:bg-[#5245d6] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save'}
          </button>
          <div className="relative">
            <button
              onClick={() => setExportOpen(!exportOpen)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-sky-500 px-3.5 py-1.5 text-xs font-bold hover:opacity-95"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white text-slate-800 shadow-2xl border border-slate-200 p-2 z-50 space-y-1">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Download High-Res</p>
                {[
                  { label: 'PNG Standard (1x)', fmt: 'png' as const, mult: 1 },
                  { label: 'PNG High-Res (2x)', fmt: 'png' as const, mult: 2 },
                  { label: 'PNG Ultra Print (3x)', fmt: 'png' as const, mult: 3 },
                  { label: 'JPG Web Optimized', fmt: 'jpg' as const, mult: 2 },
                  { label: 'PDF Print Ready (All Pages)', fmt: 'pdf' as const, mult: 2 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => handleExport(opt.fmt, opt.mult)}
                    className="w-full text-left rounded-lg px-2.5 py-2 text-xs font-semibold hover:bg-[#EEEAFE] hover:text-[#6254E8] transition"
                  >
                    {opt.label}
                  </button>
                ))}
                <div className="border-t border-slate-100 pt-1 mt-1">
                  <button
                    onClick={() => {
                      setExportOpen(false);
                      handleSave(true);
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    Save Version Snapshot
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN EDITOR BODY */}
      <div className="flex-1 flex min-h-0">
        {/* LEFT RAIL */}
        <nav className="w-[70px] shrink-0 bg-[#1A1833] text-slate-400 flex flex-col items-center py-2 gap-1 overflow-y-auto">
          {leftNavItems.map((item) => {
            const Icon = item.icon;
            const active = leftTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setLeftTab(item.id)}
                className={`w-14 py-2 rounded-xl flex flex-col items-center gap-1 transition ${
                  active ? 'bg-[#6254E8] text-white shadow' : 'hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-[9px] font-bold leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* LEFT DRAWER */}
        <aside className="w-64 shrink-0 bg-white border-r border-slate-200 overflow-y-auto p-3.5 space-y-4">
          {leftTab === 'templates' && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Event Templates</h3>
              {STUDIO_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplateToPage(t)}
                  className="w-full rounded-xl border border-slate-200 overflow-hidden hover:border-[#6254E8] text-left transition group"
                >
                  <div className="h-20 p-2.5 flex flex-col justify-between" style={{ background: t.previewBg }}>
                    <span className="self-start rounded-full px-2 py-0.5 text-[9px] font-bold bg-black/30 text-white">{t.themeTag}</span>
                    <span className="text-xs font-extrabold leading-tight line-clamp-1" style={{ color: t.previewText }}>{t.name}</span>
                  </div>
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold text-slate-500 group-hover:text-[#6254E8]">
                    {t.subcategory}
                  </div>
                </button>
              ))}
            </div>
          )}

          {leftTab === 'elements' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Basic Shapes</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Rectangle', type: 'rect' as const, w: 320, h: 200, br: 16 },
                    { label: 'Circle', type: 'circle' as const, w: 220, h: 220, br: 0 },
                    { label: 'Triangle', type: 'triangle' as const, w: 220, h: 200, br: 0 },
                    { label: 'Diamond', type: 'diamond' as const, w: 220, h: 220, br: 0 },
                    { label: 'Star', type: 'star' as const, w: 180, h: 180, br: 0 },
                    { label: 'Line Divider', type: 'line' as const, w: 380, h: 24, br: 0 },
                  ].map((sh) => (
                    <button
                      key={sh.label}
                      onClick={() =>
                        addElement({
                          type: sh.type,
                          name: sh.label,
                          x: Math.round(widthPx / 2 - sh.w / 2),
                          y: Math.round(heightPx / 2 - sh.h / 2),
                          width: sh.w,
                          height: sh.h,
                          rotation: 0,
                          opacity: 1,
                          fill: brandKit?.primary_color || '#6254E8',
                          strokeWidth: 4,
                          borderRadius: sh.br,
                          brandRole: 'primary',
                        })
                      }
                      className="rounded-xl border border-slate-200 p-2.5 text-xs font-semibold text-slate-700 hover:border-[#6254E8] hover:bg-[#EEEAFE]/40 transition"
                    >
                      {sh.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Badges & Frames</h3>
                <button
                  onClick={() =>
                    addElement({
                      type: 'badge',
                      name: 'Event Badge',
                      x: Math.round(widthPx / 2 - 190),
                      y: Math.round(heightPx * 0.2),
                      width: 380,
                      height: 64,
                      rotation: 0,
                      opacity: 1,
                      fill: brandKit?.secondary_color || '#8B5CF6',
                      text: 'FEATURED SESSION',
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontSize: 22,
                      fontWeight: '700',
                      borderRadius: 32,
                      brandRole: 'secondary',
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:border-[#6254E8] mb-2"
                >
                  + Pill Badge Label
                </button>
                <button
                  onClick={() =>
                    addElement({
                      type: 'rect',
                      name: 'Decorative Border',
                      x: 48,
                      y: 48,
                      width: Math.max(100, widthPx - 96),
                      height: Math.max(100, heightPx - 96),
                      rotation: 0,
                      opacity: 1,
                      fill: 'transparent',
                      stroke: brandKit?.accent_color || '#D4AF37',
                      strokeWidth: 6,
                      borderRadius: 20,
                      brandRole: 'border',
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:border-[#6254E8]"
                >
                  + Border Frame
                </button>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Theme Vector Graphics</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'circuit_corner' as const, label: 'Tech Circuit' },
                    { key: 'floral_corner' as const, label: 'Floral Corner' },
                    { key: 'confetti_cluster' as const, label: 'Confetti' },
                    { key: 'balloon_pair' as const, label: 'Balloons' },
                    { key: 'laurel_crest' as const, label: 'Award Crest' },
                    { key: 'geometric_accent' as const, label: 'Geometry' },
                  ].map((g) => (
                    <button
                      key={g.key}
                      onClick={() =>
                        addElement({
                          type: 'svg',
                          name: g.label,
                          svgKey: g.key,
                          x: Math.round(widthPx * 0.15),
                          y: Math.round(heightPx * 0.15),
                          width: 260,
                          height: 200,
                          rotation: 0,
                          opacity: 0.9,
                          fill: brandKit?.primary_color || '#6254E8',
                          brandRole: 'accent',
                        })
                      }
                      className="rounded-xl border border-slate-200 p-2 text-[11px] font-semibold text-slate-700 hover:border-[#6254E8] hover:bg-[#EEEAFE]/40"
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {leftTab === 'text' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Add Typography</h3>
              <button
                onClick={() =>
                  addElement({
                    type: 'text',
                    name: 'Heading',
                    x: Math.round(widthPx * 0.15),
                    y: Math.round(heightPx * 0.3),
                    width: Math.round(widthPx * 0.7),
                    height: 120,
                    rotation: 0,
                    opacity: 1,
                    fill: '#17172B',
                    text: 'Add a Heading',
                    fontFamily: brandKit?.heading_font || "'Plus Jakarta Sans', sans-serif",
                    fontSize: 72,
                    fontWeight: '800',
                    textAlign: 'center',
                    brandRole: 'heading',
                  })
                }
                className="w-full rounded-xl bg-[#EEEAFE] text-[#6254E8] p-3 text-left font-extrabold text-base hover:bg-[#6254E8] hover:text-white transition"
              >
                Add a Heading
              </button>
              <button
                onClick={() =>
                  addElement({
                    type: 'text',
                    name: 'Subheading',
                    x: Math.round(widthPx * 0.2),
                    y: Math.round(heightPx * 0.45),
                    width: Math.round(widthPx * 0.6),
                    height: 70,
                    rotation: 0,
                    opacity: 1,
                    fill: '#334155',
                    text: 'Add a subheading',
                    fontFamily: brandKit?.body_font || 'Inter',
                    fontSize: 38,
                    fontWeight: '600',
                    textAlign: 'center',
                    brandRole: 'body',
                  })
                }
                className="w-full rounded-xl border border-slate-200 p-2.5 text-left font-semibold text-sm hover:border-[#6254E8]"
              >
                Add a subheading
              </button>
              <button
                onClick={() =>
                  addElement({
                    type: 'text',
                    name: 'Body Text',
                    x: Math.round(widthPx * 0.2),
                    y: Math.round(heightPx * 0.58),
                    width: Math.round(widthPx * 0.6),
                    height: 80,
                    rotation: 0,
                    opacity: 1,
                    fill: '#475569',
                    text: 'Enter event description or venue instructions here.',
                    fontFamily: brandKit?.body_font || 'Inter',
                    fontSize: 26,
                    fontWeight: '400',
                    textAlign: 'center',
                    brandRole: 'body',
                  })
                }
                className="w-full rounded-xl border border-slate-200 p-2.5 text-left text-xs text-slate-600 hover:border-[#6254E8]"
              >
                Add body text
              </button>

              {event && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Insert Event Data</p>
                  {[
                    { label: 'Event Name', text: event.name, size: 58, weight: '800' as const },
                    { label: 'Event Date', text: event.start_date, size: 32, weight: '600' as const },
                    { label: 'Venue', text: event.venue, size: 28, weight: '500' as const },
                    { label: 'Organizer', text: event.organizer_name || 'Organizer', size: 24, weight: '600' as const },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      onClick={() =>
                        addElement({
                          type: 'text',
                          name: chip.label,
                          x: Math.round(widthPx * 0.15),
                          y: Math.round(heightPx * 0.4),
                          width: Math.round(widthPx * 0.7),
                          height: 90,
                          rotation: 0,
                          opacity: 1,
                          fill: '#17172B',
                          text: chip.text,
                          fontFamily: brandKit?.heading_font || "'Plus Jakarta Sans', sans-serif",
                          fontSize: chip.size,
                          fontWeight: chip.weight,
                          textAlign: 'center',
                          brandRole: 'heading',
                        })
                      }
                      className="w-full text-left rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-medium hover:bg-[#EEEAFE] hover:text-[#6254E8]"
                    >
                      + {chip.label}: <span className="text-slate-500">{chip.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {leftTab === 'uploads' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Upload Images & Logos</h3>
              <label className="w-full flex flex-col items-center justify-center gap-1.5 cursor-pointer rounded-xl border-2 border-dashed border-[#6254E8]/40 bg-[#EEEAFE]/40 p-4 text-xs font-bold text-[#6254E8] hover:bg-[#EEEAFE]">
                <Upload className="h-5 w-5" />
                <span>Upload PNG / JPG / SVG</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadAsset(f);
                  }}
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                {assets.map((a) => (
                  <button
                    key={a.id}
                    onClick={() =>
                      addElement({
                        type: 'image',
                        name: a.name,
                        x: Math.round(widthPx * 0.25),
                        y: Math.round(heightPx * 0.25),
                        width: Math.round(Math.min(widthPx, heightPx) * 0.35),
                        height: Math.round(Math.min(widthPx, heightPx) * 0.35),
                        rotation: 0,
                        opacity: 1,
                        src: a.url,
                        objectFit: 'contain',
                      })
                    }
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-1 hover:border-[#6254E8]"
                    title={a.name}
                  >
                    <img src={a.url} alt={a.name} className="w-full h-16 object-contain" />
                  </button>
                ))}
              </div>
              {assets.length === 0 && <p className="text-[11px] text-slate-400">Uploaded images and AI-generated assets appear here.</p>}
            </div>
          )}

          {leftTab === 'backgrounds' && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Canvas Background</h3>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Solid Color</label>
                <input
                  type="color"
                  value={activePage.backgroundColor}
                  onChange={(e) => updateActivePage((p) => ({ ...p, backgroundColor: e.target.value, backgroundGradient: undefined }))}
                  className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">Gradients</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'linear-gradient(135deg, #060918 0%, #171546 52%, #0C4A6E 100%)',
                    'linear-gradient(135deg, #6254E8 0%, #8B5CF6 60%, #38BDF8 100%)',
                    'linear-gradient(135deg, #FCE7F3 0%, #F3E8FF 52%, #E0F2FE 100%)',
                    'linear-gradient(135deg, #FBF8F3 0%, #F6E9D7 100%)',
                    'linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)',
                    'linear-gradient(135deg, #EA580C 0%, #DB2777 55%, #7C3AED 100%)',
                  ].map((grad, idx) => (
                    <button
                      key={idx}
                      onClick={() => updateActivePage((p) => ({ ...p, backgroundGradient: grad }))}
                      className="h-12 rounded-xl border border-slate-200 hover:scale-[1.03] transition"
                      style={{ background: grad }}
                    />
                  ))}
                </div>
              </div>
              {activePage.backgroundImage && (
                <button
                  onClick={() => updateActivePage((p) => ({ ...p, backgroundImage: undefined }))}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700"
                >
                  Remove Background Image
                </button>
              )}
              {assets.length > 0 && (
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">Use Asset as Background</label>
                  <div className="grid grid-cols-2 gap-2">
                    {assets.slice(0, 8).map((a) => (
                      <button
                        key={a.id}
                        onClick={() => updateActivePage((p) => ({ ...p, backgroundImage: a.url, backgroundOpacity: 1 }))}
                        className="rounded-lg border border-slate-200 overflow-hidden hover:border-[#6254E8]"
                      >
                        <img src={a.url} alt={a.name} className="w-full h-12 object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {leftTab === 'brandkit' && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Event Brand Kit</h3>
              {brandKit ? (
                <>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-600 mb-1.5">Brand Colors</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[brandKit.primary_color, brandKit.secondary_color, brandKit.accent_color, brandKit.background_color].map((col, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            if (selectedEl) updateElement(selectedEl.id, { fill: col });
                            else updateActivePage((p) => ({ ...p, backgroundColor: col, backgroundGradient: undefined }));
                          }}
                          className="h-9 rounded-lg border border-black/10 hover:scale-105 transition"
                          style={{ backgroundColor: col }}
                          title={`Click to apply ${col}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-slate-600">Logos</p>
                    {brandKit.logo_url && (
                      <button
                        onClick={() =>
                          addElement({
                            type: 'image',
                            name: 'Event Logo',
                            x: Math.round(widthPx / 2 - 90),
                            y: 60,
                            width: 180,
                            height: 120,
                            rotation: 0,
                            opacity: 1,
                            src: brandKit.logo_url,
                            objectFit: 'contain',
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 p-2 flex items-center gap-2 hover:border-[#6254E8]"
                      >
                        <img src={brandKit.logo_url} alt="Logo" className="h-10 w-10 object-contain" />
                        <span className="text-xs font-semibold">Add Event Logo</span>
                      </button>
                    )}
                    {brandKit.organization_logo_url && (
                      <button
                        onClick={() =>
                          addElement({
                            type: 'image',
                            name: 'Org Logo',
                            x: 60,
                            y: 60,
                            width: 160,
                            height: 100,
                            rotation: 0,
                            opacity: 1,
                            src: brandKit.organization_logo_url,
                            objectFit: 'contain',
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 p-2 flex items-center gap-2 hover:border-[#6254E8]"
                      >
                        <img src={brandKit.organization_logo_url} alt="Org Logo" className="h-10 w-10 object-contain" />
                        <span className="text-xs font-semibold">Add Org Logo</span>
                      </button>
                    )}
                    {sponsorLogos.map((sp) => (
                      <button
                        key={sp.id}
                        onClick={() =>
                          addElement({
                            type: 'image',
                            name: sp.name,
                            x: Math.round(widthPx * 0.35),
                            y: Math.round(heightPx * 0.8),
                            width: 160,
                            height: 90,
                            rotation: 0,
                            opacity: 1,
                            src: sp.url,
                            objectFit: 'contain',
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 p-2 flex items-center gap-2 hover:border-[#6254E8]"
                      >
                        <img src={sp.url} alt={sp.name} className="h-8 w-12 object-contain" />
                        <span className="text-xs font-medium truncate">{sp.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">Open this studio from an Event Workspace to sync its Brand Kit.</p>
              )}
            </div>
          )}

          {leftTab === 'themes' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Smart Color Themes</h3>
              <p className="text-[11px] text-slate-500">One click recolors background, accents, and text while preserving your layout.</p>
              <div className="space-y-2">
                {SMART_COLOR_THEMES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => applySmartColorTheme(t.id)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      colorThemeId === t.id ? 'border-[#6254E8] bg-[#EEEAFE]/40' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-slate-800">{t.name}</span>
                      <span className="text-[9px] font-bold text-slate-400">{t.group}</span>
                    </div>
                    <div className="flex h-3 rounded-full overflow-hidden border border-black/10">
                      <div className="flex-1" style={{ backgroundColor: t.bg }} />
                      <div className="flex-1" style={{ backgroundColor: t.primary }} />
                      <div className="flex-1" style={{ backgroundColor: t.secondary }} />
                      <div className="flex-1" style={{ backgroundColor: t.accent }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {leftTab === 'layers' && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Layers ({activePage.elements.length})</h3>
              <div className="space-y-1.5">
                {[...activePage.elements].reverse().map((el) => {
                  const sel = el.id === selectedId;
                  return (
                    <div
                      key={el.id}
                      onClick={() => setSelectedId(el.id)}
                      className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 cursor-pointer text-xs ${
                        sel ? 'border-[#6254E8] bg-[#EEEAFE]/60' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex-1 truncate font-semibold">{el.name}</span>
                      <button onClick={(e) => { e.stopPropagation(); reorderLayer(el.id, 'up'); }} className="p-0.5 hover:text-[#6254E8]"><ChevronUp className="h-3.5 w-3.5" /></button>
                      <button onClick={(e) => { e.stopPropagation(); reorderLayer(el.id, 'down'); }} className="p-0.5 hover:text-[#6254E8]"><ChevronDown className="h-3.5 w-3.5" /></button>
                      <button onClick={(e) => { e.stopPropagation(); updateElement(el.id, { hidden: !el.hidden }); }} className="p-0.5 hover:text-[#6254E8]">
                        {el.hidden ? <EyeOff className="h-3.5 w-3.5 text-slate-400" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); updateElement(el.id, { locked: !el.locked }); }} className="p-0.5 hover:text-[#6254E8]">
                        {el.locked ? <Lock className="h-3.5 w-3.5 text-amber-600" /> : <Unlock className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  );
                })}
                {activePage.elements.length === 0 && <p className="text-xs text-slate-400">No elements on this page yet.</p>}
              </div>
            </div>
          )}
        </aside>

        {/* CENTER CANVAS WORKSPACE */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#E9EAF2]">
          <div
            ref={viewportRef}
            className="flex-1 overflow-auto flex items-center justify-center p-10 relative"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedId(null);
                setEditingTextId(null);
              }
            }}
          >
            <div
              className="relative shadow-2xl select-none shrink-0"
              style={{
                width: widthPx * zoom,
                height: heightPx * zoom,
              }}
            >
              {/* Scaled virtual canvas */}
              <div
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedId(null);
                    setEditingTextId(null);
                  }
                }}
                style={{
                  width: widthPx,
                  height: heightPx,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  backgroundColor: activePage.backgroundColor || '#FFFFFF',
                  backgroundImage: activePage.backgroundGradient || undefined,
                }}
                className="relative overflow-hidden"
              >
                {activePage.backgroundImage && (
                  <img
                    src={activePage.backgroundImage}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                    style={{ opacity: activePage.backgroundOpacity ?? 1 }}
                  />
                )}

                {showGrid && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(98,84,232,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(98,84,232,0.16) 1px, transparent 1px)',
                      backgroundSize: '80px 80px',
                    }}
                  />
                )}

                {showSafeMargin && (
                  <div
                    className="pointer-events-none absolute border-2 border-dashed border-[#6254E8]/35"
                    style={{
                      left: safeMarginPx,
                      top: safeMarginPx,
                      right: safeMarginPx,
                      bottom: safeMarginPx,
                    }}
                  />
                )}

                {/* Snap alignment guides */}
                {snapLines.v !== undefined && (
                  <div className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#EC4899]" style={{ left: snapLines.v }} />
                )}
                {snapLines.h !== undefined && (
                  <div className="pointer-events-none absolute left-0 right-0 h-[2px] bg-[#EC4899]" style={{ top: snapLines.h }} />
                )}

                {/* Elements */}
                {activePage.elements.map((el) => {
                  if (el.hidden) return null;
                  const isSel = el.id === selectedId;
                  const isEditing = el.id === editingTextId;

                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                        if (el.locked || isEditing) return;
                        dragRef.current = {
                          mode: 'move',
                          elId: el.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          orig: { ...el },
                        };
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (el.type === 'text' && !el.locked) setEditingTextId(el.id);
                      }}
                      style={{
                        position: 'absolute',
                        left: el.x,
                        top: el.y,
                        width: el.width,
                        height: el.height,
                        opacity: el.opacity ?? 1,
                        transform: `rotate(${el.rotation || 0}deg)`,
                        cursor: el.locked ? 'not-allowed' : isEditing ? 'text' : 'move',
                        outline: isSel ? `${Math.max(2, 2 / zoom)}px solid #6254E8` : undefined,
                        filter: el.shadow ? 'drop-shadow(0 8px 18px rgba(15,23,42,0.28))' : undefined,
                      }}
                    >
                      {el.type === 'rect' && (
                        <div
                          className="w-full h-full"
                          style={{
                            backgroundColor: el.fill || 'transparent',
                            border: el.stroke && el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke}` : undefined,
                            borderRadius: el.borderRadius || 0,
                          }}
                        />
                      )}
                      {el.type === 'circle' && (
                        <div
                          className="w-full h-full rounded-full"
                          style={{
                            backgroundColor: el.fill || '#6254E8',
                            border: el.stroke && el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke}` : undefined,
                          }}
                        />
                      )}
                      {el.type === 'triangle' && (
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                          <polygon points="50,0 100,100 0,100" fill={el.fill || '#6254E8'} />
                        </svg>
                      )}
                      {el.type === 'diamond' && (
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                          <polygon points="50,0 100,50 50,100 0,50" fill={el.fill || '#6254E8'} />
                        </svg>
                      )}
                      {el.type === 'star' && (
                        <svg viewBox="0 0 100 100" className="w-full h-full">
                          <polygon points="50,4 64,36 98,38 72,62 80,96 50,78 20,96 28,62 2,38 36,36" fill={el.fill || '#F59E0B'} />
                        </svg>
                      )}
                      {el.type === 'line' && (
                        <div className="w-full h-full flex items-center">
                          <div className="w-full" style={{ height: el.strokeWidth || 4, backgroundColor: el.fill || '#6254E8' }} />
                        </div>
                      )}
                      {el.type === 'badge' && (
                        <div
                          className="w-full h-full flex items-center justify-center px-4 text-center"
                          style={{
                            backgroundColor: el.fill || '#6254E8',
                            borderRadius: el.borderRadius ?? 999,
                            color: el.stroke || '#FFFFFF',
                            fontFamily: el.fontFamily,
                            fontSize: el.fontSize || 22,
                            fontWeight: el.fontWeight || '700',
                            letterSpacing: 1.2,
                          }}
                        >
                          {el.text || 'BADGE'}
                        </div>
                      )}
                      {el.type === 'image' && el.src && (
                        <img
                          src={el.src}
                          alt={el.name}
                          draggable={false}
                          className="w-full h-full pointer-events-none"
                          style={{ objectFit: el.objectFit || 'contain' }}
                        />
                      )}
                      {el.type === 'svg' && <SvgElementGraphic el={el} />}
                      {el.type === 'text' &&
                        (isEditing ? (
                          <textarea
                            autoFocus
                            value={el.text || ''}
                            onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                            onBlur={() => {
                              setEditingTextId(null);
                              pushHistory(pages);
                            }}
                            style={{
                              width: '100%',
                              height: '100%',
                              background: 'rgba(255,255,255,0.2)',
                              color: el.fill || '#17172B',
                              fontFamily: el.fontFamily,
                              fontSize: el.fontSize || 40,
                              fontWeight: el.fontWeight || '700',
                              fontStyle: el.fontStyle || 'normal',
                              textDecoration: el.textDecoration || 'none',
                              textAlign: el.textAlign || 'center',
                              lineHeight: el.lineHeight || 1.25,
                              letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
                              resize: 'none',
                              outline: 'none',
                              border: 'none',
                            }}
                          />
                        ) : (
                          <div
                            className="w-full h-full whitespace-pre-wrap break-words"
                            style={{
                              color: el.fill || '#17172B',
                              fontFamily: el.fontFamily,
                              fontSize: el.fontSize || 40,
                              fontWeight: el.fontWeight || '700',
                              fontStyle: el.fontStyle || 'normal',
                              textDecoration: el.textDecoration || 'none',
                              textAlign: el.textAlign || 'center',
                              lineHeight: el.lineHeight || 1.25,
                              letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
                            }}
                          >
                            {el.text}
                          </div>
                        ))}

                      {/* Selection Resize & Rotate Handles */}
                      {isSel && !el.locked && !isEditing && (
                        <>
                          {['nw', 'ne', 'sw', 'se', 'e', 'w', 'n', 's'].map((h) => {
                            const size = Math.max(12, 12 / zoom);
                            const pos: React.CSSProperties = {
                              position: 'absolute',
                              width: size,
                              height: size,
                              backgroundColor: '#FFFFFF',
                              border: `${Math.max(2, 2 / zoom)}px solid #6254E8`,
                              borderRadius: '50%',
                              top: h.includes('n') ? -size / 2 : h.includes('s') ? 'auto' : `calc(50% - ${size / 2}px)`,
                              bottom: h.includes('s') ? -size / 2 : undefined,
                              left: h.includes('w') ? -size / 2 : h.includes('e') ? 'auto' : `calc(50% - ${size / 2}px)`,
                              right: h.includes('e') ? -size / 2 : undefined,
                              cursor: `${h}-resize`,
                            };
                            return (
                              <div
                                key={h}
                                style={pos}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  dragRef.current = {
                                    mode: 'resize',
                                    elId: el.id,
                                    handle: h,
                                    startX: e.clientX,
                                    startY: e.clientY,
                                    orig: { ...el },
                                  };
                                }}
                              />
                            );
                          })}
                          <div
                            title="Drag to rotate"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragRef.current = {
                                mode: 'rotate',
                                elId: el.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                orig: { ...el },
                              };
                            }}
                            style={{
                              position: 'absolute',
                              top: -Math.max(36, 36 / zoom),
                              left: '50%',
                              transform: 'translateX(-50%)',
                              width: Math.max(24, 24 / zoom),
                              height: Math.max(24, 24 / zoom),
                              borderRadius: '50%',
                              backgroundColor: '#6254E8',
                              color: '#FFFFFF',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'grab',
                            }}
                          >
                            <RotateCw style={{ width: Math.max(12, 12 / zoom), height: Math.max(12, 12 / zoom) }} />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* BOTTOM STATUS / PAGE BAR */}
          <div className="h-12 shrink-0 bg-white border-t border-slate-200 px-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {pages.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => { setActivePageIdx(idx); setSelectedId(null); }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap border transition ${
                    idx === activePageIdx
                      ? 'bg-[#EEEAFE] border-[#6254E8] text-[#6254E8]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {p.name || `Page ${idx + 1}`}
                </button>
              ))}
              <button
                onClick={() => {
                  const np: DesignPage = { id: uid(), name: `Page ${pages.length + 1}`, backgroundColor: '#FFFFFF', elements: [] };
                  commitPages([...pages, np]);
                  setActivePageIdx(pages.length);
                }}
                className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-[#6254E8] hover:text-[#6254E8]"
              >
                + Page
              </button>
              {pages.length > 1 && (
                <button
                  onClick={() => {
                    const next = pages.filter((_, i) => i !== activePageIdx);
                    commitPages(next);
                    setActivePageIdx(Math.max(0, activePageIdx - 1));
                  }}
                  title="Delete current page"
                  className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 text-xs">
              <button
                onClick={() => setShowGrid(!showGrid)}
                className={`rounded-lg p-1.5 ${showGrid ? 'bg-[#EEEAFE] text-[#6254E8]' : 'text-slate-500 hover:bg-slate-100'}`}
                title="Toggle Grid"
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setShowSafeMargin(!showSafeMargin)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${showSafeMargin ? 'bg-[#EEEAFE] text-[#6254E8]' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                Margins
              </button>
              <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                <button onClick={() => setZoom((z) => Math.max(0.15, Math.round((z - 0.1) * 100) / 100))} className="p-1 hover:bg-slate-100 rounded">
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="w-11 text-center font-mono text-[11px] font-bold">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.1) * 100) / 100))} className="p-1 hover:bg-slate-100 rounded">
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button onClick={fitToViewport} title="Fit Canvas" className="p-1 hover:bg-slate-100 rounded">
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT INSPECTOR PANEL */}
        <aside className="hidden md:block w-68 shrink-0 bg-white border-l border-slate-200 overflow-y-auto p-4 space-y-5">
          {selectedEl ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#6254E8] truncate">
                  {selectedEl.name}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => duplicateElement(selectedEl.id)} title="Duplicate" className="p-1.5 rounded-lg hover:bg-slate-100">
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => deleteElement(selectedEl.id)} title="Delete" className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Position & Size */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Position & Dimensions</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { k: 'x' as const, label: 'X' },
                    { k: 'y' as const, label: 'Y' },
                    { k: 'width' as const, label: 'W' },
                    { k: 'height' as const, label: 'H' },
                  ].map((f) => (
                    <div key={f.k} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5">
                      <span className="text-[10px] font-bold text-slate-400">{f.label}</span>
                      <input
                        type="number"
                        value={Math.round(selectedEl[f.k])}
                        onChange={(e) => updateElement(selectedEl.id, { [f.k]: Number(e.target.value) })}
                        className="w-full font-mono text-xs focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <button onClick={() => updateElement(selectedEl.id, { x: Math.round(widthPx / 2 - selectedEl.width / 2) })} className="flex-1 rounded-lg border border-slate-200 py-1 text-[10px] font-semibold hover:bg-slate-50">Center H</button>
                  <button onClick={() => updateElement(selectedEl.id, { y: Math.round(heightPx / 2 - selectedEl.height / 2) })} className="flex-1 rounded-lg border border-slate-200 py-1 text-[10px] font-semibold hover:bg-slate-50">Center V</button>
                </div>
              </div>

              {/* Rotation & Opacity */}
              <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>Opacity</span><span>{Math.round((selectedEl.opacity ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={selectedEl.opacity ?? 1}
                  onChange={(e) => updateElement(selectedEl.id, { opacity: Number(e.target.value) }, false)}
                  className="w-full accent-[#6254E8]"
                />
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>Rotation</span><span>{selectedEl.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={selectedEl.rotation || 0}
                  onChange={(e) => updateElement(selectedEl.id, { rotation: Number(e.target.value) }, false)}
                  className="w-full accent-[#6254E8]"
                />
              </div>

              {/* Color & Border */}
              {selectedEl.type !== 'image' && (
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Appearance</label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600 w-12">Fill</span>
                    <input
                      type="color"
                      value={selectedEl.fill && selectedEl.fill !== 'transparent' ? selectedEl.fill : '#6254E8'}
                      onChange={(e) => updateElement(selectedEl.id, { fill: e.target.value })}
                      className="h-8 w-10 rounded border border-slate-200 cursor-pointer"
                    />
                    <input
                      value={selectedEl.fill || ''}
                      onChange={(e) => updateElement(selectedEl.id, { fill: e.target.value })}
                      className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  {(selectedEl.type === 'rect' || selectedEl.type === 'circle' || selectedEl.type === 'badge') && (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600 w-12">{selectedEl.type === 'badge' ? 'Text' : 'Stroke'}</span>
                        <input
                          type="color"
                          value={selectedEl.stroke || '#FFFFFF'}
                          onChange={(e) => updateElement(selectedEl.id, { stroke: e.target.value })}
                          className="h-8 w-10 rounded border border-slate-200 cursor-pointer"
                        />
                        {selectedEl.type !== 'badge' && (
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={selectedEl.strokeWidth || 0}
                            onChange={(e) => updateElement(selectedEl.id, { strokeWidth: Number(e.target.value) })}
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                        )}
                      </div>
                      {selectedEl.type === 'rect' && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-600 w-12">Radius</span>
                          <input
                            type="range"
                            min={0}
                            max={120}
                            value={selectedEl.borderRadius || 0}
                            onChange={(e) => updateElement(selectedEl.id, { borderRadius: Number(e.target.value) }, false)}
                            className="flex-1 accent-[#6254E8]"
                          />
                        </div>
                      )}
                    </>
                  )}
                  <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedEl.shadow)}
                      onChange={(e) => updateElement(selectedEl.id, { shadow: e.target.checked })}
                    />
                    Drop Shadow Effect
                  </label>
                </div>
              )}

              {/* Typography */}
              {(selectedEl.type === 'text' || selectedEl.type === 'badge') && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Typography</label>
                  <textarea
                    rows={2}
                    value={selectedEl.text || ''}
                    onChange={(e) => updateElement(selectedEl.id, { text: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs"
                  />
                  <select
                    value={selectedEl.fontFamily || FONT_OPTIONS[0].value}
                    onChange={(e) => updateElement(selectedEl.id, { fontFamily: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.label} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600">Size</span>
                    <input
                      type="number"
                      min={10}
                      max={260}
                      value={selectedEl.fontSize || 32}
                      onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => updateElement(selectedEl.id, { fontWeight: selectedEl.fontWeight === '700' || selectedEl.fontWeight === '800' ? '400' : '700' })}
                      className={`p-1.5 rounded border ${selectedEl.fontWeight === '700' || selectedEl.fontWeight === '800' ? 'bg-[#EEEAFE] border-[#6254E8] text-[#6254E8]' : 'border-slate-200'}`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => updateElement(selectedEl.id, { fontStyle: selectedEl.fontStyle === 'italic' ? 'normal' : 'italic' })}
                      className={`p-1.5 rounded border ${selectedEl.fontStyle === 'italic' ? 'bg-[#EEEAFE] border-[#6254E8] text-[#6254E8]' : 'border-slate-200'}`}
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => updateElement(selectedEl.id, { textDecoration: selectedEl.textDecoration === 'underline' ? 'none' : 'underline' })}
                      className={`p-1.5 rounded border ${selectedEl.textDecoration === 'underline' ? 'bg-[#EEEAFE] border-[#6254E8] text-[#6254E8]' : 'border-slate-200'}`}
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {(['left', 'center', 'right'] as const).map((al) => (
                      <button
                        key={al}
                        onClick={() => updateElement(selectedEl.id, { textAlign: al })}
                        className={`flex-1 py-1.5 rounded border flex justify-center ${selectedEl.textAlign === al ? 'bg-[#EEEAFE] border-[#6254E8] text-[#6254E8]' : 'border-slate-200'}`}
                      >
                        {al === 'left' ? <AlignLeft className="h-3.5 w-3.5" /> : al === 'center' ? <AlignRight className="h-3.5 w-3.5 hidden" /> : null}
                        {al === 'center' && <AlignCenter className="h-3.5 w-3.5" />}
                        {al === 'right' && <AlignRight className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Canvas Settings</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-slate-400">Width ({unit})</label>
                  <input
                    type="number"
                    value={widthVal}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setWidthVal(v);
                      setWidthPx(convertToPx(v, unit, dpi));
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400">Height ({unit})</label>
                  <input
                    type="number"
                    value={heightVal}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setHeightVal(v);
                      setHeightPx(convertToPx(v, unit, dpi));
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 mt-0.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-slate-400">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => {
                      const u = e.target.value as 'px' | 'in' | 'cm' | 'mm';
                      setUnit(u);
                      setWidthPx(convertToPx(widthVal, u, dpi));
                      setHeightPx(convertToPx(heightVal, u, dpi));
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 mt-0.5"
                  >
                    <option value="px">Pixels (px)</option>
                    <option value="in">Inches (in)</option>
                    <option value="cm">Centimeters (cm)</option>
                    <option value="mm">Millimeters (mm)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400">Print DPI</label>
                  <select
                    value={dpi}
                    onChange={(e) => setDpi(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 mt-0.5"
                  >
                    <option value={72}>72 DPI (Web)</option>
                    <option value={150}>150 DPI (Banner)</option>
                    <option value={300}>300 DPI (Print)</option>
                  </select>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Canvas resolution: <strong>{widthPx} × {heightPx} px</strong>
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Click any element on the canvas to edit position, size, rotation, color, shadow, or typography. Double-click text to edit inline.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* FULL-SCREEN PREVIEW MODAL */}
      {previewOpen && (
        <div className="fixed inset-0 z-[70] bg-black/90 flex flex-col items-center justify-center p-8">
          <button
            onClick={() => setPreviewOpen(false)}
            className="absolute top-5 right-5 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="relative shadow-2xl overflow-hidden"
            style={{
              width: widthPx,
              height: heightPx,
              transform: `scale(${Math.min((window.innerWidth - 100) / widthPx, (window.innerHeight - 120) / heightPx, 1)})`,
              backgroundColor: activePage.backgroundColor,
              backgroundImage: activePage.backgroundGradient || undefined,
            }}
          >
            {activePage.backgroundImage && (
              <img src={activePage.backgroundImage} alt="" className="absolute inset-0 w-full h-full object-cover" />
            )}
            {activePage.elements.filter((e) => !e.hidden).map((el) => (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  opacity: el.opacity ?? 1,
                  transform: `rotate(${el.rotation || 0}deg)`,
                }}
              >
                {el.type === 'rect' && (
                  <div className="w-full h-full" style={{ backgroundColor: el.fill, border: el.stroke && el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke}` : undefined, borderRadius: el.borderRadius }} />
                )}
                {el.type === 'circle' && <div className="w-full h-full rounded-full" style={{ backgroundColor: el.fill }} />}
                {el.type === 'badge' && (
                  <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: el.fill, borderRadius: el.borderRadius ?? 999, color: el.stroke || '#fff', fontFamily: el.fontFamily, fontSize: el.fontSize, fontWeight: el.fontWeight }}>
                    {el.text}
                  </div>
                )}
                {el.type === 'image' && el.src && <img src={el.src} alt="" className="w-full h-full" style={{ objectFit: el.objectFit || 'contain' }} />}
                {el.type === 'svg' && <SvgElementGraphic el={el} />}
                {el.type === 'text' && (
                  <div className="w-full h-full whitespace-pre-wrap" style={{ color: el.fill, fontFamily: el.fontFamily, fontSize: el.fontSize, fontWeight: el.fontWeight, fontStyle: el.fontStyle, textAlign: el.textAlign, lineHeight: el.lineHeight }}>
                    {el.text}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VERSION HISTORY MODAL */}
      {versionsOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#17172B]">Version History</h3>
              <button onClick={() => setVersionsOpen(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {versions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No version snapshots yet.</p>
              ) : (
                versions.map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">v{v.version_number} — {v.label || 'Saved'}</p>
                      <p className="text-[10px] text-slate-400">{new Date(v.created_at).toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => handleRestoreVersion(v.id)}
                      className="rounded-lg bg-[#EEEAFE] px-3 py-1 text-[11px] font-bold text-[#6254E8] hover:bg-[#6254E8] hover:text-white"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
