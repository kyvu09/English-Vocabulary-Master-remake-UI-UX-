import { useState } from 'react';
import { Navigate } from 'react-router-dom';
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
  BookOpen,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Mail,
  Sparkles,
  Trophy
} from 'lucide-react';
import { toast } from 'sonner';
import { auth, firebaseReady, googleProvider } from '@/lib/firebase/config';
import { ensureUserProfile } from '@/lib/firebase/userService';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type AuthMode = 'login' | 'register' | 'forgot';

function getFriendlyFirebaseError(error: unknown): string {
  const err = error as { code?: string; message?: string };
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
    'auth/invalid-email': 'Email không hợp lệ.',
    'auth/user-not-found': 'Không tìm thấy tài khoản.',
    'auth/wrong-password': 'Mật khẩu không đúng.',
    'auth/email-already-in-use': 'Email này đã được sử dụng.',
    'auth/weak-password': 'Mật khẩu quá yếu. Hãy dùng ít nhất 6 ký tự.',
    'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
    'auth/network-request-failed': 'Không thể kết nối mạng. Hãy thử lại.',
    'auth/unauthorized-domain': 'Domain hiện tại chưa được thêm vào Firebase Authentication.',
    'auth/operation-not-allowed': 'Provider này chưa được bật trong Firebase.',
    'auth/missing-email': 'Vui lòng nhập địa chỉ email.'
  };
  return (err?.code && map[err.code]) || err?.message || 'Có lỗi xảy ra. Vui lòng thử lại.';
}

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'Ôn tập ngắt quãng SRS (SM-2)',
    desc: 'Nhắc ôn đúng thời điểm não sắp quên để nhớ từ lâu gấp 3 lần.'
  },
  {
    icon: BookOpen,
    title: '6 chế độ luyện tập tương tác',
    desc: 'Flashcard SRS, Trắc nghiệm, Nghe viết, Ghép cặp, Dịch văn bản & AI Quiz.'
  },
  {
    icon: Flame,
    title: 'Daily Streak & Activity Heatmap',
    desc: 'Theo dõi chuỗi ngày học và biểu đồ nhiệt 26 tuần trực quan.'
  },
  {
    icon: Trophy,
    title: '7 cấp bậc Rank & Âm thanh phản hồi',
    desc: 'Tích điểm combo leo từ Iron lên Chromium với giao diện đổi màu theo hạng.'
  }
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

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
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
        text: 'Đã gửi liên kết đặt lại mật khẩu! Hãy kiểm tra hộp thư đến hoặc Spam.'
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
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left Brand Panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-12 text-white">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #6366f1, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #10b981, transparent 70%)' }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-lg shadow-lg">
            EV
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight">EV Master</div>
            <div className="text-xs text-slate-400">English Vocabulary Master</div>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
              <Sparkles className="h-3.5 w-3.5" /> Phiên bản Premium EdTech
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight">
              Chinh phục từ vựng tiếng Anh mỗi ngày — khoa học & đầy hứng khởi.
            </h1>
            <p className="mt-3 text-base text-slate-300">
              Đồng bộ tức thì qua Firebase, hỗ trợ học ngoại tuyến (PWA) và cá nhân hóa lịch ôn
              tập theo trí nhớ của riêng bạn.
            </p>
          </div>

          <div className="grid gap-4">
            {HIGHLIGHTS.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 * idx, duration: 0.35 }}
                className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xs"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300">
                  <item.icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} EV Master · Bảo toàn 100% dữ liệu học tập của bạn.
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md"
        >
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 font-extrabold text-white shadow">
              EV
            </div>
            <div>
              <div className="text-lg font-extrabold tracking-tight">EV Master</div>
              <div className="text-xs text-muted-foreground">Học từ vựng thông minh</div>
            </div>
          </div>

          <Card className="shadow-md">
            <CardHeader className="pb-4">
              {mode === 'forgot' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setStatusMsg(null);
                    }}
                    className="mb-2 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
                  </button>
                  <CardTitle className="text-xl">Khôi phục mật khẩu</CardTitle>
                  <CardDescription>
                    Nhập email đã đăng ký, hệ thống sẽ gửi liên kết đặt lại mật khẩu.
                  </CardDescription>
                </>
              ) : (
                <>
                  <Tabs
                    value={mode}
                    onValueChange={(v) => {
                      setMode(v as AuthMode);
                      setStatusMsg(null);
                    }}
                    className="w-full"
                  >
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="login">Đăng nhập</TabsTrigger>
                      <TabsTrigger value="register">Đăng ký</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <CardTitle className="pt-3 text-xl">
                    {mode === 'login' ? 'Chào mừng trở lại!' : 'Tạo tài khoản mới'}
                  </CardTitle>
                  <CardDescription>
                    {mode === 'login'
                      ? 'Đăng nhập để tiếp tục giữ chuỗi Streak và ôn từ vựng.'
                      : 'Bắt đầu hành trình chinh phục từ vựng tiếng Anh ngay hôm nay.'}
                  </CardDescription>
                </>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {!firebaseReady && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-medium text-amber-700 dark:text-amber-300">
                  Chưa cấu hình biến môi trường Firebase (`VITE_FIREBASE_*` trong file `.env`).
                </div>
              )}

              {statusMsg && (
                <div
                  role="alert"
                  className={
                    statusMsg.type === 'error'
                      ? 'rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive'
                      : 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300'
                  }
                >
                  {statusMsg.text}
                </div>
              )}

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
                    <Label htmlFor="auth-name">Tên hiển thị</Label>
                    <Input
                      id="auth-name"
                      type="text"
                      placeholder="Nguyễn Văn A"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={submitting || !firebaseReady}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">Email</Label>
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting || !firebaseReady}
                  />
                </div>

                {mode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="auth-password">Mật khẩu</Label>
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
                      <Input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        placeholder="••••••••"
                        className="pr-10"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={submitting || !firebaseReady}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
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
                  className="w-full"
                  size="lg"
                  disabled={submitting || !firebaseReady}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login' && 'Đăng nhập'}
                  {mode === 'register' && 'Tạo tài khoản'}
                  {mode === 'forgot' && (
                    <>
                      <Mail className="h-4 w-4" /> Gửi liên kết khôi phục
                    </>
                  )}
                </Button>
              </form>

              {mode !== 'forgot' && (
                <>
                  <div className="relative my-2 flex items-center">
                    <div className="flex-grow border-t border-border" />
                    <span className="mx-3 text-xs font-medium text-muted-foreground">hoặc</span>
                    <div className="flex-grow border-t border-border" />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    size="lg"
                    onClick={handleGoogle}
                    disabled={submitting || !firebaseReady}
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
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
