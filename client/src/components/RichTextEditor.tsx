import { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, List, ListOrdered, Heading2, Link as LinkIcon, Image as ImageIcon } from 'lucide-react';
import { uploadFile } from '../lib/api';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholderTokens?: string[];
  minHeight?: string;
}

const DEFAULT_TOKENS = [
  '{participant_name}',
  '{event_name}',
  '{event_date}',
  '{event_time}',
  '{event_venue}',
  '{participant_category}',
  '{organizer_name}',
  '{organization}',
  '{participant_code}',
];

export function RichTextEditor({
  value,
  onChange,
  placeholderTokens = DEFAULT_TOKENS,
  minHeight = '220px',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  const exec = (command: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const insertText = (text: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, text);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const handleImageUpload = async (file: File) => {
    try {
      const res = await uploadFile(file);
      const imgUrl = `${window.location.origin}${res.url}`;
      exec('insertHTML', `<img src="${imgUrl}" alt="${res.originalname}" style="max-width:100%;height:auto;border-radius:8px;margin:8px 0;" />`);
    } catch (err: any) {
      alert(err.message || 'Image upload failed');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <button
          type="button"
          onClick={() => exec('bold')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Bold"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('italic')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Italic"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('underline')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Underline"
        >
          <Underline className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', '<h3>')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Heading"
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-slate-300" />
        <button
          type="button"
          onClick={() => exec('insertUnorderedList')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Bullet List"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('insertOrderedList')}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Numbered List"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const url = window.prompt('Enter link URL:');
            if (url) exec('createLink', url);
          }}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70"
          title="Insert Link"
        >
          <LinkIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70 flex items-center gap-1 text-xs font-medium"
          title="Insert Logo / Image"
        >
          <ImageIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Insert Image</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageUpload(f);
            e.target.value = '';
          }}
        />
      </div>

      {placeholderTokens.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-indigo-50/40 px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 mr-1">
            Insert Placeholder:
          </span>
          {placeholderTokens.map((tok) => (
            <button
              key={tok}
              type="button"
              onClick={() => insertText(tok)}
              className="rounded-md bg-white border border-indigo-200 px-2 py-0.5 text-xs font-mono text-indigo-700 hover:bg-indigo-600 hover:text-white transition"
            >
              {tok}
            </button>
          ))}
        </div>
      )}

      <div
        ref={editorRef}
        contentEditable
        onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
        style={{ minHeight }}
        className="prose prose-sm max-w-none p-4 text-slate-800 focus:outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h3]:text-base [&_h3]:font-bold"
      />
    </div>
  );
}
