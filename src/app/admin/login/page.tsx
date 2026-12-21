'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, confirmSignIn, getCurrentUser, type SignInOutput } from 'aws-amplify/auth';
import { Lock, Mail } from 'lucide-react';
import { Alert, Button, IconInput, PASSWORD_HINT, errorMessage } from '@/components/admin/ui';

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#e9ecef] px-4 py-12">
      <div className="w-full max-w-[360px]">
        <p className="text-center text-[2.1rem] font-light text-[#495057] mb-4">
          <b className="font-bold">worrakan</b>.dev
        </p>

        <div className="bg-white rounded border-t-[3px] border-t-[#007bff] shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)]">
          <div className="text-center py-3 border-b border-black/10 text-xl">
            <b>Admin</b> Panel
          </div>

          {step === 'signIn' ? (
            <form onSubmit={onSignIn} className="p-5 space-y-3">
              <p className="text-center text-sm text-[#6c757d] pb-1">ลงชื่อเข้าใช้เพื่อจัดการเว็บไซต์</p>
              {error && <Alert>{error}</Alert>}
              <IconInput
                type="email"
                placeholder="อีเมล"
                aria-label="อีเมล"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
              />
              <IconInput
                type="password"
                placeholder="รหัสผ่าน"
                aria-label="รหัสผ่าน"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
              />
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'กำลังเข้าสู่ระบบ ...' : 'เข้าสู่ระบบ'}
              </Button>
              <p className="text-xs text-center text-[#6c757d] pt-1">บัญชีผู้ใช้สร้างโดยผู้ดูแลระบบเท่านั้น</p>
            </form>
          ) : (
            <form onSubmit={onNewPassword} className="p-5 space-y-3">
              <p className="text-center text-sm text-[#6c757d] pb-1">
                เข้าสู่ระบบครั้งแรกด้วยรหัสผ่านชั่วคราว กรุณาตั้งรหัสผ่านใหม่
              </p>
              {error && <Alert>{error}</Alert>}
              <IconInput
                type="password"
                placeholder="รหัสผ่านใหม่"
                aria-label="รหัสผ่านใหม่"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
              />
              <IconInput
                type="password"
                placeholder="ยืนยันรหัสผ่านใหม่"
                aria-label="ยืนยันรหัสผ่านใหม่"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
              />
              <p className="text-xs text-[#6c757d]">{PASSWORD_HINT}</p>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'กำลังบันทึก ...' : 'บันทึกและเข้าสู่ระบบ'}
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-sm mt-4">
          <Link href="/" className="text-[#007bff] hover:underline">← กลับไปหน้าเว็บไซต์</Link>
        </p>
      </div>
    </div>
  );
}
