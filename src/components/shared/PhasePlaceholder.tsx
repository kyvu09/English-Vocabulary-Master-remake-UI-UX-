import { Construction } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';
import { Button } from '@/components/ui/button';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord } from '@/lib/audio/speech';
import { toast } from 'sonner';

interface PhasePlaceholderProps {
  title: string;
  subtitle: string;
  phaseLabel: string;
}

export function PhasePlaceholder({ title, subtitle, phaseLabel }: PhasePlaceholderProps) {
  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />
      <EmptyState
        icon={<Construction className="h-6 w-6 text-primary" />}
        title={`Đang chuẩn bị triển khai ở ${phaseLabel}`}
        description="Khung ứng dụng (Auth, Firebase Offline, Audio Engine, Topbar, Sidebar, Command Palette Ctrl+K) đã hoạt động đầy đủ."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                soundEffects.playCorrect(3);
                toast.success('Audio FX hoạt động mượt mà!');
              }}
            >
              Test Âm thanh SFX
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => speakWord('Vocabulary master')}
            >
              Test Phát âm TTS
            </Button>
          </div>
        }
      />
    </div>
  );
}
