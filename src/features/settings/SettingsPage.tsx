import { useState } from 'react';
import { sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import {
  Check,
  Download,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  Save,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  User as UserIcon,
  Volume2
} from 'lucide-react';
import { toast } from 'sonner';
import { auth } from '@/lib/firebase/config';
import { ensureUserProfile } from '@/lib/firebase/userService';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSettingsStore } from './settingsStore';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord } from '@/lib/audio/speech';
import { cn } from '@/lib/utils/cn';
import type { ThemePreference } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

export function SettingsPage() {
  const { user, rank, logout } = useAuth();
  const settings = useSettingsStore();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const [geminiInput, setGeminiInput] = useState(settings.customGeminiKey);
  const hasEnvGemini = Boolean((import.meta.env.VITE_GEMINI_API_KEY || '').trim());

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth?.currentUser) return;
    const trimmed = displayName.trim();
    if (!trimmed) {
      toast.warning('Tên hiển thị không được để trống.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile(auth.currentUser, {
        displayName: trimmed,
        photoURL: photoURL.trim() || null
      });
      await ensureUserProfile(auth.currentUser);
      toast.success('Đã cập nhật hồ sơ cá nhân.');
    } catch (err) {
      toast.error((err as Error).message || 'Không thể cập nhật hồ sơ.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!auth || !user?.email) {
      toast.warning('Tài khoản chưa có email để gửi liên kết đặt lại mật khẩu.');
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast.success(`Đã gửi email đổi mật khẩu tới ${user.email}.`);
    } catch (err) {
      toast.error((err as Error).message || 'Không thể gửi email đổi mật khẩu.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleSaveGeminiKey = () => {
    settings.setCustomGeminiKey(geminiInput);
    toast.success(
      geminiInput.trim()
        ? 'Đã lưu Gemini API Key cá nhân (chỉ lưu trên trình duyệt này).'
        : 'Đã xóa Gemini API Key cá nhân.'
    );
  };

  const initial = (displayName || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Cài đặt"
        subtitle="Quản lý hồ sơ cá nhân, giao diện, mục tiêu SRS, âm thanh phản hồi và khóa AI"
        icon={<Settings />}
      />

      {/* 1. Account & Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-primary" /> Hồ sơ tài khoản
          </CardTitle>
          <CardDescription>Thông tin hiển thị đồng bộ với Firebase Authentication</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 border border-border">
                <AvatarImage src={photoURL.trim() || undefined} alt={displayName} />
                <AvatarFallback className="text-base">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="font-bold text-foreground truncate">
                  {displayName || user?.email || 'Học viên'}
                </div>
                <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-name">Tên hiển thị</Label>
                <Input
                  id="settings-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Tên của bạn"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-photo">URL ảnh đại diện (tùy chọn)</Label>
                <Input
                  id="settings-photo"
                  value={photoURL}
                  onChange={(e) => setPhotoURL(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 pt-2">
              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                <Button type="submit" disabled={savingProfile} className="w-full sm:w-auto">
                  <Save className="h-4 w-4" /> Lưu hồ sơ
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePasswordReset}
                  disabled={sendingReset}
                  className="w-full sm:w-auto"
                >
                  <Mail className="h-4 w-4" /> Gửi email đổi mật khẩu
                </Button>
              </div>
              <Button
                type="button"
                variant="destructive"
                onClick={logout}
                className="w-full sm:w-auto"
              >
                <LogOut className="h-4 w-4" /> Đăng xuất
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 2. Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-primary" /> Giao diện & Màu sắc
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>Chế độ hiển thị</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'light', label: 'Sáng', icon: Sun },
                  { value: 'dark', label: 'Tối', icon: Moon },
                  { value: 'system', label: 'Hệ thống', icon: Monitor }
                ] as Array<{ value: ThemePreference; label: string; icon: typeof Sun }>
              ).map((item) => {
                const active = settings.theme === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => settings.setTheme(item.value)}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all cursor-pointer',
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <item.icon className="h-4 w-4" /> {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-secondary/35 p-4">
            <div>
              <div className="text-sm font-semibold">
                Điểm nhấn màu theo cấp bậc Rank ({rank.name})
              </div>
              <div className="text-xs text-muted-foreground">
                Hiển thị sắc màu cấp bậc trên huy hiệu và thanh tiến độ (giữ nút bấm luôn hài hòa)
              </div>
            </div>
            <Switch
              checked={settings.rankThemeEnabled}
              onCheckedChange={settings.setRankThemeEnabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Daily Goal & SRS */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-emerald-500" /> Mục tiêu học tập & SRS
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>Mục tiêu số từ luyện mỗi ngày</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[10, 20, 30, 50].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => {
                    settings.setDailyGoal(goal);
                    toast.success(`Đã đặt mục tiêu ${goal} từ / ngày`);
                  }}
                  className={cn(
                    'rounded-xl border py-2.5 text-sm font-bold tabular-nums transition-all cursor-pointer',
                    settings.dailyGoal === goal
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-secondary'
                  )}
                >
                  {goal} từ
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Số từ mới tối đa đưa vào hàng đợi SRS mỗi phiên</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[10, 20, 30, 50].map((lim) => (
                <button
                  key={lim}
                  type="button"
                  onClick={() => settings.setSrsDailyNewLimit(lim)}
                  className={cn(
                    'rounded-xl border py-2 text-sm font-bold tabular-nums transition-all cursor-pointer',
                    settings.srsDailyNewLimit === lim
                      ? 'border-primary bg-primary/12 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {lim} từ mới
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Audio FX & Speech */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-violet-500" /> Âm thanh phản hồi & Phát âm
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold">Hiệu ứng âm thanh (SFX)</div>
              <div className="text-xs text-muted-foreground">
                Phát tiếng phản hồi khi đúng, sai, tăng combo, đếm ngược và thăng Rank
              </div>
            </div>
            <Switch checked={settings.sfxEnabled} onCheckedChange={settings.setSfxEnabled} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Âm lượng SFX</span>
              <span className="font-mono tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => settings.setSfxVolume(Number(e.target.value) / 100)}
                disabled={!settings.sfxEnabled}
                className="flex-1 accent-primary cursor-pointer"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => soundEffects.playCorrect(3)}
                disabled={!settings.sfxEnabled}
              >
                Nghe thử
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div>
              <div className="text-sm font-bold">Tự động phát âm tiếng Anh khi luyện tập</div>
              <div className="text-xs text-muted-foreground">
                Đọc tự động ở SRS Flashcard, Trắc nghiệm, Quiz và Ghép cặp
              </div>
            </div>
            <Switch checked={settings.autoSpeak} onCheckedChange={settings.setAutoSpeak} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tốc độ đọc phát âm (TTS)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => speakWord('English vocabulary master')}
              >
                <Volume2 className="h-3.5 w-3.5" /> Đọc thử
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { rate: 0.75, label: 'Chậm (0.75x)' },
                { rate: 0.9, label: 'Vừa (0.9x)' },
                { rate: 1.0, label: 'Tự nhiên (1.0x)' }
              ].map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  onClick={() => settings.setTtsRate(opt.rate)}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer',
                    settings.ttsRate === opt.rate
                      ? 'border-primary bg-primary/12 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 5. Gemini AI Quiz Key (BYOK) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sky-500" /> AI Quiz — Gemini API Key
          </CardTitle>
          <CardDescription>
            Khóa được lưu cục bộ trên trình duyệt của bạn (BYOK), giúp dùng AI Quiz an toàn trên
            Firebase Hosting tĩnh.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 text-xs">
            <Badge variant={settings.customGeminiKey || hasEnvGemini ? 'success' : 'warning'}>
              {settings.customGeminiKey
                ? 'Đang dùng Key cá nhân'
                : hasEnvGemini
                  ? 'Đang dùng Key mặc định từ môi trường'
                  : 'Chưa cấu hình Key'}
            </Badge>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="password"
                placeholder="AIzaSy..."
                className="pl-9 font-mono text-base sm:text-xs"
                value={geminiInput}
                onChange={(e) => setGeminiInput(e.target.value)}
              />
            </div>
            <Button type="button" onClick={handleSaveGeminiKey} className="w-full sm:w-auto">
              <Check className="h-4 w-4" /> Lưu Key
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 6. PWA & Offline Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" /> Ứng dụng & Chế độ Ngoại tuyến (PWA)
          </CardTitle>
          <CardDescription>
            EV Master hỗ trợ cài đặt ra màn hình chính (Android/iOS/Desktop) và lưu đệm Firestore
            trên thiết bị bằng IndexedDB.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="space-y-1">
            <div>
              <span className="text-muted-foreground">Trạng thái mạng: </span>
              <strong className="text-foreground">
                {typeof navigator !== 'undefined' && navigator.onLine ? 'Trực tuyến' : 'Ngoại tuyến'}
              </strong>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="success">Firestore Offline: Đang bật</Badge>
              {isInstalled && <Badge variant="default">Đã cài đặt dạng App</Badge>}
            </div>
          </div>

          {canInstall ? (
            <Button
              type="button"
              onClick={async () => {
                const ok = await promptInstall();
                if (ok) toast.success('Đang cài đặt EV Master lên thiết bị...');
              }}
            >
              <Download className="h-4 w-4" /> Cài đặt ứng dụng
            </Button>
          ) : !isInstalled ? (
            <span className="text-xs text-muted-foreground">
              Mở menu trình duyệt → &quot;Thêm vào màn hình chính&quot; để cài App
            </span>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
