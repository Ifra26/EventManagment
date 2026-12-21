import { ChangeEvent, PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive, ArrowDown, ArrowUp, Copy, Download, Grid2X2, ImagePlus, Layers3, Loader2, Lock, Maximize2,
  MoreHorizontal, Palette, Plus, Redo2, Save, Search, Sparkles, Trash2, Type, Undo2, Unlock,
  Upload, WandSparkles,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { apiFetch, uploadFile } from '../lib/api';
import type { Event } from '../types';

type Unit = 'px' | 'mm' | 'cm' | 'in';
type Kind = 'text' | 'rect' | 'circle' | 'image' | 'line';
type StudioElement = {
  id: string; type: Kind; x: number; y: number; width?: number; height?: number; text?: string; src?: string;
  fill?: string; stroke?: string; strokeWidth?: number; fontSize?: number; fontFamily?: string; fontWeight?: string;
  opacity?: number; rotation?: number; locked?: boolean; textAnchor?: 'start' | 'middle' | 'end';
  letterSpacing?: number; lineHeight?: number; shadow?: boolean; radius?: number; borderRadius?: number;
};
type Project = { background: string; elements: StudioElement[]; safeMargin: number; grid: boolean };
type Design = {
  id: string; event_id: string; name: string; category: string; status: string; width: number; height: number; unit: Unit;
  project_json: string; preview_url: string; ai_prompt: string; is_ai_generated: number; is_favorite: number; is_archived: number;
  created_at: string; updated_at: string; version_count?: number;
};

const categories = [
  ['Event Backdrops', 'Event Branding & Stage Designs', 'Presentation screen · custom'], ['Stage Backgrounds', 'Event Branding & Stage Designs', 'Presentation screen'],
  ['Event Posters', 'Promotional Materials', 'A3 poster'], ['Social Media Posts', 'Promotional Materials', 'Instagram post'],
  ['Instagram Stories', 'Promotional Materials', '1080 × 1920 px'], ['Event Invitations', 'Promotional Materials', '5 × 7 in'],
  ['Roll-up Standees', 'Printing & Display Materials', 'Custom print'], ['Directional Signs', 'Printing & Display Materials', 'A4 landscape'],
  ['Participation Certificates', 'Certificates & Recognition', 'A4 landscape'], ['Winner Certificates', 'Certificates & Recognition', 'A4 landscape'],
  ['ID Cards', 'Event Stationery', '85 × 55 mm'], ['VIP Passes', 'Event Stationery', '85 × 55 mm'], ['Create Anything', 'Custom Designs', 'Start from a blank canvas'],
] as const;

const presets: Record<string, { width: number; height: number; unit: Unit }> = {
  'Social Media Posts': { width: 1080, height: 1080, unit: 'px' }, 'Instagram Stories': { width: 1080, height: 1920, unit: 'px' },
  'Event Posters': { width: 297, height: 420, unit: 'mm' }, 'Participation Certificates': { width: 297, height: 210, unit: 'mm' },
  'Winner Certificates': { width: 297, height: 210, unit: 'mm' }, 'ID Cards': { width: 85, height: 55, unit: 'mm' }, 'VIP Passes': { width: 85, height: 55, unit: 'mm' },
  'Stage Backgrounds': { width: 1920, height: 1080, unit: 'px' }, 'Event Backdrops': { width: 1920, height: 1080, unit: 'px' },
  'Directional Signs': { width: 297, height: 210, unit: 'mm' }, 'Event Invitations': { width: 5, height: 7, unit: 'in' },
};

const palettes = [
  { name: 'Black & Gold', values: ['#101014', '#d7a82d', '#fff9e8'] }, { name: 'Navy & Silver', values: ['#091a37', '#aebdce', '#ffffff'] },
  { name: 'Royal Blue', values: ['#1549b7', '#ffffff', '#c9dbff'] }, { name: 'Burgundy & Gold', values: ['#651b31', '#d4a33b', '#fff8e6'] },
  { name: 'Emerald', values: ['#075a4e', '#f4fbf8', '#35aa7c'] }, { name: 'Futuristic Neon', values: ['#100923', '#e638ff', '#59f1ee'] },
];

function uid() { return crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`; }
function parseProject(raw: string | Project | undefined): Project {
  try { const p = typeof raw === 'string' ? JSON.parse(raw) : raw; if (p?.elements) return p as Project; } catch { /* empty */ }
  return { background: '#ffffff', elements: [], safeMargin: 48, grid: true };
}
function makeProject(name: string, event: Event | null, palette = palettes[0].values): Project {
  const title = name === 'Create Anything' ? (event?.name || 'Your next big idea') : `${event?.name || 'EVENT'}\n${name.toUpperCase()}`;
  return { background: palette[0], safeMargin: 56, grid: true, elements: [
    { id: uid(), type: 'rect', x: 0, y: 0, width: 1080, height: 1080, fill: palette[0] },
    { id: uid(), type: 'rect', x: 64, y: 74, width: 9, height: 470, fill: palette[1], opacity: .95 },
    { id: uid(), type: 'circle', x: 770, y: -130, width: 430, height: 430, fill: palette[1], opacity: .16 },
    { id: uid(), type: 'circle', x: 865, y: 660, width: 280, height: 280, fill: palette[1], opacity: .1 },
    { id: uid(), type: 'text', x: 96, y: 125, text: event?.category?.toUpperCase() || 'EVENT EXPERIENCE', fill: palette[1], fontSize: 19, fontFamily: 'Arial', fontWeight: '700', letterSpacing: 4 },
    { id: uid(), type: 'text', x: 96, y: 235, text: title, fill: palette[2], fontSize: 74, fontFamily: 'Georgia', fontWeight: '700', lineHeight: 1.1, shadow: true },
    { id: uid(), type: 'text', x: 100, y: 430, text: [event?.start_date, event?.venue].filter(Boolean).join('  •  ') || 'ADD YOUR EVENT DETAILS', fill: palette[1], fontSize: 24, fontFamily: 'Arial', fontWeight: '600', letterSpacing: 1 },
    { id: uid(), type: 'line', x: 100, y: 480, width: 420, height: 0, stroke: palette[1], strokeWidth: 3, opacity: .75 },
  ] };
}
function hex(value: string) { return /^#[0-9a-f]{6}$/i.test(value) ? value : '#101014'; }

export function DesignStudioPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState<Event | null>(null);
  const [designs, setDesigns] = useState<Design[]>([]);
  const [versions, setVersions] = useState<Array<{ version_number: number; created_at: string }>>([]);
  const [screen, setScreen] = useState<'home' | 'editor' | 'library'>('home');
  const [design, setDesign] = useState<Design | null>(null);
  const [project, setProject] = useState<Project>(makeProject('Create Anything', null));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<Project[]>([]);
  const [future, setFuture] = useState<Project[]>([]);
  const [zoom, setZoom] = useState(55);
  const [panel, setPanel] = useState<'templates' | 'elements' | 'text' | 'uploads' | 'background' | 'layers' | 'brand'>('templates');
  const [prompt, setPrompt] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [showGrid, setShowGrid] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; ex: number; ey: number; before: Project } | null>(null);

  const selected = project.elements.find((item) => item.id === selectedId) || null;
  const dimensions = design ? { width: design.width, height: design.height, unit: design.unit } : { width: 1080, height: 1080, unit: 'px' as Unit };
  const ratio = dimensions.width / dimensions.height;

  const load = async () => {
    if (!eventId) return;
    const [eventRes, designsRes] = await Promise.all([
      apiFetch<{ event: Event }>(`/api/events/${eventId}`), apiFetch<{ designs: Design[] }>(`/api/events/${eventId}/designs`),
    ]);
    setEvent(eventRes.event); setDesigns(designsRes.designs);
  };
  useEffect(() => { load().catch((e) => setNotice(e.message)); }, [eventId]);

  const mutate = (updater: (p: Project) => Project) => {
    setProject((current) => { setHistory((h) => [...h.slice(-29), current]); setFuture([]); return updater(current); });
  };
  const updateElement = (id: string, patch: Partial<StudioElement>) => mutate((p) => ({ ...p, elements: p.elements.map((el) => el.id === id ? { ...el, ...patch } : el) }));
  const addElement = (item: StudioElement) => { mutate((p) => ({ ...p, elements: [...p.elements, item] })); setSelectedId(item.id); };
  const loadVersions = async (item: Design) => {
    if (!eventId || !item.id) return setVersions([]);
    const res = await apiFetch<{ versions: Array<{ version_number: number; created_at: string }> }>(`/api/events/${eventId}/designs/${item.id}`);
    setVersions(res.versions);
  };
  const startNew = (category = 'Create Anything') => {
    const p = makeProject(category, event);
    const preset = presets[category] || { width: 1080, height: 1080, unit: 'px' as Unit };
    setDesign({ id: '', event_id: eventId || '', name: category === 'Create Anything' ? 'Untitled design' : `${event?.name || 'Event'} ${category}`, category, status: 'Draft', ...preset, project_json: JSON.stringify(p), preview_url: '', ai_prompt: '', is_ai_generated: 0, is_favorite: 0, is_archived: 0, created_at: '', updated_at: '' });
    setProject(p); setSelectedId(null); setHistory([]); setFuture([]); setVersions([]); setScreen('editor'); setPanel('templates');
  };
  const openDesign = (item: Design) => { setDesign(item); setProject(parseProject(item.project_json)); setSelectedId(null); setHistory([]); setFuture([]); setScreen('editor'); loadVersions(item).catch((e) => setNotice(e.message)); };
  const save = async () => {
    if (!eventId || !design) return;
    setSaving(true); setNotice('');
    const payload = { name: design.name || 'Untitled design', category: design.category, status: design.status, width: design.width, height: design.height, unit: design.unit, project_json: project, ai_prompt: design.ai_prompt, is_ai_generated: design.is_ai_generated };
    try {
      const res = design.id ? await apiFetch<{ design: Design }>(`/api/events/${eventId}/designs/${design.id}`, { method: 'PUT', body: JSON.stringify(payload) }) : await apiFetch<{ design: Design }>(`/api/events/${eventId}/designs`, { method: 'POST', body: JSON.stringify(payload) });
      setDesign(res.design); setNotice('Design saved. A restorable version was created.'); await load(); await loadVersions(res.design);
    } catch (e: any) { setNotice(e.message); } finally { setSaving(false); }
  };
  const aiGenerate = async () => {
    if (!eventId || !prompt.trim() || !design) return;
    setGenerating(true); setNotice('');
    const context = event ? ` Event context: ${event.name}; ${event.category}; ${event.start_date}; ${event.venue}; brand colors ${event.theme_color} and ${event.accent_color}.` : '';
    try {
      const res = await apiFetch<{ url: string }>(`/api/events/${eventId}/designs/generate/ai`, { method: 'POST', body: JSON.stringify({ prompt: `${prompt.trim()}${context}`, size: '1024x1024', referenceUrl }) });
      addElement({ id: uid(), type: 'image', x: 0, y: 0, width: 1080, height: 1080, src: res.url, opacity: .72 });
      setDesign((d) => d ? { ...d, ai_prompt: prompt, is_ai_generated: 1 } : d); setNotice('AI asset added as an editable layer. Select it to reposition, resize, or blend it.');
    } catch (e: any) { setNotice(e.message); } finally { setGenerating(false); }
  };
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { const asset = await uploadFile(file); addElement({ id: uid(), type: 'image', x: 150, y: 150, width: 360, height: 250, src: asset.url, opacity: 1 }); setReferenceUrl(asset.url); setNotice(`${file.name} added as an editable image layer and set as your AI reference.`); } catch (err: any) { setNotice(err.message); }
    e.target.value = '';
  };
  const applyPalette = (colors: string[]) => mutate((p) => ({ ...p, background: colors[0], elements: p.elements.map((el, i) => ({ ...el, fill: el.type === 'text' ? colors[i % 2 ? 1 : 2] : i === 0 && el.type === 'rect' ? colors[0] : el.fill })) }));
  const useEventInformation = () => {
    if (!event) return;
    mutate((p) => ({ ...p, elements: p.elements.map((el) => el.type === 'text' ? { ...el, text: (el.text || '').replace(/EVENT/g, event.name.toUpperCase()).replace('ADD YOUR EVENT DETAILS', `${event.start_date}  •  ${event.venue}`) } : el) }));
    setNotice('Event name, date, venue, and brand colours are now applied to this design.');
  };
  const exportCanvas = async (format: 'svg' | 'png' | 'pdf') => {
    const node = svgRef.current; if (!node || !design) return;
    const clone = node.cloneNode(true) as SVGSVGElement; clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', String(design.width)); clone.setAttribute('height', String(design.height));
    const svg = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    if (format === 'svg') return downloadBlob(blob, `${design.name}.svg`);
    const url = URL.createObjectURL(blob); const image = new Image();
    image.onload = () => { const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(design.width)); canvas.height = Math.max(1, Math.round(design.height)); const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0, canvas.width, canvas.height); URL.revokeObjectURL(url);
      if (format === 'png') canvas.toBlob((out) => out && downloadBlob(out, `${design.name}.png`), 'image/png');
      else { const png = canvas.toDataURL('image/png'); const orientation = design.width > design.height ? 'landscape' : 'portrait'; const pdf = new jsPDF({ orientation, unit: 'px', format: [design.width, design.height] }); pdf.addImage(png, 'PNG', 0, 0, design.width, design.height); pdf.save(`${design.name}.pdf`); }
    }; image.onerror = () => { URL.revokeObjectURL(url); setNotice('Export failed because a canvas asset could not be loaded. Try SVG export.'); }; image.src = url;
  };
  const duplicate = async (item: Design) => { if (!eventId) return; const res = await apiFetch<{ design: Design }>(`/api/events/${eventId}/designs/${item.id}/duplicate`, { method: 'POST' }); await load(); openDesign(res.design); };
  const restoreVersion = async (version: number) => {
    if (!eventId || !design?.id) return;
    const res = await apiFetch<{ version: { project_json: string } }>(`/api/events/${eventId}/designs/${design.id}/versions/${version}`);
    const next = parseProject(res.version.project_json); setHistory((h) => [...h.slice(-29), project]); setFuture([]); setProject(next); setNotice(`Version ${version} restored to the canvas. Save to keep it as the latest version.`);
  };
  const toggleFlag = async (item: Design, key: 'is_favorite' | 'is_archived') => { if (!eventId) return; await apiFetch(`/api/events/${eventId}/designs/${item.id}`, { method: 'PUT', body: JSON.stringify({ [key]: !item[key] }) }); await load(); };
  const deleteDesign = async (item: Design) => { if (!eventId || !confirm(`Delete “${item.name}”? This cannot be undone.`)) return; await apiFetch(`/api/events/${eventId}/designs/${item.id}`, { method: 'DELETE' }); await load(); };
  const pointerDown = (e: PointerEvent<SVGElement>, item: StudioElement) => { if (item.locked) return; e.stopPropagation(); setSelectedId(item.id); drag.current = { id: item.id, x: e.clientX, y: e.clientY, ex: item.x, ey: item.y, before: project }; e.currentTarget.setPointerCapture(e.pointerId); };
  const pointerMove = (e: PointerEvent<SVGSVGElement>) => { const d = drag.current; if (!d || !svgRef.current) return; const rect = svgRef.current.getBoundingClientRect(); const dx = ((e.clientX - d.x) / rect.width) * 1080; const dy = ((e.clientY - d.y) / rect.height) * (1080 / ratio); setProject((p) => ({ ...p, elements: p.elements.map((x) => x.id === d.id ? { ...x, x: d.ex + dx, y: d.ey + dy } : x) })); };
  const pointerUp = () => { if (drag.current) { const before = drag.current.before; setHistory((h) => [...h.slice(-29), before]); setFuture([]); } drag.current = null; };

  const filteredDesigns = useMemo(() => designs.filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(search.toLowerCase())), [designs, search]);
  if (!eventId) return null;

  if (screen !== 'editor') return <div className="mx-auto max-w-[1500px] p-5 sm:p-8 space-y-8">
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 px-6 py-9 sm:px-10 text-white shadow-xl">
      <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" /><div className="absolute right-36 bottom-0 h-48 w-48 rounded-full bg-cyan-400/15 blur-3xl" />
      <div className="relative max-w-3xl"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100"><Sparkles className="h-3.5 w-3.5" /> Eventra Creative Suite</span>
        <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Design every event moment, beautifully.</h1><p className="mt-3 text-sm leading-6 text-indigo-100/85">Create print-ready event branding, social assets, certificates and credentials in one editable workspace.</p>
        <div className="mt-6 flex flex-wrap gap-3"><button onClick={() => startNew()} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-900 shadow hover:bg-indigo-50"><Plus className="h-4 w-4" /> Create new design</button><button onClick={() => { startNew(); setPanel('templates'); }} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/15"><WandSparkles className="h-4 w-4" /> AI Design Generator</button></div>
      </div>
    </section>
    {notice && <p className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">{notice}</p>}
    <section className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="font-bold text-slate-900">Create with AI</h2><p className="mt-1 text-xs text-slate-500">Generate an original visual, then fine-tune every editable layer.</p></div><Sparkles className="h-5 w-5 text-violet-600" /></div><button onClick={() => startNew('Create Anything')} className="mt-5 w-full rounded-xl border border-dashed border-indigo-300 bg-indigo-50/60 px-4 py-5 text-left hover:bg-indigo-50"><span className="text-sm font-bold text-indigo-800">Describe the design you want to create</span><span className="mt-1 block text-xs text-slate-500">Backdrops, invitations, social campaigns, awards, signs — anything.</span></button></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-slate-900">Continue creating</h2><div className="mt-4 space-y-3">{designs.slice(0, 3).map((d) => <button key={d.id} onClick={() => openDesign(d)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-50"><div className="h-10 w-12 rounded-lg" style={{ background: parseProject(d.project_json).background }} /><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-800">{d.name}</b><small className="text-slate-500">{d.category} · v{d.version_count || 1}</small></span><ArrowUp className="h-4 w-4 rotate-45 text-slate-400" /></button>)}{!designs.length && <p className="py-6 text-center text-sm text-slate-400">Your saved designs will appear here.</p>}</div></div></section>
    <section><div className="mb-4 flex items-center justify-between"><div><h2 className="text-xl font-black text-slate-900">Start with a design type</h2><p className="text-sm text-slate-500">Smart dimensions and print guidance are set automatically.</p></div><Link to={`/events/${eventId}/certificates`} className="text-sm font-bold text-indigo-600 hover:underline">Bulk certificate issuance →</Link></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{categories.map(([name, group, detail]) => <button key={name} onClick={() => startNew(name)} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"><div className="mb-7 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-700"><Palette className="h-4 w-4" /></div><b className="block text-sm text-slate-900">{name}</b><span className="mt-1 block text-xs text-slate-500">{group}</span><span className="mt-3 block text-[11px] font-medium text-indigo-600">{detail}</span></button>)}</div></section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-slate-900">My Designs</h2><p className="text-xs text-slate-500">Saved projects, AI concepts, and versioned drafts.</p></div><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search designs" className="rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-400" /></div></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filteredDesigns.map((d) => <div key={d.id} className="overflow-hidden rounded-xl border border-slate-200"><button onClick={() => openDesign(d)} className="flex w-full gap-3 p-3 text-left hover:bg-slate-50"><div className="h-16 w-20 shrink-0 rounded-lg" style={{ background: parseProject(d.project_json).background }} /><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-800">{d.name}</b><small className="block truncate text-slate-500">{d.category}{d.is_ai_generated ? ' · AI' : ''}</small><small className="text-slate-400">v{d.version_count || 1} · {new Date(d.updated_at).toLocaleDateString()}</small></span></button><div className="flex border-t border-slate-100 px-2 py-1 text-xs"><button onClick={() => toggleFlag(d, 'is_favorite')} className="flex-1 p-1 text-slate-500 hover:text-amber-600">{d.is_favorite ? '★ Favorited' : '☆ Favorite'}</button><button onClick={() => duplicate(d)} className="p-1 text-slate-500 hover:text-indigo-600"><Copy className="h-3.5 w-3.5" /></button><button onClick={() => toggleFlag(d, 'is_archived')} className="p-1 text-slate-500 hover:text-indigo-600"><Archive className="h-3.5 w-3.5" /></button><button onClick={() => deleteDesign(d)} className="p-1 text-slate-500 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></div></div>)}{filteredDesigns.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">No designs match your search yet.</p>}</div></section>
  </div>;

  return <div className="h-[calc(100vh-4rem)] min-h-[680px] overflow-hidden bg-slate-100">
    <header className="flex h-14 items-center gap-2 border-b border-slate-200 bg-white px-3 shadow-sm"><button onClick={() => setScreen('home')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">←</button><input value={design?.name || ''} onChange={(e) => setDesign((d) => d ? { ...d, name: e.target.value } : d)} className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1.5 text-sm font-bold text-slate-800 outline-none hover:border-slate-200 focus:border-indigo-400" />{versions.length > 0 && <select defaultValue="" onChange={(e) => e.target.value && restoreVersion(Number(e.target.value))} className="hidden rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 lg:block"><option value="">Version {versions[0].version_number}</option>{versions.map((v) => <option key={v.version_number} value={v.version_number}>Restore v{v.version_number}</option>)}</select>}<span className="hidden text-xs text-slate-400 md:block">{design?.width} × {design?.height} {design?.unit}</span><button onClick={() => setHistory((h) => { if (!h.length) return h; const previous = h[h.length - 1]; setFuture((f) => [project, ...f]); setProject(previous); return h.slice(0, -1); })} disabled={!history.length} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button><button onClick={() => setFuture((f) => { if (!f.length) return f; const next = f[0]; setHistory((h) => [...h, project]); setProject(next); return f.slice(1); })} disabled={!future.length} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button><button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60">{saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}{saving ? 'Saving' : 'Save'}</button><div className="group relative"><button className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"><Download className="h-3.5 w-3.5" /> Export</button><div className="invisible absolute right-0 top-full z-30 mt-1 w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-xl group-hover:visible"><button onClick={() => exportCanvas('png')} className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50">PNG image</button><button onClick={() => exportCanvas('pdf')} className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50">Print PDF</button><button onClick={() => exportCanvas('svg')} className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50">Editable SVG</button></div></div></header>
    {notice && <div className="absolute z-20 left-1/2 top-20 max-w-xl -translate-x-1/2 rounded-xl border border-indigo-200 bg-white px-4 py-2 text-xs text-indigo-800 shadow-lg">{notice}</div>}
    <div className="grid h-[calc(100%-3.5rem)] grid-cols-[230px_minmax(0,1fr)_260px]">
      <aside className="overflow-y-auto border-r border-slate-200 bg-white"><div className="flex border-b border-slate-100">{([['templates', Grid2X2], ['elements', MoreHorizontal], ['text', Type], ['uploads', Upload], ['background', Palette], ['layers', Layers3], ['brand', Sparkles]] as const).map(([id, Icon]) => <button key={id} title={id === 'brand' ? 'Brand Kit' : id} onClick={() => setPanel(id)} className={`flex-1 p-3 ${panel === id ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-500'}`}><Icon className="mx-auto h-4 w-4" /></button>)}</div><div className="p-4">
        {panel === 'templates' && <div className="space-y-3"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Templates</h3><p className="text-xs leading-5 text-slate-500">Every template is built from editable text and vector layers.</p>{palettes.slice(0, 4).map((p) => <button key={p.name} onClick={() => { const np = makeProject(design?.category || 'Create Anything', event, p.values); mutate(() => np); }} className="w-full rounded-xl border border-slate-200 p-3 text-left hover:border-indigo-300"><span className="flex gap-1">{p.values.map((c) => <i key={c} className="h-4 w-4 rounded-full" style={{ background: c }} />)}</span><b className="mt-2 block text-xs">{p.name} event template</b></button>)}</div>}
        {panel === 'elements' && <div className="space-y-3"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Shapes & elements</h3><button onClick={() => addElement({ id: uid(), type: 'rect', x: 180, y: 180, width: 240, height: 140, fill: '#4f46e5', opacity: 1 })} className="studio-btn">Add rectangle</button><button onClick={() => addElement({ id: uid(), type: 'circle', x: 240, y: 240, width: 160, height: 160, fill: '#f59e0b', opacity: 1 })} className="studio-btn">Add circle</button><button onClick={() => addElement({ id: uid(), type: 'line', x: 160, y: 450, width: 300, height: 0, stroke: '#ffffff', strokeWidth: 8 })} className="studio-btn">Add divider line</button></div>}
        {panel === 'text' && <div className="space-y-3"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Text</h3><button onClick={() => addElement({ id: uid(), type: 'text', x: 140, y: 500, text: 'Add a heading', fill: '#ffffff', fontSize: 52, fontWeight: '700', fontFamily: 'Arial' })} className="studio-btn">Add heading</button><button onClick={() => addElement({ id: uid(), type: 'text', x: 140, y: 590, text: 'Add body text here', fill: '#ffffff', fontSize: 26, fontWeight: '400', fontFamily: 'Arial' })} className="studio-btn">Add body text</button><button onClick={useEventInformation} className="studio-btn text-indigo-700">Use My Event Information</button><p className="text-[11px] leading-4 text-slate-400">Use placeholders in certificate designs: {'{participant_name}'}, {'{event_name}'}, {'{award_title}'}.</p></div>}
        {panel === 'uploads' && <div className="space-y-3"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Uploads</h3><label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-indigo-300 bg-indigo-50 p-5 text-center text-xs font-bold text-indigo-700"><ImagePlus className="mb-2 h-5 w-5" /> Upload logo, image or reference<input className="hidden" type="file" accept="image/*" onChange={upload} /></label>{referenceUrl && <div className="rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-700">AI reference ready <button onClick={() => setReferenceUrl('')} className="ml-1 font-bold underline">Clear</button></div>}<p className="text-[11px] leading-4 text-slate-400">Images are saved in your existing secured asset storage and remain editable as layers. A reference is sent to the AI edit endpoint when you generate.</p></div>}
        {panel === 'background' && <div className="space-y-3"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Color theme</h3><input type="color" value={hex(project.background)} onChange={(e) => mutate((p) => ({ ...p, background: e.target.value, elements: p.elements.map((el, i) => i === 0 && el.type === 'rect' ? { ...el, fill: e.target.value } : el) }))} className="h-10 w-full rounded" />{palettes.map((p) => <button key={p.name} onClick={() => applyPalette(p.values)} className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-2 text-xs hover:border-indigo-300"><span>{p.name}</span><span className="flex gap-1">{p.values.map((c) => <i key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />)}</span></button>)}</div>}
        {panel === 'layers' && <div><h3 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">Layers</h3><div className="space-y-1">{[...project.elements].reverse().map((el) => <button key={el.id} onClick={() => setSelectedId(el.id)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs ${el.id === selectedId ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-50'}`}><Layers3 className="h-3.5 w-3.5" /><span className="truncate">{el.type === 'text' ? el.text : el.type}</span>{el.locked && <Lock className="ml-auto h-3 w-3" />}</button>)}</div></div>}
        {panel === 'brand' && <div className="space-y-4"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Event Brand Kit</h3>{event?.logo_url ? <img src={event.logo_url} className="h-16 max-w-full rounded-lg object-contain ring-1 ring-slate-200" /> : <div className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-400">No event logo saved yet</div>}<div><p className="text-xs font-bold text-slate-700">{event?.name || 'Event'}</p><p className="mt-1 text-[11px] text-slate-500">{event?.organizer_name || 'Organizer'} · {event?.category || 'Event'}</p></div><div className="flex gap-2"><button onClick={() => applyPalette([event?.theme_color || '#4f46e5', event?.accent_color || '#0ea5e9', '#ffffff'])} className="studio-btn">Apply event colors</button></div><div className="rounded-lg bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">Brand colors, logo and event information are reusable across every saved design for this event.</div></div>}
      </div></aside>
      <main className="relative flex min-w-0 flex-col overflow-hidden"><div className="flex items-center justify-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2"><button onClick={() => setZoom((z) => Math.max(25, z - 10))} className="rounded p-1 hover:bg-slate-200">−</button><span className="w-10 text-center text-xs font-semibold text-slate-500">{zoom}%</span><button onClick={() => setZoom((z) => Math.min(100, z + 10))} className="rounded p-1 hover:bg-slate-200">+</button><button onClick={() => setZoom(55)} className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-600"><Maximize2 className="h-3.5 w-3.5" /> Fit</button><label className="ml-3 flex items-center gap-1 text-xs text-slate-500"><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> Grid</label></div><div className="flex flex-1 items-center justify-center overflow-auto p-10" style={{ backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '18px 18px' }}><div className="relative shrink-0 shadow-2xl" style={{ width: `${Math.min(82, zoom)}vw`, maxWidth: '1080px', aspectRatio: `${ratio}` }}><svg ref={svgRef} viewBox={`0 0 1080 ${1080 / ratio}`} className="h-full w-full bg-white select-none" onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerLeave={pointerUp} onClick={() => setSelectedId(null)}>
        <rect width="1080" height={1080 / ratio} fill={project.background} />
        {showGrid && <defs><pattern id="studio-grid" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M 54 0 L 0 0 0 54" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="1" /></pattern></defs>}{showGrid && <rect width="1080" height={1080 / ratio} fill="url(#studio-grid)" pointerEvents="none" />}
        <rect x={project.safeMargin} y={project.safeMargin} width={1080 - project.safeMargin * 2} height={1080 / ratio - project.safeMargin * 2} fill="none" stroke="rgba(255,255,255,.35)" strokeDasharray="8 8" pointerEvents="none" />
        {project.elements.map((el) => <ElementSvg key={el.id} item={el} selected={el.id === selectedId} onPointerDown={(e) => pointerDown(e, el)} />)}
      </svg></div></div></main>
      <aside className="overflow-y-auto border-l border-slate-200 bg-white p-4"><h3 className="text-xs font-black uppercase tracking-wider text-slate-500">{selected ? 'Properties' : 'AI Design Generator'}</h3>{selected ? <Properties item={selected} update={(patch) => updateElement(selected.id, patch)} remove={() => { mutate((p) => ({ ...p, elements: p.elements.filter((x) => x.id !== selected.id) })); setSelectedId(null); }} move={(dir) => mutate((p) => { const i = p.elements.findIndex((x) => x.id === selected.id); const j = Math.max(0, Math.min(p.elements.length - 1, i + dir)); const items = [...p.elements]; [items[i], items[j]] = [items[j], items[i]]; return { ...p, elements: items }; })} /> : <><p className="mt-2 text-xs leading-5 text-slate-500">Generate an original visual with your configured AI provider. Your prompt and event context stay server-side.</p><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the design you want to create... For example: Create a premium black and gold futuristic backdrop for an international technology conference with elegant typography, sponsor logos and a professional stage layout." className="mt-4 h-48 w-full rounded-xl border border-slate-200 p-3 text-xs leading-5 outline-none focus:border-indigo-400" /><button onClick={aiGenerate} disabled={generating || !prompt.trim()} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50">{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <WandSparkles className="h-4 w-4" />}{generating ? 'Generating original asset…' : 'Generate design asset'}</button><button onClick={() => setPrompt((p) => `${p.trim()} Premium event-ready layout, clear visual hierarchy, generous safe margin, and tasteful editable typography.`.trim())} className="mt-2 w-full rounded-xl border border-indigo-200 py-2 text-xs font-bold text-indigo-700">Enhance prompt</button><div className="mt-5 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500"><b className="text-slate-700">Need certificates?</b><br />Use the preserved bulk certificate workflow for participants, QR verification and ZIP/PDF outputs.<Link to={`/events/${eventId}/certificates`} className="mt-1 block font-bold text-indigo-600">Open certificate centre →</Link></div></>}</aside>
    </div></div>;
}

function ElementSvg({ item, selected, onPointerDown }: { item: StudioElement; selected: boolean; onPointerDown: (e: PointerEvent<SVGElement>) => void }) {
  const common = { opacity: item.opacity ?? 1, transform: `rotate(${item.rotation || 0} ${item.x} ${item.y})`, onPointerDown, style: { cursor: item.locked ? 'not-allowed' : 'move' } };
  const marker = selected ? <rect x={(item.x || 0) - 8} y={(item.y || 0) - 8} width={(item.width || 180) + 16} height={(item.height || item.fontSize || 50) + 16} fill="none" stroke="#6366f1" strokeWidth="3" strokeDasharray="8 5" pointerEvents="none" /> : null;
  if (item.type === 'text') return <g {...common}>{marker}<text x={item.x} y={item.y} fill={item.fill} fontSize={item.fontSize || 32} fontFamily={item.fontFamily || 'Arial'} fontWeight={item.fontWeight || '400'} textAnchor={item.textAnchor || 'start'} letterSpacing={item.letterSpacing || 0} style={item.shadow ? { filter: 'drop-shadow(0 8px 7px rgba(0,0,0,.35))' } : undefined}>{(item.text || '').split('\n').map((line, i) => <tspan key={i} x={item.x} dy={i === 0 ? 0 : (item.fontSize || 32) * (item.lineHeight || 1.2)}>{line}</tspan>)}</text></g>;
  if (item.type === 'image') return <g {...common}>{marker}<image href={item.src} x={item.x} y={item.y} width={item.width} height={item.height} preserveAspectRatio="xMidYMid slice" /></g>;
  if (item.type === 'circle') return <g {...common}>{marker}<ellipse cx={item.x + (item.width || 100) / 2} cy={item.y + (item.height || 100) / 2} rx={(item.width || 100) / 2} ry={(item.height || 100) / 2} fill={item.fill} stroke={item.stroke} strokeWidth={item.strokeWidth} /></g>;
  if (item.type === 'line') return <g {...common}>{marker}<line x1={item.x} y1={item.y} x2={item.x + (item.width || 180)} y2={item.y + (item.height || 0)} stroke={item.stroke || item.fill} strokeWidth={item.strokeWidth || 5} /></g>;
  return <g {...common}>{marker}<rect x={item.x} y={item.y} width={item.width} height={item.height} rx={item.borderRadius ?? 8} fill={item.fill} stroke={item.stroke} strokeWidth={item.strokeWidth} /></g>;
}

function Properties({ item, update, remove, move }: { item: StudioElement; update: (patch: Partial<StudioElement>) => void; remove: () => void; move: (d: number) => void }) {
  const numeric = (key: keyof StudioElement, label: string) => <label className="block text-xs font-semibold text-slate-600">{label}<input type="number" value={Number(item[key] || 0)} onChange={(e) => update({ [key]: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" /></label>;
  return <div className="mt-4 space-y-4">{item.type === 'text' && <><label className="block text-xs font-semibold text-slate-600">Text<textarea value={item.text || ''} onChange={(e) => update({ text: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs" /></label><div className="grid grid-cols-2 gap-2">{numeric('fontSize', 'Font size')}<label className="text-xs font-semibold text-slate-600">Font<select value={item.fontFamily || 'Arial'} onChange={(e) => update({ fontFamily: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-1.5 text-xs"><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Trebuchet MS</option><option>Courier New</option></select></label></div><div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold text-slate-600">Weight<select value={item.fontWeight || '400'} onChange={(e) => update({ fontWeight: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-1.5 text-xs"><option value="400">Regular</option><option value="600">Semibold</option><option value="700">Bold</option></select></label><label className="text-xs font-semibold text-slate-600">Align<select value={item.textAnchor || 'start'} onChange={(e) => update({ textAnchor: e.target.value as StudioElement['textAnchor'] })} className="mt-1 w-full rounded-lg border border-slate-200 p-1.5 text-xs"><option value="start">Left</option><option value="middle">Center</option><option value="end">Right</option></select></label></div><div className="grid grid-cols-2 gap-2">{numeric('letterSpacing', 'Letter spacing')}{numeric('lineHeight', 'Line height')}</div><label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={item.shadow || false} onChange={(e) => update({ shadow: e.target.checked })} /> Text shadow</label></>}{item.type !== 'text' && <div className="grid grid-cols-2 gap-2">{numeric('width', 'Width')}{numeric('height', 'Height')}</div>}<div className="grid grid-cols-2 gap-2">{numeric('x', 'X position')}{numeric('y', 'Y position')}</div><div className="grid grid-cols-2 gap-2">{numeric('rotation', 'Rotation')}<label className="block text-xs font-semibold text-slate-600">Opacity<input type="range" min="0" max="1" step=".05" value={item.opacity ?? 1} onChange={(e) => update({ opacity: Number(e.target.value) })} className="mt-2 w-full" /></label></div><label className="block text-xs font-semibold text-slate-600">{item.type === 'line' ? 'Stroke' : 'Color'}<input type="color" value={hex(item.type === 'line' ? item.stroke || '#000000' : item.fill || '#000000')} onChange={(e) => update(item.type === 'line' ? { stroke: e.target.value } : { fill: e.target.value })} className="mt-1 h-9 w-full rounded" /></label>{item.type === 'rect' && <div className="grid grid-cols-2 gap-2">{numeric('strokeWidth', 'Border width')}{numeric('borderRadius', 'Corner radius')}</div>}<div className="grid grid-cols-2 gap-2"><button onClick={() => update({ locked: !item.locked })} className="studio-btn">{item.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}{item.locked ? ' Unlock' : ' Lock'}</button><button onClick={remove} className="studio-btn text-rose-600"><Trash2 className="h-3.5 w-3.5" /> Delete</button></div><div className="grid grid-cols-2 gap-2"><button onClick={() => move(1)} className="studio-btn"><ArrowUp className="h-3.5 w-3.5" /> Bring forward</button><button onClick={() => move(-1)} className="studio-btn"><ArrowDown className="h-3.5 w-3.5" /> Send back</button></div></div>;
}

function downloadBlob(blob: Blob, filename: string) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
