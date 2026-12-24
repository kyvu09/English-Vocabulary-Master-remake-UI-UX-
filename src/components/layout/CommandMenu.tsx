import { useEffect } from 'react';
import { useNavigate } from '@/lib/navigation';
import {
  Award,
  BarChart3,
  BookOpen,
  Gamepad2,
  Home,
  Layers,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command';
import { useSettingsStore } from '@/features/settings/settingsStore';

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const navigate = useNavigate();
  const cycleTheme = useSettingsStore((s) => s.cycleTheme);
  const sfxEnabled = useSettingsStore((s) => s.sfxEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() || '';
      const isTyping = ['input', 'textarea', 'select'].includes(tag) || Boolean(target?.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
        return;
      }
      if (e.key === '/' && !isTyping && !open) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const runAndClose = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Tìm trang hoặc thao tác nhanh..." />
      <CommandList>
        <CommandEmpty>Không tìm thấy kết quả phù hợp.</CommandEmpty>

        <CommandGroup heading="Thao tác nhanh">
          <CommandItem
            onSelect={() => runAndClose(() => navigate('/vocabulary?action=add'))}
          >
            <Plus className="h-4 w-4 text-primary" />
            <span>Thêm từ vựng mới</span>
          </CommandItem>
          <CommandItem
            onSelect={() => runAndClose(() => navigate('/practice?mode=srs_flashcard&source=srs_due'))}
          >
            <Sparkles className="h-4 w-4 text-violet-500" />
            <span>Ôn tập SRS hôm nay</span>
          </CommandItem>
          <CommandItem
            onSelect={() => runAndClose(() => navigate('/sessions?action=new'))}
          >
            <Layers className="h-4 w-4 text-emerald-500" />
            <span>Tạo buổi học mới</span>
          </CommandItem>
        </CommandGroup>

        <CommandGroup heading="Điều hướng">
          <CommandItem onSelect={() => runAndClose(() => navigate('/dashboard'))}>
            <Home className="h-4 w-4" />
            <span>Trang chủ (Dashboard)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/vocabulary'))}>
            <BookOpen className="h-4 w-4" />
            <span>Từ vựng (Vocabulary)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/sessions'))}>
            <Layers className="h-4 w-4" />
            <span>Buổi học (Sessions)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/practice'))}>
            <Gamepad2 className="h-4 w-4" />
            <span>Luyện tập (Practice)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/results'))}>
            <BarChart3 className="h-4 w-4" />
            <span>Kết quả học tập (Results)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/leaderboard'))}>
            <Award className="h-4 w-4" />
            <span>Bảng xếp hạng 7 cấp bậc (Leaderboard)</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/settings'))}>
            <Settings className="h-4 w-4" />
            <span>Cài đặt (Settings)</span>
          </CommandItem>
        </CommandGroup>

        <CommandGroup heading="Tùy chỉnh nhanh">
          <CommandItem
            onSelect={() =>
              runAndClose(() => {
                const next = cycleTheme();
                const labels = { light: 'Sáng', dark: 'Tối', system: 'Theo hệ thống' };
                toast.info(`Giao diện: ${labels[next]}`);
              })
            }
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <Moon className="hidden h-4 w-4 dark:block" />
            <span>Chuyển giao diện Sáng / Tối / Hệ thống</span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              runAndClose(() => {
                setSfxEnabled(!sfxEnabled);
                toast.info(!sfxEnabled ? 'Đã bật âm thanh' : 'Đã tắt âm thanh');
              })
            }
          >
            {sfxEnabled ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span>{sfxEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
