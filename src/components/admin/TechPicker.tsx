'use client';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { TECH_CATEGORIES, canonicalTech, findTech, techStack } from '@/data/techStack';
import { cn } from '@/lib/utils';
import { inputClass } from './ui';

/* eslint-disable @next/next/no-img-element -- small remote SVG logos */

/** Pick a project's technologies from the site's tech stack (plus custom ones). */
export default function TechPicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState('');
  const selected = useMemo(() => new Set(value.map((v) => v.toLowerCase())), [value]);

  const toggle = (name: string) => {
    if (selected.has(name.toLowerCase())) onChange(value.filter((v) => v.toLowerCase() !== name.toLowerCase()));
    else onChange([...value, name]);
  };

  const addCustom = () => {
    const name = canonicalTech(custom);
    if (name && !selected.has(name.toLowerCase())) onChange([...value, name]);
    setCustom('');
  };

  const onCustomKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustom();
    }
  };

  const q = query.trim().toLowerCase();
  const groups = TECH_CATEGORIES.map((cat) => ({
    ...cat,
    items: techStack.filter(
      (t) => t.category === cat.id && (!q || [t.name, ...(t.aliases ?? [])].some((n) => n.toLowerCase().includes(q))),
    ),
  })).filter((g) => g.items.length);

  return (
    <div className="rounded border border-[#ced4da] bg-white">
      {/* Selected, in display order */}
      <div className="flex flex-wrap gap-1.5 p-2.5 border-b border-[#dee2e6] min-h-11">
        {value.length === 0 ? (
          <span className="text-sm text-[#6c757d] py-0.5">ยังไม่ได้เลือก — คลิกเทคโนโลยีด้านล่าง</span>
        ) : (
          value.map((name) => {
            const logo = findTech(name)?.logo;
            return (
              <span key={name} className="inline-flex items-center gap-1.5 rounded bg-[#007bff] text-white text-xs font-medium pl-1.5 pr-1 py-1">
                {logo && (
                  <span className="w-4 h-4 rounded-sm bg-white p-0.5 flex items-center justify-center">
                    <img src={logo} alt="" className="w-full h-full object-contain" />
                  </span>
                )}
                {name}
                <button type="button" onClick={() => toggle(name)} aria-label={`เอา ${name} ออก`} className="opacity-75 hover:opacity-100">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            );
          })
        )}
      </div>

      <div className="p-2.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6c757d]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาเทคโนโลยี ..."
            aria-label="ค้นหาเทคโนโลยี"
            className={cn(inputClass, 'pl-8 py-1.5')}
          />
        </div>

        <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
          {groups.map((g) => (
            <div key={g.id}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6c757d] mb-1.5">{g.th}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((t) => {
                  const on = selected.has(t.name.toLowerCase());
                  return (
                    <button
                      key={t.name}
                      type="button"
                      onClick={() => toggle(t.name)}
                      aria-pressed={on}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition-colors',
                        on
                          ? 'bg-[#e7f1ff] border-[#007bff] text-[#004085] font-semibold'
                          : 'bg-[#f8f9fa] border-[#dee2e6] text-[#495057] hover:border-[#adb5bd]',
                      )}
                    >
                      {t.logo ? (
                        <img src={t.logo} alt="" className="w-3.5 h-3.5 object-contain" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-sm bg-[#ced4da]" />
                      )}
                      {t.name}
                      {on && <Check className="w-3.5 h-3.5 text-[#007bff]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {groups.length === 0 && <p className="text-sm text-[#6c757d]">ไม่พบ &quot;{query}&quot; ในรายการ — เพิ่มเองได้ด้านล่าง</p>}
        </div>

        <div className="flex gap-2 pt-2 border-t border-[#dee2e6]">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={onCustomKey}
            placeholder="ไม่มีในรายการ? พิมพ์ชื่อแล้วกด Enter"
            aria-label="เพิ่มเทคโนโลยีอื่น"
            className={cn(inputClass, 'py-1.5')}
          />
          <button
            type="button"
            onClick={addCustom}
            disabled={!custom.trim()}
            className="shrink-0 inline-flex items-center gap-1 rounded border border-[#ddd] bg-[#f8f9fa] px-3 text-sm hover:bg-[#e9ecef] disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> เพิ่ม
          </button>
        </div>
      </div>
    </div>
  );
}
