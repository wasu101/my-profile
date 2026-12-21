'use client';
import { useCallback, useEffect, useState } from 'react';
import { getUrl, remove, uploadData } from 'aws-amplify/storage';
import { ImagePlus, RotateCcw, Save, Trash2 } from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Alert, Badge, Button, Card, errorMessage } from '@/components/admin/ui';
import { dataClient } from '@/lib/projects';
import { DEFAULT_PROFILE_IMAGE, PROFILE_IMAGE_KEY, resetSiteSettings } from '@/lib/site';

/* eslint-disable @next/next/no-img-element -- previews of S3 / local files */

const MAX_MB = 5;

export default function SiteSettingsPage() {
  return (
    <AdminShell title="ตั้งค่าเว็บไซต์">
      <ProfileImageCard />
    </AdminShell>
  );
}

function ProfileImageCard() {
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [currentUrl, setCurrentUrl] = useState<string>(DEFAULT_PROFILE_IMAGE);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const { data, errors } = await dataClient().models.SiteSetting.get({ key: PROFILE_IMAGE_KEY });
      if (errors?.length) throw new Error(errors[0].message);
      const key = data?.value ?? null;
      setCurrentKey(key);
      setCurrentUrl(key ? (await getUrl({ path: key })).url.toString() : DEFAULT_PROFILE_IMAGE);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!file) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f: File | null) => {
    setNotice('');
    if (f && f.size > MAX_MB * 1024 * 1024) {
      setError(`รูปต้องมีขนาดไม่เกิน ${MAX_MB} MB`);
      return;
    }
    setError('');
    setFile(f);
  };

  /** Point the setting at a new S3 path (or none) and delete the previous upload */
  const saveKey = async (key: string | null) => {
    const models = dataClient().models.SiteSetting;
    const existing = await models.get({ key: PROFILE_IMAGE_KEY });
    const { errors } = existing.data
      ? await models.update({ key: PROFILE_IMAGE_KEY, value: key })
      : await models.create({ key: PROFILE_IMAGE_KEY, value: key });
    if (errors?.length) throw new Error(errors[0].message);
    if (currentKey && currentKey !== key) await remove({ path: currentKey }).catch(() => {});
    resetSiteSettings();
  };

  const onSave = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const key = `site/profile-${Date.now()}.${ext}`;
      await uploadData({ path: key, data: file, options: { contentType: file.type } }).result;
      await saveKey(key);
      setFile(null);
      setNotice('เปลี่ยนรูปโปรไฟล์แล้ว — หน้าเว็บจะแสดงรูปใหม่ทันทีที่โหลดหน้าใหม่');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onReset = async () => {
    if (!confirm('กลับไปใช้รูปเดิมที่มากับเว็บไซต์? รูปที่อัปโหลดไว้จะถูกลบ')) return;
    setBusy(true);
    setError('');
    try {
      await saveKey(null);
      setNotice('กลับไปใช้รูปเดิมแล้ว');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const shown = preview ?? currentUrl;

  return (
    <div className="max-w-3xl space-y-4">
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert tone="ok" onClose={() => setNotice('')}>{notice}</Alert>}

      <Card
        title="รูปโปรไฟล์ (หน้าแรก)"
        tools={currentKey ? <Badge variant="success">รูปที่อัปโหลด</Badge> : <Badge>รูปเริ่มต้น</Badge>}
        footer={
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="default" onClick={onReset} disabled={busy || loading || !currentKey}>
              <RotateCcw className="w-4 h-4" /> ใช้รูปเริ่มต้น
            </Button>
            <div className="flex gap-2">
              {file && (
                <Button variant="default" onClick={() => pick(null)} disabled={busy}>
                  <Trash2 className="w-4 h-4" /> ยกเลิก
                </Button>
              )}
              <Button onClick={onSave} disabled={busy || !file}>
                <Save className="w-4 h-4" /> {busy ? 'กำลังบันทึก ...' : 'บันทึกรูปใหม่'}
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {/* Preview framed like the hero */}
          <div className="relative shrink-0 mx-auto sm:mx-0">
            <div className="absolute inset-0 bg-[#FFD60A] border-[3px] border-[#0A0A0A] translate-x-3 translate-y-3" />
            <div className="relative w-52 h-52 bg-[#E84A6B] border-[3px] border-[#0A0A0A] overflow-hidden">
              {loading ? (
                <div className="absolute inset-0 animate-pulse bg-black/10" />
              ) : (
                <img src={shown} alt="รูปโปรไฟล์" className="w-full h-full object-cover" />
              )}
            </div>
            {preview && (
              <span className="absolute -top-2 -left-2 rounded bg-[#ffc107] px-1.5 py-0.5 text-[11px] font-semibold shadow">ตัวอย่าง</span>
            )}
          </div>

          <div className="space-y-3 text-sm flex-1">
            <p className="text-[#6c757d]">
              รูปนี้แสดงในกรอบสี่เหลี่ยมจัตุรัสบนหน้าแรก แนะนำรูปจัตุรัสอย่างน้อย 800×800 px ให้หน้าอยู่กลางภาพ
            </p>
            <label className="inline-flex">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  pick(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <span className="inline-flex items-center gap-1.5 rounded border px-3 py-2 cursor-pointer bg-[#f8f9fa] border-[#ddd] hover:bg-[#e9ecef]">
                <ImagePlus className="w-4 h-4" /> เลือกรูปใหม่
              </span>
            </label>
            <p className="text-xs text-[#6c757d]">JPG / PNG / WebP ไม่เกิน {MAX_MB} MB</p>
            {file && <p className="text-xs text-[#28a745]">ไฟล์ใหม่: {file.name} — กด &quot;บันทึกรูปใหม่&quot; เพื่อใช้งาน</p>}
          </div>
        </div>
      </Card>
    </div>
  );
}
