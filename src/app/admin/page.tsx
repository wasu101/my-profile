'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { uploadData, remove } from 'aws-amplify/storage';
import AdminShell from '@/components/admin/AdminShell';
import { Alert, Button, Field, TextArea, TextInput, errorMessage } from '@/components/admin/ui';
import { cleanTech, dataClient, imageUrl, sortProjects, type ProjectRecord } from '@/lib/projects';
import { seedProjects } from '@/data/projects';

interface FormState {
  id?: string;
  title: string;
  descriptionTh: string;
  descriptionEn: string;
  tech: string;
  demoLink: string;
  sortOrder: number;
  published: boolean;
  imageKey?: string | null;
}

const emptyForm = (sortOrder = 0): FormState => ({
  title: '',
  descriptionTh: '',
  descriptionEn: '',
  tech: '',
  demoLink: '',
  sortOrder,
  published: true,
  imageKey: null,
});

const MAX_IMAGE_MB = 5;

export default function AdminProjectsPage() {
  return (
    <AdminShell>
      <ProjectsManager />
    </AdminShell>
  );
}

function ProjectsManager() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<FormState | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, errors } = await dataClient().models.Project.list({ limit: 1000 });
      if (errors?.length) throw new Error(errors[0].message);
      const sorted = sortProjects(data);
      setProjects(sorted);
      const entries = await Promise.all(sorted.map(async (p) => [p.id, await imageUrl(p.imageKey)] as const));
      setThumbs(Object.fromEntries(entries));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Preview of a newly picked file
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const openNew = () => {
    const nextOrder = projects.length ? Math.max(...projects.map((p) => p.sortOrder ?? 0)) + 1 : 0;
    setForm(emptyForm(nextOrder));
    setFile(null);
    setPreview(undefined);
    setNotice('');
  };

  const openEdit = (p: ProjectRecord) => {
    setForm({
      id: p.id,
      title: p.title,
      descriptionTh: p.descriptionTh,
      descriptionEn: p.descriptionEn,
      tech: cleanTech(p.tech).join(', '),
      demoLink: p.demoLink ?? '',
      sortOrder: p.sortOrder ?? 0,
      published: p.published !== false,
      imageKey: p.imageKey,
    });
    setFile(null);
    setPreview(thumbs[p.id]);
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeForm = () => {
    setForm(null);
    setFile(null);
    setPreview(undefined);
  };

  const onPickFile = (f: File | null) => {
    if (f && f.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`รูปต้องมีขนาดไม่เกิน ${MAX_IMAGE_MB} MB`);
      return;
    }
    setError('');
    setFile(f);
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError('');
    try {
      let imageKey = form.imageKey ?? null;
      const oldKey = form.imageKey;
      if (file) {
        const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
        imageKey = `projects/${Date.now()}-${safeName}`;
        await uploadData({ path: imageKey, data: file, options: { contentType: file.type } }).result;
      }

      const payload = {
        title: form.title.trim(),
        descriptionTh: form.descriptionTh.trim(),
        descriptionEn: form.descriptionEn.trim(),
        tech: form.tech.split(',').map((t) => t.trim()).filter(Boolean),
        demoLink: form.demoLink.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        published: form.published,
        imageKey,
      };

      const models = dataClient().models.Project;
      const { errors } = form.id
        ? await models.update({ id: form.id, ...payload })
        : await models.create(payload);
      if (errors?.length) throw new Error(errors[0].message);

      // Replaced or removed image → delete the old file
      if (oldKey && oldKey !== imageKey) await remove({ path: oldKey }).catch(() => {});

      setNotice(form.id ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มผลงานแล้ว');
      closeForm();
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (p: ProjectRecord) => {
    if (!confirm(`ลบผลงาน "${p.title}" ?\nลบแล้วกู้คืนไม่ได้`)) return;
    setBusy(true);
    setError('');
    try {
      const { errors } = await dataClient().models.Project.delete({ id: p.id });
      if (errors?.length) throw new Error(errors[0].message);
      if (p.imageKey) await remove({ path: p.imageKey }).catch(() => {});
      if (form?.id === p.id) closeForm();
      setNotice(`ลบ "${p.title}" แล้ว`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const togglePublished = async (p: ProjectRecord) => {
    setBusy(true);
    try {
      const { errors } = await dataClient().models.Project.update({ id: p.id, published: p.published === false });
      if (errors?.length) throw new Error(errors[0].message);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const importSeed = async () => {
    if (!confirm(`นำเข้าผลงานเดิม ${seedProjects.length} รายการจากเว็บไซต์?`)) return;
    setBusy(true);
    setError('');
    try {
      const models = dataClient().models.Project;
      for (const [i, p] of seedProjects.entries()) {
        const { errors } = await models.create({ ...p, sortOrder: i, published: true });
        if (errors?.length) throw new Error(errors[0].message);
      }
      setNotice(`นำเข้า ${seedProjects.length} รายการแล้ว`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="brut-heading text-3xl">ผลงานของฉัน</h1>
        <span className="font-mono-brut text-xs bg-white brut-border-2 px-2 py-0.5">{projects.length} รายการ</span>
        {!form && (
          <Button tone="yellow" className="ml-auto" onClick={openNew} disabled={busy}>
            + เพิ่มผลงาน
          </Button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="ok">{notice}</Alert>}

      {form && (
        <form onSubmit={onSave} className="bg-white brut-border brut-shadow-md p-5 grid gap-4 md:grid-cols-2">
          <h2 className="brut-heading text-xl md:col-span-2">{form.id ? 'แก้ไขผลงาน' : 'เพิ่มผลงานใหม่'}</h2>

          <Field label="ชื่อผลงาน *">
            <TextInput required value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="ลิงก์เว็บไซต์ / Demo">
            <TextInput type="url" placeholder="https://" value={form.demoLink} onChange={(e) => set('demoLink', e.target.value)} />
          </Field>
          <Field label="คำอธิบาย (ไทย) *">
            <TextArea required value={form.descriptionTh} onChange={(e) => set('descriptionTh', e.target.value)} />
          </Field>
          <Field label="Description (English) *">
            <TextArea required value={form.descriptionEn} onChange={(e) => set('descriptionEn', e.target.value)} />
          </Field>
          <Field label="เทคโนโลยี" hint="คั่นด้วยเครื่องหมายจุลภาค เช่น Next.js, FastAPI, PostgreSQL">
            <TextInput value={form.tech} onChange={(e) => set('tech', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="ลำดับการแสดง" hint="น้อยแสดงก่อน">
              <TextInput type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value))} />
            </Field>
            <label className="flex items-center gap-2 font-bold text-sm mt-6">
              <input type="checkbox" className="w-5 h-5 accent-black" checked={form.published} onChange={(e) => set('published', e.target.checked)} />
              แสดงบนเว็บไซต์
            </label>
          </div>

          <div className="md:col-span-2">
            <Field label="รูปปก" hint={`JPG / PNG / WebP ไม่เกิน ${MAX_IMAGE_MB} MB (แนะนำแนวนอน 16:9)`}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
                className="block text-sm file:mr-3 file:brut-border-2 file:bg-brut-yellow file:px-3 file:py-1 file:font-bold"
              />
            </Field>
            {preview && (
              <div className="mt-3 flex items-end gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="" className="h-32 w-56 object-cover brut-border-2" />
                <Button
                  type="button"
                  tone="white"
                  onClick={() => {
                    setFile(null);
                    setPreview(undefined);
                    set('imageKey', null);
                  }}
                >
                  เอารูปออก
                </Button>
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex gap-3">
            <Button type="submit" disabled={busy}>{busy ? 'กำลังบันทึก ...' : 'บันทึก'}</Button>
            <Button type="button" tone="white" onClick={closeForm} disabled={busy}>ยกเลิก</Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="font-mono-brut">loading ...</p>
      ) : projects.length === 0 ? (
        <div className="bg-white brut-border brut-shadow-sm p-6 space-y-3">
          <p className="font-medium">
            ยังไม่มีผลงานในระบบ ตอนนี้หน้าเว็บจะแสดงรายการผลงานเดิมที่ฝังไว้ในโค้ด
          </p>
          <Button tone="yellow" onClick={importSeed} disabled={busy}>
            นำเข้าผลงานเดิม {seedProjects.length} รายการ
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {projects.map((p) => (
            <li key={p.id} className="bg-white brut-border-2 brut-shadow-sm p-3 flex flex-wrap sm:flex-nowrap items-center gap-4">
              <div className="w-28 h-16 shrink-0 brut-border-2 bg-zinc-100 overflow-hidden">
                {thumbs[p.id] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbs[p.id]} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-brut text-xs text-zinc-500">#{p.sortOrder ?? 0}</span>
                  <h3 className="font-black truncate">{p.title}</h3>
                  {p.published === false && (
                    <span className="text-[10px] font-bold uppercase bg-zinc-200 brut-border-2 px-1.5">ซ่อน</span>
                  )}
                </div>
                <p className="text-sm text-zinc-600 truncate">{p.descriptionTh}</p>
                <p className="font-mono-brut text-[11px] text-zinc-500 truncate">{cleanTech(p.tech).join(' · ')}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button tone="white" onClick={() => togglePublished(p)} disabled={busy}>
                  {p.published === false ? 'แสดง' : 'ซ่อน'}
                </Button>
                <Button tone="yellow" onClick={() => openEdit(p)} disabled={busy}>แก้ไข</Button>
                <Button tone="pink" onClick={() => onDelete(p)} disabled={busy}>ลบ</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
