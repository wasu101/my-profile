'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, confirmSignIn, getCurrentUser, type SignInOutput } from 'aws-amplify/auth';
import { Alert, Button, Field, PASSWORD_HINT, TextInput, errorMessage } from '@/components/admin/ui';

type Step = 'signIn' | 'newPassword';

export default function AdminLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in → straight to the dashboard
  useEffect(() => {
    getCurrentUser().then(() => router.replace('/admin')).catch(() => {});
  }, [router]);

  const handleStep = (result: SignInOutput) => {
    const next = result.nextStep.signInStep;
    if (next === 'DONE') {
      router.replace('/admin');
    } else if (next === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') {
      setStep('newPassword');
    } else {
      setError(`ขั้นตอนนี้ยังไม่รองรับ (${next}) กรุณาติดต่อผู้ดูแลระบบ`);
    }
  };

  const onSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      handleStep(await signIn({ username: email.trim(), password }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
      return;
    }
    setBusy(true);
    try {
      handleStep(await confirmSignIn({ challengeResponse: newPassword }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white brut-border brut-shadow-lg">
        <div className="bg-brut-yellow border-b-[3px] border-brut-ink px-5 py-3 font-mono-brut font-bold">
          $ sudo login <span className="text-brut-pink">admin</span>
        </div>

        {step === 'signIn' ? (
          <form onSubmit={onSignIn} className="p-5 space-y-4">
            <h1 className="brut-heading text-2xl">เข้าสู่ระบบหลังบ้าน</h1>
            {error && <Alert>{error}</Alert>}
            <Field label="อีเมล">
              <TextInput type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="รหัสผ่าน">
              <TextInput type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'กำลังเข้าสู่ระบบ ...' : 'เข้าสู่ระบบ'}
            </Button>
            <p className="text-xs text-zinc-600">บัญชีผู้ใช้สร้างโดยผู้ดูแลระบบเท่านั้น</p>
          </form>
        ) : (
          <form onSubmit={onNewPassword} className="p-5 space-y-4">
            <h1 className="brut-heading text-2xl">ตั้งรหัสผ่านใหม่</h1>
            <p className="text-sm text-zinc-700">
              เข้าสู่ระบบครั้งแรกด้วยรหัสผ่านชั่วคราว กรุณาตั้งรหัสผ่านใหม่ของคุณ
            </p>
            {error && <Alert>{error}</Alert>}
            <Field label="รหัสผ่านใหม่" hint={PASSWORD_HINT}>
              <TextInput type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </Field>
            <Field label="ยืนยันรหัสผ่านใหม่">
              <TextInput type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'กำลังบันทึก ...' : 'บันทึกและเข้าสู่ระบบ'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
