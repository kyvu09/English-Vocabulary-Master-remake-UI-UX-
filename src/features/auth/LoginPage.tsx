import { useEffect, useState } from 'react';
import { navigateTo } from '@/lib/navigation';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile
} from 'firebase/auth';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';
import { auth, firebaseReady, googleProvider } from '@/lib/firebase/config';
import { ensureUserProfile } from '@/lib/firebase/userService';
import { useAuth } from './AuthProvider';
import { LoginIllustration } from './LoginIllustration';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

type AuthMode = 'login' | 'register' | 'forgot';

function getFriendlyFirebaseError(error: unknown): string {
  const err = error as { code?: string; message?: string };
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
    'auth/invalid-email': 'Email không hợp lệ.',
    'auth/user-not-found': 'Không tìm thấy tài khoản.',
    'auth/wrong-password': 'Mật khẩu không đúng.',
    'auth/email-already-in-use': 'Email này đã được sử dụng.',
    'auth/weak-password': 'Mật khẩu tối thiểu 6 ký tự.',
    'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
    'auth/network-request-failed': 'Không thể kết nối mạng. Hãy thử lại.',
    'auth/unauthorized-domain': 'Domain hiện tại chưa được cấp phép trong Firebase.',
    'auth/operation-not-allowed': 'Phương thức này chưa được bật trong Firebase.',
    'auth/missing-email': 'Vui lòng nhập địa chỉ email.'
  };
  return (err?.code && map[err.code]) || err?.message || 'Có lỗi xảy ra. Vui lòng thử lại.';
}

const SHORT_FEATURES = [
  { icon: Zap, label: 'Ôn tập SRS thông minh' },
  { icon: Gamepad2, label: '6 chế độ luyện tập' },
  { icon: Flame, label: 'Streak & 7 cấp Rank' }
];

export function LoginPage() {
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!loading && user) {
      navigateTo('/dashboard', { replace: true });
    }
  }, [loading, user]);

  if (!loading && user) {
    return null;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseReady || !auth) return;
    setStatusMsg(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      toast.success('Đăng nhập thành công!');
    } catch (err) {
      setStatusMsg({ type: 'error', text: getFriendlyFirebaseError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseReady || !auth) return;
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = name.trim();
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName });
      }
      await ensureUserProfile(cred.user);
      toast.success('Tạo tài khoản thành công!');
    } catch (err) {
      setStatusMsg({ type: 'error', text: getFriendlyFirebaseError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseReady || !auth) return;
    setStatusMsg(null);
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setStatusMsg({
        type: 'success',
        text: 'Đã gửi liên kết khôi phục mật khẩu qua email.'
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: getFriendlyFirebaseError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (!firebaseReady || !auth || !googleProvider) return;
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(cred.user);
      toast.success('Đăng nhập Google thành công!');
    } catch (err) {
      setStatusMsg({ type: 'error', text: getFriendlyFirebaseError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#f5f6ff] dark:bg-[#0b0f19] lg:grid lg:grid-cols-12">
      {/* LEFT PANEL: Deep Midnight Indigo + Floating Illustration + Curved Edge */}
      <section className="relative hidden lg:col-span-7 lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b0e2e] via-[#151854] to-[#2e238e] p-12 pr-24 text-white">
        {/* Soft background glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #4f46e5, transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-16 h-96 w-96 rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #7c3aed, transparent 70%)' }}
        />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-extrabold text-white shadow-lg shadow-indigo-950/50">
            EV
          </div>
          <div>
            <div className="text-base font-bold tracking-tight leading-tight">EV Master</div>
            <div className="text-xs text-indigo-200/75 leading-tight">
              English Vocabulary Master
            </div>
          </div>
        </div>

        {/* Center Hero: Minimal Copy + Illustration */}
        <div className="relative z-10 my-auto grid grid-cols-1 xl:grid-cols-12 items-center gap-6 py-6">
          <div className="xl:col-span-7 space-y-6">
            <h1 className="text-4xl xl:text-[42px] font-extrabold leading-[1.18] tracking-tight">
              Chinh phục từ vựng tiếng Anh{' '}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-purple-300 bg-clip-text text-transparent">
                mỗi ngày.
              </span>
            </h1>

            {/* Compact feature chips — concise, scannable */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              {SHORT_FEATURES.map((item, idx) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 * idx, duration: 0.3 }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.07] px-3.5 py-2 text-xs font-medium text-indigo-100 backdrop-blur-xs"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/35 text-indigo-200">
                    <item.icon className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>{item.label}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-5">
            <LoginIllustration />
          </div>
        </div>

        {/* Minimal Footer */}
        <div className="relative z-10 flex items-center gap-2 text-xs text-indigo-200/60">
          <Sparkles className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
          <span>© {new Date().getFullYear()} EV Master</span>
        </div>

        {/* Organic Curved Wave Divider into Right Panel */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 900"
          preserveAspectRatio="none"
          className="pointer-events-none absolute right-[-1px] top-0 h-full w-24 text-[#f5f6ff] dark:text-[#0b0f19]"
        >
          <path
            d="M120 0H52C12 180 6 350 28 530C46 675 34 800 58 900H120V0Z"
            fill="currentColor"
          />
        </svg>
      </section>

      {/* RIGHT PANEL: Floating Auth Card */}
      <section className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 py-6 sm:px-8 sm:py-10 lg:col-span-5">
        {/* Subtle decorative lavender orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-200/45 blur-3xl dark:bg-indigo-950/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-8 h-64 w-64 rounded-full bg-violet-200/40 blur-3xl dark:bg-violet-950/35"
        />

        {/* Mobile Brand Header */}
        <div className="relative z-10 mb-5 flex flex-col items-center gap-2 text-center lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-extrabold text-white shadow-md">
              EV
            </div>
            <div className="text-left">
              <div className="text-lg font-bold tracking-tight text-foreground leading-tight">
                EV Master
              </div>
              <div className="text-[11px] font-medium text-muted-foreground">
                Chinh phục từ vựng tiếng Anh mỗi ngày
              </div>
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="relative z-10 w-full max-w-[420px]"
        >
          <div className="rounded-[24px] sm:rounded-[28px] border border-indigo-100/80 bg-card p-5 sm:p-8 shadow-[0_20px_50px_-18px_rgba(79,70,229,0.18)] dark:border-border dark:shadow-2xl">
            {/* Pill Tab Switcher */}
            {mode !== 'forgot' ? (
              <div
                role="tablist"
                aria-label="Chọn chế độ tài khoản"
                className="grid grid-cols-2 gap-1.5 rounded-full bg-indigo-50/90 p-1.5 dark:bg-secondary/80"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setStatusMsg(null);
                  }}
                  className={cn(
                    'flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer',
                    mode === 'login'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  Đăng nhập
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setStatusMsg(null);
                  }}
                  className={cn(
                    'flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer',
                    mode === 'register'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Đăng ký
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setStatusMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Quay lại đăng nhập
              </button>
            )}

            {/* Graduation Emblem + Concise Heading */}
            <div className="mt-6 mb-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 to-violet-500/20 text-indigo-600 dark:text-indigo-400">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {mode === 'login'
                  ? 'Chào mừng trở lại!'
                  : mode === 'register'
                    ? 'Tạo tài khoản mới'
                    : 'Khôi phục mật khẩu'}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {mode === 'login'
                  ? 'Tiếp tục giữ chuỗi Streak và ôn từ vựng.'
                  : mode === 'register'
                    ? 'Bắt đầu hành trình học từ vựng ngay hôm nay.'
                    : 'Nhập email để nhận liên kết đặt lại mật khẩu.'}
              </p>
            </div>

            {!firebaseReady && (
              <div className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-medium text-amber-700 dark:text-amber-300">
                Chưa cấu hình biến môi trường Firebase (`VITE_FIREBASE_*`).
              </div>
            )}

            {statusMsg && (
              <div
                role="alert"
                className={cn(
                  'mb-4 rounded-2xl border p-3 text-xs font-medium',
                  statusMsg.type === 'error'
                    ? 'border-destructive/30 bg-destructive/10 text-destructive'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                )}
              >
                {statusMsg.text}
              </div>
            )}

            {/* Form */}
            <form
              onSubmit={
                mode === 'login'
                  ? handleLogin
                  : mode === 'register'
                    ? handleRegister
                    : handleForgot
              }
              className="space-y-4"
            >
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name" className="text-xs font-semibold text-foreground/90">
                    Tên hiển thị
                  </Label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      placeholder="Nguyễn Văn A"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={submitting || !firebaseReady}
                      className="h-11 w-full rounded-full border border-border/80 bg-secondary/50 pl-10 pr-4 text-base sm:text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="auth-email" className="text-xs font-semibold text-foreground/90">
                  Email
                </Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting || !firebaseReady}
                    className="h-11 w-full rounded-full border border-border/80 bg-secondary/50 pl-10 pr-4 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="auth-password"
                      className="text-xs font-semibold text-foreground/90"
                    >
                      Mật khẩu
                    </Label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setStatusMsg(null);
                        }}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        Quên mật khẩu?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting || !firebaseReady}
                      className="h-11 w-full rounded-full border border-border/80 bg-secondary/50 pl-10 pr-11 text-base sm:text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={submitting || !firebaseReady}
                className="mt-1 h-11 w-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:opacity-95"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === 'login' ? (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                ) : mode === 'register' ? (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mail className="h-4 w-4" aria-hidden="true" />
                )}
                {mode === 'login'
                  ? 'Đăng nhập'
                  : mode === 'register'
                    ? 'Tạo tài khoản'
                    : 'Gửi liên kết khôi phục'}
              </Button>
            </form>

            {mode !== 'forgot' && (
              <>
                <div className="relative my-5 flex items-center">
                  <div className="flex-grow border-t border-border/80" />
                  <span className="mx-3 text-xs font-medium text-muted-foreground">hoặc</span>
                  <div className="flex-grow border-t border-border/80" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleGoogle}
                  disabled={submitting || !firebaseReady}
                  className="h-11 w-full rounded-full border-border bg-card hover:bg-secondary/60"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Tiếp tục với Google
                </Button>
              </>
            )}
          </div>

          {/* Trust Footer */}
          <div className="mt-5 flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-indigo-500" aria-hidden="true" />
            <span>An toàn · Bảo mật · Riêng tư</span>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
