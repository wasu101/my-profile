'use client';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { uploadData, remove } from 'aws-amplify/storage';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderKanban,
  ImageOff,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Alert, Badge, Button, Card, Field, Select, TextArea, TextInput, errorMessage } from '@/components/admin/ui';
import { cleanTech, dataClient, imageUrl, sortProjects, type ProjectRecord } from '@/lib/projects';
import { seedProjects } from '@/data/projects';
import { canonicalTech, techLogo } from '@/data/techStack';
import TechPicker from '@/components/admin/TechPicker';
import { cn } from '@/lib/utils';

interface FormState {
  id?: string;
  title: string;
  descriptionTh: string;
  descriptionEn: string;
  tech: string[];
  demoLink: string;
  sortOrder: number;
  published: boolean;
  imageKey?: string | null;
}

type StatusFilter = 'all' | 'published' | 'hidden';

const emptyForm = (sortOrder = 0): FormState => ({
  title: '',
  descriptionTh: '',
  descriptionEn: '',
  tech: [],
  demoLink: '',
  sortOrder,
  published: true,
  imageKey: null,
});

const MAX_IMAGE_MB = 5;

const hostOf = (url?: string | null) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
};

export default function AdminProjectsPage() {
  return <ProjectsManager />;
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
  const [formError, setFormError] = useState('');
  const [toDelete, setToDelete] = useState<ProjectRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  const load = useCallback(async () => {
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

  // Success messages fade out on their own
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  // Preview of a newly picked file
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const stats = useMemo(() => {
    const published = projects.filter((p) => p.published !== false).length;
    return {
      total: projects.length,
      published,
      hidden: projects.length - published,
      noImage: projects.filter((p) => !p.imageKey).length,
    };
  }, [projects]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (status === 'published' && p.published === false) return false;
      if (status === 'hidden' && p.published !== false) return false;
      if (!q) return true;
      return [p.title, p.descriptionTh, p.descriptionEn, p.demoLink ?? '', ...cleanTech(p.tech)]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [projects, query, status]);

  const openNew = () => {
    const nextOrder = projects.length ? Math.max(...projects.map((p) => p.sortOrder ?? 0)) + 1 : 0;
    setForm(emptyForm(nextOrder));
    setFile(null);
    setPreview(undefined);
    setFormError('');
  };

  const openEdit = (p: ProjectRecord) => {
    setForm({
      id: p.id,
      title: p.title,
      descriptionTh: p.descriptionTh,
      descriptionEn: p.descriptionEn,
      tech: [...new Set(cleanTech(p.tech).map(canonicalTech))],
      demoLink: p.demoLink ?? '',
      sortOrder: p.sortOrder ?? 0,
      published: p.published !== false,
      imageKey: p.imageKey,
    });
    setFile(null);
    setPreview(thumbs[p.id]);
    setFormError('');
  };

  const resetForm = () => {
    setForm(null);
    setFile(null);
    setPreview(undefined);
  };

  const closeForm = () => {
    if (!busy) resetForm();
  };

  const onPickFile = (f: File | null) => {
    if (f && f.size > MAX_IMAGE_MB * 1024 * 1024) {
      setFormError(`รูปต้องมีขนาดไม่เกิน ${MAX_IMAGE_MB} MB`);
      return;
    }
    setFormError('');
    setFile(f);
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setFormError('');
    try {
      let imageKey = form.imageKey ?? null;
      const oldKey = projects.find((p) => p.id === form.id)?.imageKey ?? null;
      if (file) {
        const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
        imageKey = `projects/${Date.now()}-${safeName}`;
        await uploadData({ path: imageKey, data: file, options: { contentType: file.type } }).result;
      }

      const payload = {
        title: form.title.trim(),
        descriptionTh: form.descriptionTh.trim(),
        descriptionEn: form.descriptionEn.trim(),
        tech: form.tech,
        demoLink: form.demoLink.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        published: form.published,
        imageKey,
      };

      const models = dataClient().models.Project;
      const { errors } = form.id ? await models.update({ id: form.id, ...payload }) : await models.create(payload);
      if (errors?.length) throw new Error(errors[0].message);

      // Replaced or removed image → delete the old file
      if (oldKey && oldKey !== imageKey) await remove({ path: oldKey }).catch(() => {});

      setNotice(form.id ? `บันทึกการแก้ไข "${payload.title}" แล้ว` : `เพิ่มผลงาน "${payload.title}" แล้ว`);
      resetForm();
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    const p = toDelete;
    if (!p) return;
    setBusy(true);
    setError('');
    try {
      const { errors } = await dataClient().models.Project.delete({ id: p.id });
      if (errors?.length) throw new Error(errors[0].message);
      if (p.imageKey) await remove({ path: p.imageKey }).catch(() => {});
      setNotice(`ลบ "${p.title}" แล้ว`);
      setToDelete(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
      setToDelete(null);
    } finally {
      setBusy(false);
    }
  };

  const togglePublished = async (p: ProjectRecord) => {
    setBusy(true);
    try {
      const { errors } = await dataClient().models.Project.update({ id: p.id, published: p.published === false });
      if (errors?.length) throw new Error(errors[0].message);
      setNotice(p.published === false ? `"${p.title}" แสดงบนเว็บไซต์แล้ว` : `ซ่อน "${p.title}" แล้ว`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /** Swap with the neighbour, then renumber everything 0..n-1 so orders stay unique */
  const move = async (p: ProjectRecord, dir: -1 | 1) => {
    const list = [...projects];
    const i = list.findIndex((x) => x.id === p.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setBusy(true);
    try {
      const models = dataClient().models.Project;
      const changed = list.map((x, idx) => ({ x, idx })).filter(({ x, idx }) => (x.sortOrder ?? 0) !== idx);
      for (const { x, idx } of changed) {
        const { errors } = await models.update({ id: x.id, sortOrder: idx });
        if (errors?.length) throw new Error(errors[0].message);
      }
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const importSeed = async () => {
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

  const filtering = query.trim() !== '' || status !== 'all';

  return (
    <AdminShell
      title="จัดการผลงาน"
      actions={
        <Button onClick={openNew} disabled={busy || loading}>
          <Plus className="w-4 h-4" /> เพิ่มผลงาน
        </Button>
      }
    >
      <div className="space-y-5">
        {error && <Alert onClose={() => setError('')}>{error}</Alert>}
        {notice && <Alert tone="ok" onClose={() => setNotice('')}>{notice}</Alert>}

        {/* Info boxes */}
        <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
          <InfoBox icon={<FolderKanban />} color="bg-[#17a2b8]" label="ผลงานทั้งหมด" value={stats.total} onClick={() => setStatus('all')} />
          <InfoBox icon={<Eye />} color="bg-[#28a745]" label="แสดงบนเว็บไซต์" value={stats.published} onClick={() => setStatus('published')} />
          <InfoBox icon={<EyeOff />} color="bg-[#ffc107] text-[#1f2d3d]" label="ซ่อนอยู่" value={stats.hidden} onClick={() => setStatus('hidden')} />
          <InfoBox icon={<ImageOff />} color="bg-[#dc3545]" label="ยังไม่มีรูปปก" value={stats.noImage} />
        </div>

        <Card
          title="รายการผลงาน"
          bodyClassName="p-0"
          tools={
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6c757d]" />
                <TextInput
                  type="search"
                  placeholder="ค้นหาชื่อ, เทคโนโลยี ..."
                  aria-label="ค้นหา"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-8 py-1.5 sm:w-60"
                />
              </div>
              <Select
                aria-label="กรองตามสถานะ"
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusFilter)}
                className="w-auto py-1.5"
              >
                <option value="all">ทุกสถานะ</option>
                <option value="published">แสดงบนเว็บไซต์</option>
                <option value="hidden">ซ่อนอยู่</option>
              </Select>
            </div>
          }
          footer={
            !loading && projects.length > 0 ? (
              <span className="text-[#6c757d]">
                แสดง {visible.length} จาก {projects.length} รายการ
                {filtering && ' (ปิดการจัดลำดับระหว่างค้นหา/กรอง)'}
              </span>
            ) : undefined
          }
        >
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-3 text-[#6c757d]">
              <span className="w-5 h-5 rounded-full border-2 border-[#007bff] border-t-transparent animate-spin" />
              กำลังโหลดข้อมูล ...
            </div>
          ) : projects.length === 0 ? (
            <div className="p-10 text-center space-y-4">
              <FolderKanban className="w-12 h-12 mx-auto text-[#ced4da]" />
              <p className="text-[#6c757d]">
                ยังไม่มีผลงานในระบบ ตอนนี้หน้าเว็บแสดงรายการผลงานเดิมที่ฝังไว้ในโค้ด
              </p>
              <div className="flex justify-center gap-2">
                <Button variant="info" onClick={importSeed} disabled={busy}>
                  นำเข้าผลงานเดิม {seedProjects.length} รายการ
                </Button>
                <Button onClick={openNew} disabled={busy}>
                  <Plus className="w-4 h-4" /> เพิ่มผลงานใหม่
                </Button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <p className="p-10 text-center text-[#6c757d]">ไม่พบผลงานที่ตรงกับการค้นหา</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-[#dee2e6] text-left">
                    <th className="px-2 sm:px-3 py-3 w-14 sm:w-20 text-center">ลำดับ</th>
                    <th className="px-3 py-3 w-28 hidden sm:table-cell">รูปปก</th>
                    <th className="px-2 sm:px-3 py-3 sm:min-w-56">ชื่อผลงาน</th>
                    <th className="px-3 py-3 w-72 hidden lg:table-cell">เทคโนโลยี</th>
                    <th className="px-3 py-3 w-24 text-center hidden sm:table-cell">สถานะ</th>
                    <th className="px-2 sm:px-3 py-3 sm:w-32 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => {
                    const idx = projects.indexOf(p);
                    const hidden = p.published === false;
                    const tech = cleanTech(p.tech);
                    return (
                      <tr key={p.id} className="border-t border-[#dee2e6] odd:bg-black/[0.03] hover:bg-black/[0.06] align-middle">
                        <td className="px-2 sm:px-3 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <span className="w-6 text-center text-[#6c757d] tabular-nums">{idx + 1}</span>
                            {!filtering && (
                              <div className="flex flex-col">
                                <button
                                  onClick={() => move(p, -1)}
                                  disabled={busy || idx === 0}
                                  aria-label={`เลื่อน ${p.title} ขึ้น`}
                                  className="p-0.5 rounded text-[#6c757d] hover:bg-black/10 disabled:opacity-25"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => move(p, 1)}
                                  disabled={busy || idx === projects.length - 1}
                                  aria-label={`เลื่อน ${p.title} ลง`}
                                  className="p-0.5 rounded text-[#6c757d] hover:bg-black/10 disabled:opacity-25"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 hidden sm:table-cell">
                          <div className="w-24 h-14 rounded border border-[#dee2e6] bg-[#f4f6f9] overflow-hidden flex items-center justify-center">
                            {thumbs[p.id] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={thumbs[p.id]} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <ImageOff className="w-5 h-5 text-[#ced4da]" />
                            )}
                          </div>
                        </td>
                        <td className="px-2 sm:px-3 py-2 max-w-0 w-full">
                          <p className={cn('font-semibold truncate', hidden && 'text-[#6c757d]')}>{p.title}</p>
                          <Badge variant={hidden ? 'warning' : 'success'} className="sm:hidden">{hidden ? 'ซ่อน' : 'แสดง'}</Badge>
                          <p className="text-[#6c757d] truncate">{p.descriptionTh}</p>
                          {p.demoLink && (
                            <a href={p.demoLink} target="_blank" rel="noopener noreferrer" className="text-xs text-[#007bff] hover:underline">
                              {hostOf(p.demoLink)}
                            </a>
                          )}
                        </td>
                        <td className="px-3 py-2 hidden lg:table-cell">
                          <div className="flex flex-wrap gap-1 w-64">
                            {tech.slice(0, 4).map((t) => {
                              const logo = techLogo(t);
                              return (
                                <Badge key={t} className="inline-flex items-center gap-1">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  {logo && <img src={logo} alt="" className="w-3 h-3 object-contain" />}
                                  {t}
                                </Badge>
                              );
                            })}
                            {tech.length > 4 && <Badge variant="secondary">+{tech.length - 4}</Badge>}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-center hidden sm:table-cell">
                          <Badge variant={hidden ? 'warning' : 'success'}>{hidden ? 'ซ่อน' : 'แสดง'}</Badge>
                        </td>
                        <td className="px-2 sm:px-3 py-2">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant={hidden ? 'success' : 'secondary'}
                              onClick={() => togglePublished(p)}
                              disabled={busy}
                              title={hidden ? 'แสดงบนเว็บไซต์' : 'ซ่อนจากเว็บไซต์'}
                              aria-label={hidden ? `แสดง ${p.title}` : `ซ่อน ${p.title}`}
                            >
                              {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </Button>
                            <Button size="sm" variant="info" onClick={() => openEdit(p)} disabled={busy} title="แก้ไข" aria-label={`แก้ไข ${p.title}`}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => setToDelete(p)} disabled={busy} title="ลบ" aria-label={`ลบ ${p.title}`}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Add / edit modal */}
      <Modal
        open={!!form}
        onClose={closeForm}
        title={form?.id ? 'แก้ไขผลงาน' : 'เพิ่มผลงานใหม่'}
        size="lg"
      >
        {form && (
          <form onSubmit={onSave}>
            <div className="p-5 grid gap-4 md:grid-cols-2">
              {formError && (
                <div className="md:col-span-2">
                  <Alert onClose={() => setFormError('')}>{formError}</Alert>
                </div>
              )}
              <Field label="ชื่อผลงาน *">
                <TextInput required value={form.title} onChange={(e) => set('title', e.target.value)} />
              </Field>
              <Field label="ลิงก์เว็บไซต์ / Demo">
                <TextInput type="url" placeholder="https://" value={form.demoLink} onChange={(e) => set('demoLink', e.target.value)} />
              </Field>
              <Field label="คำอธิบาย (ไทย) *">
                <TextArea required rows={4} value={form.descriptionTh} onChange={(e) => set('descriptionTh', e.target.value)} />
              </Field>
              <Field label="Description (English) *">
                <TextArea required rows={4} value={form.descriptionEn} onChange={(e) => set('descriptionEn', e.target.value)} />
              </Field>
              <div className="md:col-span-2">
                <span className="block text-sm font-semibold mb-1.5">
                  เทคโนโลยีที่ใช้ <span className="font-normal text-[#6c757d]">({form.tech.length} รายการ · ลำดับตามที่เลือก)</span>
                </span>
                <TechPicker value={form.tech} onChange={(tech) => set('tech', tech)} />
              </div>
              <Field label="ลำดับการแสดง" hint="เลขน้อยแสดงก่อน">
                <TextInput type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value))} />
              </Field>
              <div>
                <span className="block text-sm font-semibold mb-1.5">สถานะ</span>
                <label className="inline-flex items-center gap-3 cursor-pointer select-none mt-1">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={form.published}
                    onChange={(e) => set('published', e.target.checked)}
                  />
                  <span className="relative w-11 h-6 rounded-full bg-[#ced4da] transition-colors peer-checked:bg-[#28a745] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-[#007bff]/25" />
                  <span className="text-sm">{form.published ? 'แสดงบนเว็บไซต์' : 'ซ่อนอยู่'}</span>
                </label>
              </div>

              <div className="md:col-span-2">
                <span className="block text-sm font-semibold mb-1.5">รูปปก</span>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-full sm:w-64 aspect-video rounded border-2 border-dashed border-[#ced4da] bg-[#f4f6f9] overflow-hidden flex items-center justify-center shrink-0">
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ImagePlus className="w-8 h-8 text-[#adb5bd]" />
                    )}
                  </div>
                  <div className="space-y-2 text-sm">
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          onPickFile(e.target.files?.[0] ?? null);
                          e.target.value = '';
                        }}
                      />
                      <span className="inline-flex items-center gap-1.5 rounded border px-3 py-2 cursor-pointer bg-[#f8f9fa] border-[#ddd] hover:bg-[#e9ecef]">
                        <ImagePlus className="w-4 h-4" /> {preview ? 'เปลี่ยนรูป' : 'เลือกรูป'}
                      </span>
                    </label>
                    {preview && (
                      <Button
                        type="button"
                        variant="default"
                        className="ml-2 text-[#dc3545]"
                        onClick={() => {
                          setFile(null);
                          setPreview(undefined);
                          set('imageKey', null);
                        }}
                      >
                        <Trash2 className="w-4 h-4" /> เอารูปออก
                      </Button>
                    )}
                    <p className="text-xs text-[#6c757d]">
                      JPG / PNG / WebP ไม่เกิน {MAX_IMAGE_MB} MB · แนะนำแนวนอน 16:9 (เช่น 1280×720)
                    </p>
                    {file && <p className="text-xs text-[#28a745]">ไฟล์ใหม่: {file.name}</p>}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between gap-2 px-5 py-3 border-t border-[#dee2e6]">
              <Button type="button" variant="default" onClick={closeForm} disabled={busy}>ยกเลิก</Button>
              <Button type="submit" disabled={busy}>{busy ? 'กำลังบันทึก ...' : 'บันทึก'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete confirmation */}
      <Modal open={!!toDelete} onClose={() => !busy && setToDelete(null)} title="ยืนยันการลบ" size="sm">
        <div className="p-5 flex gap-4">
          <AlertTriangle className="w-10 h-10 shrink-0 text-[#dc3545]" />
          <p className="text-sm">
            ลบผลงาน <b>&quot;{toDelete?.title}&quot;</b> และรูปปกของผลงานนี้?
            <br />
            <span className="text-[#6c757d]">ลบแล้วกู้คืนไม่ได้</span>
          </p>
        </div>
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-[#dee2e6]">
          <Button variant="default" onClick={() => setToDelete(null)} disabled={busy}>ยกเลิก</Button>
          <Button variant="danger" onClick={confirmDelete} disabled={busy}>
            <Trash2 className="w-4 h-4" /> {busy ? 'กำลังลบ ...' : 'ลบ'}
          </Button>
        </div>
      </Modal>
    </AdminShell>
  );
}

function InfoBox({
  icon,
  color,
  label,
  value,
  onClick,
}: {
  icon: ReactNode;
  color: string;
  label: string;
  value: number;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 sm:gap-4 bg-white rounded p-2 sm:p-3 text-left shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)] min-w-0',
        onClick && 'hover:shadow-md transition-shadow',
      )}
    >
      <span className={cn('w-12 h-12 sm:w-[70px] sm:h-[70px] shrink-0 rounded flex items-center justify-center text-white shadow [&_svg]:w-6 [&_svg]:h-6 sm:[&_svg]:w-8 sm:[&_svg]:h-8', color)}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs sm:text-sm text-[#6c757d] truncate">{label}</span>
        <span className="block text-xl sm:text-2xl font-bold">{value}</span>
      </span>
    </Tag>
  );
}

function Modal({
  open,
  onClose,
  title,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed z-50 left-1/2 top-4 sm:top-12 -translate-x-1/2 w-[calc(100%-1.5rem)] max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-6rem)] overflow-y-auto bg-white rounded shadow-[0_5px_15px_rgba(0,0,0,.5)] text-[#212529]',
            size === 'sm' && 'max-w-md',
            size === 'md' && 'max-w-xl',
            size === 'lg' && 'max-w-3xl',
          )}
        >
          <div className="sticky top-0 bg-white flex items-center justify-between px-5 py-3 border-b border-[#dee2e6]">
            <Dialog.Title className="text-lg font-medium">{title}</Dialog.Title>
            <Dialog.Close className="p-1 rounded text-[#6c757d] hover:bg-black/5" aria-label="ปิด">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
