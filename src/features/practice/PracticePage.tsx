import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/navigation';
import { BookOpen, Gamepad2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthProvider';
import { useVocabulary } from '@/features/vocabulary/useVocabulary';
import { useSessions } from '@/features/sessions/useSessions';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { getSrsQueue } from '@/features/srs/sm2';
import { ALL_CEFR_LEVELS } from '@/features/cefr/cefrUtils';
import type { CefrLevel, PracticeDirection, PracticeMode, VocabularyWord } from '@/types/models';
import {
  buildWordBatch,
  PRACTICE_MODES,
  selectPracticeWords,
  type PracticeConfigOptions,
  type PracticeSource
} from './practiceUtils';
import { commitPracticeResult } from './practiceService';
import { PracticeConfig, PracticeModeSelector } from './PracticeConfig';
import { PracticeSummary, type PracticeSummaryData } from './PracticeSummary';
import { SrsFlashcardMode, type ModeFinishPayload } from './modes/SrsFlashcardMode';
import { TextQuizMode } from './modes/TextQuizMode';
import { McqQuizMode } from './modes/McqQuizMode';
import { ListeningMode } from './modes/ListeningMode';
import { MatchPairsMode } from './modes/MatchPairsMode';
import { AiQuizMode } from './modes/AiQuizMode';
import { stopSpeaking } from '@/lib/audio/speech';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

type Stage = 'select_mode' | 'configure' | 'playing' | 'summary';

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

  const initialModeParam = searchParams.get('mode') as PracticeMode | null;
  const hasValidModeParam = Boolean(
    initialModeParam && PRACTICE_MODES.some((m) => m.value === initialModeParam)
  );

  // Start on mode selector unless URL explicitly passed ?mode=...
  const [stage, setStage] = useState<Stage>(hasValidModeParam ? 'configure' : 'select_mode');
  const [runKey, setRunKey] = useState(0);
  const [activeWords, setActiveWords] = useState<VocabularyWord[]>([]);
  const [summaryData, setSummaryData] = useState<PracticeSummaryData | null>(null);

  const [config, setConfig] = useState<PracticeConfigOptions>({
    mode: hasValidModeParam && initialModeParam ? initialModeParam : readLastMode(),
    source: 'all',
    sessionId: 'all',
    cefrLevels: ['B1'],
    cefrOrder: 'random',
    direction: 'en-vi',
    questionCount: 10,
    mcqTimeSec: 12
  });

  // Apply URL query parameters (?mode=...&source=...&session=...&cefr=...)
  useEffect(() => {
    const modeParam = searchParams.get('mode') as PracticeMode | null;
    const sourceParam = searchParams.get('source') as PracticeSource | null;
    const sessionParam = searchParams.get('session');
    const cefrParam = searchParams.get('cefr');

    setConfig((prev) => {
      const next = { ...prev };
      if (modeParam && PRACTICE_MODES.some((m) => m.value === modeParam)) {
        next.mode = modeParam;
      }
      if (sourceParam && ['all', 'session', 'weak', 'srs_due', 'cefr'].includes(sourceParam)) {
        next.source = sourceParam;
      }
      if (sessionParam) {
        next.source = 'session';
        next.sessionId = sessionParam;
      }
      if (cefrParam) {
        const parsed = cefrParam
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter((s): s is CefrLevel => (ALL_CEFR_LEVELS as readonly string[]).includes(s));
        if (parsed.length > 0) {
          next.source = 'cefr';
          next.cefrLevels = parsed;
        }
      }
      return next;
    });
  }, [searchParams]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const activeSourceLabel = useMemo(() => {
    if (config.source === 'weak') return 'Từ hay làm sai';
    if (config.source === 'srs_due') return 'Từ đến hạn SRS';
    if (config.source === 'cefr') {
      const lvls = config.cefrLevels.map((l) => (l === 'UNKNOWN' ? 'Chưa phân loại' : l)).join(', ');
      const orderNote =
        config.cefrOrder === 'asc'
          ? ' · A1 → C2'
          : config.cefrOrder === 'desc'
            ? ' · C2 → A1'
            : '';
      return `Trình độ CEFR (${lvls || 'Tất cả'}${orderNote})`;
    }
    if (config.source === 'session' && config.sessionId !== 'all') {
      const found = sessions.find((s) => s.id === config.sessionId);
      return found ? `Buổi "${found.name}"` : undefined;
    }
    return undefined;
  }, [config.source, config.sessionId, config.cefrLevels, config.cefrOrder, sessions]);

  const handleSelectMode = (mode: PracticeMode) => {
    const srsDueCount = getSrsQueue(words, { includeNew: false }).length;
    setConfig((prev) => {
      const next: PracticeConfigOptions = { ...prev, mode };
      if (mode === 'srs_flashcard' && prev.source === 'all' && srsDueCount > 0) {
        next.source = 'srs_due';
      }
      if (mode === 'ai_quiz' && prev.questionCount > 10) {
        next.questionCount = 5;
      }
      return next;
    });
    setStage('configure');
  };

  const startSession = () => {
    const pool = selectPracticeWords(words, {
      source: config.source,
      sessionId: config.sessionId,
      cefrLevels: config.cefrLevels,
      cefrOrder: config.cefrOrder,
      sessions,
      maxNewSrs: srsDailyNewLimit
    });

    const preserveOrder =
      config.source === 'srs_due' ||
      (config.source === 'cefr' && config.cefrOrder !== 'random');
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

  const handleExitPlaying = () => {
    stopSpeaking();
    setStage('configure');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64 rounded-xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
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
          icon={<Gamepad2 />}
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
      {stage === 'select_mode' && (
        <>
          <PageHeader
            title="Luyện tập"
            subtitle="Chọn 1 trong 6 chế độ bên dưới để thiết lập và bắt đầu phiên học"
            icon={<Gamepad2 />}
          />
          <PracticeModeSelector
            allWords={words}
            config={config}
            activeSourceLabel={activeSourceLabel}
            onChangeConfig={setConfig}
            onSelectMode={handleSelectMode}
          />
        </>
      )}

      {stage === 'configure' && (
        <PracticeConfig
          config={config}
          onChange={setConfig}
          allWords={words}
          sessions={sessions}
          onStart={startSession}
          onBack={() => setStage('select_mode')}
        />
      )}

      {stage === 'playing' && (
        <div key={runKey}>
          {config.mode === 'srs_flashcard' && (
            <SrsFlashcardMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
          {config.mode === 'quiz' && (
            <TextQuizMode
              words={activeWords}
              direction={config.direction}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
          {config.mode === 'multiple_choice' && (
            <McqQuizMode
              words={activeWords}
              allWords={words}
              direction={config.direction}
              timePerQuestion={config.mcqTimeSec}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
          {config.mode === 'listening' && (
            <ListeningMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
          {config.mode === 'matchpairs' && (
            <MatchPairsMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
          {config.mode === 'ai_quiz' && (
            <AiQuizMode
              words={activeWords}
              onFinish={handleFinish}
              onExit={handleExitPlaying}
            />
          )}
        </div>
      )}

      {stage === 'summary' && summaryData && (
        <PracticeSummary
          data={summaryData}
          onReplay={startSession}
          onBackToConfig={() => setStage('select_mode')}
        />
      )}
    </div>
  );
}
