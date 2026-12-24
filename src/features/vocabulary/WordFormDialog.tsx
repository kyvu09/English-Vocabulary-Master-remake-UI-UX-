import { useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Loader2, Save, Search, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { lookupWordDetails } from '@/lib/dictionary/lookup';
import { speakWord } from '@/lib/audio/speech';
import { getWordEnglish, PART_OF_SPEECH_LABELS, PRIMARY_POS_OPTIONS } from '@/lib/utils/text';
import type { StudySession, VocabularyWord } from '@/types/models';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import type { SaveWordInput } from './useVocabulary';

const wordSchema = z.object({
  english: z.string().trim().min(1, 'Vui lòng nhập từ tiếng Anh'),
  phonetic: z.string().optional(),
  partOfSpeech: z.string().optional(),
  meaning: z.string().trim().min(1, 'Vui lòng nhập nghĩa tiếng Việt'),
  sessionId: z.string().min(1, 'Vui lòng chọn buổi học')
});

type WordFormValues = z.infer<typeof wordSchema>;

interface WordFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingWord: VocabularyWord | null;
  sessions: StudySession[];
  defaultSessionId?: string;
  onSave: (input: SaveWordInput) => Promise<void>;
}

export function WordFormDialog({
  open,
  onOpenChange,
  editingWord,
  sessions,
  defaultSessionId,
  onSave
}: WordFormDialogProps) {
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const englishInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    getValues,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<WordFormValues>({
    resolver: zodResolver(wordSchema),
    defaultValues: {
      english: '',
      phonetic: '',
      partOfSpeech: '',
      meaning: '',
      sessionId: ''
    }
  });

  useEffect(() => {
    if (!open) return;
    setLookupHint(null);
    if (editingWord) {
      reset({
        english: getWordEnglish(editingWord),
        phonetic: editingWord.phonetic || '',
        partOfSpeech: editingWord.partOfSpeech || '',
        meaning: editingWord.meaning || '',
        sessionId: editingWord.sessionId || ''
      });
      setAudioUrl(editingWord.audioUrl || '');
    } else {
      reset({
        english: '',
        phonetic: '',
        partOfSpeech: '',
        meaning: '',
        sessionId: defaultSessionId && defaultSessionId !== 'all' ? defaultSessionId : sessions[0]?.id || ''
      });
      setAudioUrl('');
    }
    setTimeout(() => englishInputRef.current?.focus(), 120);
  }, [open, editingWord, defaultSessionId, sessions, reset]);

  const handleLookup = async () => {
    const word = getValues('english').trim();
    if (!word) {
      toast.warning('Hãy nhập từ tiếng Anh trước khi tra cứu.');
      return;
    }

    setLookingUp(true);
    setLookupHint(null);
    try {
      const details = await lookupWordDetails(word);
      if (details && (details.meaning || details.phonetic || details.partOfSpeech)) {
        if (details.meaning) setValue('meaning', details.meaning, { shouldValidate: true });
        if (details.phonetic) setValue('phonetic', details.phonetic);
        if (details.partOfSpeech && PART_OF_SPEECH_LABELS[details.partOfSpeech]) {
          setValue('partOfSpeech', details.partOfSpeech);
        }
        if (details.audioUrl) setAudioUrl(details.audioUrl);
        setLookupHint('Đã tự động điền nghĩa, phiên âm và loại từ.');
      } else {
        toast.info('Không tìm thấy nghĩa tự động. Bạn có thể tự nhập bên dưới.');
      }
    } catch {
      toast.error('Lỗi kết nối từ điển. Vui lòng tự nhập nghĩa.');
    } finally {
      setLookingUp(false);
    }
  };

  const onSubmit = async (values: WordFormValues) => {
    const session = sessions.find((s) => s.id === values.sessionId);
    try {
      await onSave({
        id: editingWord?.id,
        english: values.english,
        phonetic: values.phonetic,
        partOfSpeech: values.partOfSpeech,
        meaning: values.meaning,
        audioUrl: audioUrl || undefined,
        sessionId: values.sessionId,
        sessionName: session?.name || 'Chưa xác định'
      });

      if (editingWord) {
        toast.success(`Đã cập nhật "${values.english}"`);
        onOpenChange(false);
      } else {
        toast.success(`Đã thêm "${values.english}" — tiếp tục nhập từ mới!`);
        // Preserve selected session for fast batch entry (legacy loved UX)
        reset({
          english: '',
          phonetic: '',
          partOfSpeech: '',
          meaning: '',
          sessionId: values.sessionId
        });
        setAudioUrl('');
        setLookupHint(null);
        setTimeout(() => englishInputRef.current?.focus(), 80);
      }
    } catch (err) {
      toast.error((err as Error).message || 'Lưu từ vựng thất bại.');
    }
  };

  const englishField = register('english');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingWord ? 'Chỉnh sửa từ vựng' : 'Thêm từ vựng mới'}</DialogTitle>
          <DialogDescription>
            Nhập từ tiếng Anh rồi nhấn Enter hoặc nút <strong>Tra nhanh</strong> để tự điền nghĩa và IPA.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="word-english">Từ tiếng Anh *</Label>
            <div className="flex gap-2">
              <Input
                id="word-english"
                placeholder="Ví dụ: resilient, look forward to..."
                {...englishField}
                ref={(el) => {
                  englishField.ref(el);
                  englishInputRef.current = el;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !editingWord && !getValues('meaning').trim()) {
                    e.preventDefault();
                    handleLookup();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleLookup}
                disabled={lookingUp}
                className="shrink-0"
              >
                {lookingUp ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Tra nhanh
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => speakWord(getValues('english'), { audioUrl })}
                title="Nghe phát âm"
                aria-label="Nghe phát âm"
              >
                <Volume2 className="h-4 w-4" />
              </Button>
            </div>
            {errors.english && (
              <p className="text-xs font-medium text-destructive">{errors.english.message}</p>
            )}
            {lookupHint && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> {lookupHint}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="word-phonetic">Phiên âm (IPA)</Label>
              <Input
                id="word-phonetic"
                placeholder="/rɪˈzɪl.jənt/"
                className="font-mono text-xs"
                {...register('phonetic')}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Loại từ</Label>
              <Controller
                control={control}
                name="partOfSpeech"
                render={({ field }) => (
                  <Select
                    value={field.value || 'none'}
                    onValueChange={(v) => field.onChange(v === 'none' ? '' : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="-- Chọn loại từ --" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">-- Chọn loại từ --</SelectItem>
                      {PRIMARY_POS_OPTIONS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {PART_OF_SPEECH_LABELS[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="word-meaning">Nghĩa tiếng Việt *</Label>
            <Input
              id="word-meaning"
              placeholder="kiên cường; bền bỉ (ngăn cách nhiều nghĩa bằng dấu ;)"
              {...register('meaning')}
            />
            {errors.meaning && (
              <p className="text-xs font-medium text-destructive">{errors.meaning.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Buổi học *</Label>
            <Controller
              control={control}
              name="sessionId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        sessions.length
                          ? '-- Chọn buổi học --'
                          : 'Chưa có buổi học (hãy tạo ở mục Buổi học)'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.sessionId && (
              <p className="text-xs font-medium text-destructive">{errors.sessionId.message}</p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button type="submit" disabled={isSubmitting || sessions.length === 0}>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {editingWord ? 'Lưu thay đổi' : 'Lưu từ'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
