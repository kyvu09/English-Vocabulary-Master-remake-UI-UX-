import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Gamepad2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthProvider';
import { useVocabulary } from '@/features/vocabulary/useVocabulary';
import { useSessions } from '@/features/sessions/useSessions';
import { useSettingsStore } from '@/features/settings/settingsStore';
import {
  buildWordBatch,
  PRACTICE_MODES,
  selectPracticeWords,
  type PracticeConfigOptions,
  type PracticeSource
} from './practiceUtils';
import { commitPracticeResult } from './practiceService';
import { PracticeConfig } from './PracticeConfig';
import { PracticeSummary, type PracticeSummaryData } from './PracticeSummary';
import { SrsFlashcardMode, type ModeFinishPayload } from './modes/SrsFlashcardMode';
import { TextQuizMode } from './modes/TextQuizMode';
import { McqQuizMode } from './modes/McqQuizMode';
import { ListeningMode } from './modes/ListeningMode';
import { MatchPairsMode } from './modes/MatchPairsMode';
import { AiQuizMode } from './modes/AiQuizMode';
import { stopSpeaking } from '@/lib/audio/speech';
import type { PracticeDirection, PracticeMode, VocabularyWord } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

type Stage = 'config' | 'playing' | 'summary';

function readLastMode(): PracticeMode {
  try {
    const saved = localStorage.getItem('practice-last-mode') as PracticeMode | null;
    if (saved && PRACTICE_MODES.some((m) => m.value === saved)) return saved;
  } catch {
    // ignore
  }
  return 'srs_flashcard';
}

export function PracticePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { words, loading } = useVocabulary();
  const { sessions } = useSessions();
  const srsDailyNewLimit = useSettingsStore((s) => s.srsDailyNewLimit);

  const [stage, setStage] = useState<Stage>('config');
  const [runKey, setRunKey] = useState(0);
  const [activeWords, setActiveWords] = useState<VocabularyWord[]>([]);
  const [summaryData, setSummaryData] = useState<PracticeSummaryData | null>(null);

  const [config, setConfig] = useState<PracticeConfigOptions>({
    mode: readLastMode(),
    source: 'all',
    sessionId: 'all',
    direction: 'en-vi',
    questionCount: 10,
    mcqTimeSec: 12
  });

  // Apply URL query parameters (?mode=...&source=...&session=...)
  useEffect(() => {
    const modeParam = searchParams.get('mode') as PracticeMode | null;
    const sourceParam = searchParams.get('source') as PracticeSource | null;
    const sessionParam = searchParams.get('session');

    setConfig((prev) => {
      const next = { ...prev };
      if (modeParam && PRACTICE_MODES.some((m) => m.value === modeParam)) {
        next.mode = modeParam;
      }
      if (sourceParam && ['all', 'session', 'weak', 'srs_due'].includes(sourceParam)) {
        next.source = sourceParam;
      }
      if (sessionParam) {
        next.source = 'session';
        next.sessionId = sessionParam;
      }
      return next;
    });
  }, [searchParams]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const startSession = () => {
    const pool = selectPracticeWords(words, {
      source: config.source,
      sessionId: config.sessionId,
      sessions,
      maxNewSrs: srsDailyNewLimit
    });

    const preserveOrder = config.source === 'srs_due';
    const batch = buildWordBatch(pool, config.questionCount, preserveOrder);
    if (batch.length === 0) {
      toast.warning('Không có từ phù hợp để luyện tập.');
      return;
    }

    try {
      localStorage.setItem('practice-last-mode', config.mode);
    } catch {
      // ignore
    }

    setActiveWords(batch);
    setSummaryData(null);
    setRunKey((k) => k + 1);
    setStage('playing');
  };

  const handleFinish = async (payload: ModeFinishPayload) => {
    stopSpeaking();
    const total = Math.max(1, payload.totalQuestions);
    const scorePercent = Math.round((payload.correctAnswers / total) * 100);

    const effectiveDirection: PracticeDirection =
      config.mode === 'ai_quiz'
        ? 'ai'
        : config.mode === 'matchpairs' || config.mode === 'srs_flashcard'
          ? 'both'
          : config.mode === 'listening'
            ? 'en-vi'
            : config.direction;

    setSummaryData({
      mode: config.mode,
      totalQuestions: payload.totalQuestions,
      correctAnswers: payload.correctAnswers,
      scorePercent,
      points: payload.points,
      maxCombo: payload.maxCombo,
      answers: payload.answers,
      saving: true
    });
    setStage('summary');

    if (!user) return;
    try {
      const res = await commitPracticeResult({
        userId: user.uid,
        mode: config.mode,
        direction: effectiveDirection,
        answers: payload.answers,
        allWords: words,
        totalQuestions: payload.totalQuestions,
        correctAnswers: payload.correctAnswers,
        points: payload.points,
        maxCombo: payload.maxCombo,
        timePerQuestion: config.mode === 'multiple_choice' ? config.mcqTimeSec : undefined,
        avgResponseSec: payload.avgResponseSec
      });

      setSummaryData((prev) =>
        prev
          ? {
              ...prev,
              rankedUp: res.rankedUp,
              currentRank: res.currentRank,
              saving: false
            }
          : prev
      );

      if (res.rankedUp && res.currentRank) {
        toast.success(`Chúc mừng! Bạn vừa thăng hạng ${res.currentRank.name}!`);
      }
    } catch (err) {
      console.error('Commit practice error:', err);
      toast.error('Không thể lưu kết quả lên máy chủ. Vui lòng kiểm tra kết nối.');
    }
  };

  const handleExit = () => {
    stopSpeaking();
    setStage('config');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64 rounded-xl" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Luyện tập"
          subtitle="6 chế độ học tương tác kèm SRS, âm thanh phản hồi và điểm combo"
          icon={<Gamepad2 className="h-7 w-7 text-primary" />}
        />
        <EmptyState
          icon={<BookOpen className="h-6 w-6 text-primary" />}
          title="Chưa có từ vựng để luyện tập"
          description="Hãy thêm vài từ vựng trước — sau đó bạn có thể trải nghiệm cả 6 chế độ luyện tập."
          action={
            <Button onClick={() => navigate('/vocabulary?action=add')}>
              <Plus className="h-4 w-4" /> Thêm từ vựng ngay
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {stage === 'config' && (
        <>
          <PageHeader
            title="Luyện tập"
            subtitle="Chọn 1 trong 6 chế độ — mọi kết quả đều tự động tối ưu lịch ôn tập SRS và tích điểm Rank"
            icon={<Gamepad2 className="h-7 w-7 text-primary" />}
          />
          <PracticeConfig
            config={config}
            onChange={setConfig}
            allWords={words}
            sessions={sessions}
            onStart={startSession}
          />
        </>
      )}

      {stage === 'playing' && (
        <div key={runKey}>
          {config.mode === 'srs_flashcard' && (
            <SrsFlashcardMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
          {config.mode === 'quiz' && (
            <TextQuizMode
              words={activeWords}
              direction={config.direction}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
          {config.mode === 'multiple_choice' && (
            <McqQuizMode
              words={activeWords}
              allWords={words}
              direction={config.direction}
              timePerQuestion={config.mcqTimeSec}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
          {config.mode === 'listening' && (
            <ListeningMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
          {config.mode === 'matchpairs' && (
            <MatchPairsMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
          {config.mode === 'ai_quiz' && (
            <AiQuizMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExit}
            />
          )}
        </div>
      )}

      {stage === 'summary' && summaryData && (
        <PracticeSummary
          data={summaryData}
          onReplay={startSession}
          onBackToConfig={() => setStage('config')}
        />
      )}
    </div>
  );
}
