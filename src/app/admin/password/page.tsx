'use client';
import { useState, type FormEvent } from 'react';
import { updatePassword } from 'aws-amplify/auth';
import AdminShell from '@/components/admin/AdminShell';
import { Alert, Button, Card, Field, PASSWORD_HINT, TextInput, errorMessage } from '@/components/admin/ui';

export default function ChangePasswordPage() {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setDone(false);
    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
      return;
    }
    setBusy(true);
    try {
      await updatePassword({ oldPassword, newPassword });
      setDone(true);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const e2 = err as { name?: string };
      setError(e2?.name === 'NotAuthorizedException' ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง' : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell title="เปลี่ยนรหัสผ่าน">
      <form onSubmit={onSubmit} className="max-w-xl">
        <Card
          title="ตั้งรหัสผ่านใหม่"
          footer={
            <Button type="submit" disabled={busy}>
              {busy ? 'กำลังบันทึก ...' : 'บันทึกรหัสผ่านใหม่'}
            </Button>
          }
          bodyClassName="space-y-4"
        >
          {error && <Alert onClose={() => setError('')}>{error}</Alert>}
          {done && <Alert tone="ok" onClose={() => setDone(false)}>เปลี่ยนรหัสผ่านเรียบร้อยแล้ว</Alert>}
          <Field label="รหัสผ่านปัจจุบัน">
            <TextInput type="password" autoComplete="current-password" required value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
          </Field>
          <Field label="รหัสผ่านใหม่" hint={PASSWORD_HINT}>
            <TextInput type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
          <Field label="ยืนยันรหัสผ่านใหม่">
            <TextInput type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>
        </Card>
      </form>
    </AdminShell>
  );
}
