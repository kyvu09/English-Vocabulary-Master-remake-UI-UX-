import { useNavigate } from '@/lib/navigation';
import { motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  XCircle,
  Zap
} from 'lucide-react';
import type { AttemptAnswer, PracticeMode, RankInfo } from '@/types/models';
import { getModeMeta } from './practiceUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RankIcon } from '@/components/shared/RankIcon';
import { NumberTicker } from '@/components/shared/NumberTicker';

export interface PracticeSummaryData {
  mode: PracticeMode;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  points: number;
  maxCombo: number;
  answers: AttemptAnswer[];
  rankedUp?: boolean;
  currentRank?: RankInfo;
  saving?: boolean;
}

interface PracticeSummaryProps {
  data: PracticeSummaryData;
  onReplay: () => void;
  onBackToConfig: () => void;
}

export function PracticeSummary({ data, onReplay, onBackToConfig }: PracticeSummaryProps) {
  const navigate = useNavigate();
  const modeMeta = getModeMeta(data.mode);
  const wrongAnswers = data.answers.filter((a) => !a.correct);

  const headline =
    data.scorePercent >= 90
      ? 'Xuất sắc tuyệt đối!'
      : data.scorePercent >= 75
        ? 'Làm rất tốt!'
        : data.scorePercent >= 50
          ? 'Tiến bộ đều đặn!'
          : 'Cần ôn thêm chút nữa!';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.28 }}
      className="mx-auto max-w-2xl space-y-6"
    >
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-primary/12 via-background to-violet-500/10 p-6 sm:p-8 text-center border-b border-border">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-sm">
            {data.scorePercent >= 80 ? (
              <Trophy className="h-9 w-9" />
            ) : (
              <Award className="h-9 w-9" />
            )}
          </div>
          <Badge variant="secondary" className="mb-2">
            {modeMeta.label}
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{headline}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Bạn trả lời đúng{' '}
            <strong className="text-foreground">
              {data.correctAnswers}/{data.totalQuestions}
            </strong>{' '}
            câu · Lịch ôn SRS & chuỗi học đã được cập nhật.
          </p>

          {data.rankedUp && data.currentRank && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold shadow-sm"
              style={{
                borderColor: `${data.currentRank.color}60`,
                backgroundColor: `${data.currentRank.color}18`,
                color: data.currentRank.color
              }}
            >
              <RankIcon icon={data.currentRank.icon} className="h-4 w-4" />
              Chúc mừng thăng hạng {data.currentRank.name}!
            </motion.div>
          )}
        </div>

        <CardContent className="p-4 sm:p-6 space-y-5 sm:space-y-6">
          <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
            <div className="rounded-2xl border border-border bg-secondary/40 p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs font-semibold text-muted-foreground">Chính xác</div>
              <div className="mt-1 text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={data.scorePercent} suffix="%" />
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-3 sm:p-4">
              <div className="flex items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold text-muted-foreground">
                <Flame className="h-3.5 w-3.5 text-primary shrink-0" /> Điểm
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-extrabold tabular-nums text-primary">
                +<NumberTicker value={data.points} suffix="đ" />
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-3 sm:p-4">
              <div className="flex items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold text-muted-foreground">
                <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" /> Combo
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-extrabold tabular-nums text-amber-500">
                x<NumberTicker value={data.maxCombo} />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap justify-center gap-2.5">
            <Button size="lg" onClick={onReplay} className="w-full sm:w-auto">
              <RotateCcw className="h-4 w-4" /> Luyện thêm lượt nữa
            </Button>
            <Button size="lg" variant="outline" onClick={onBackToConfig} className="w-full sm:w-auto">
              <SlidersHorizontal className="h-4 w-4" /> Đổi chế độ
            </Button>
            <Button size="lg" variant="ghost" onClick={() => navigate('/dashboard')} className="w-full sm:w-auto">
              Về Trang chủ
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Review wrong answers if any */}
      {wrongAnswers.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <XCircle className="h-5 w-5" /> {wrongAnswers.length} từ cần ghi nhớ lại
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {wrongAnswers.map((a, idx) => (
              <div key={`${a.wordId}-${idx}`} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <span className="font-bold text-foreground">{a.english || 'Từ vựng'}</span>
                  {a.meaning && (
                    <span className="ml-2 text-sm text-muted-foreground">— {a.meaning}</span>
                  )}
                </div>
                {a.userAnswer && (
                  <span className="text-xs text-destructive">Bạn đã chọn/gõ: "{a.userAnswer}"</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {wrongAnswers.length === 0 && data.answers.length > 0 && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5" /> Không sai câu nào! Tất cả từ vựng đều được giãn lịch SRS.
        </div>
      )}
    </motion.div>
  );
}
