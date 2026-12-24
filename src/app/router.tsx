import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { LoginPage } from '@/features/auth/LoginPage';
import { AppShell } from '@/components/layout/AppShell';
import { PhasePlaceholder } from '@/components/shared/PhasePlaceholder';

function ProtectedShell() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Đang tải EV Master...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedShell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={
            <PhasePlaceholder
              title="Trang chủ"
              subtitle="Mục tiêu hôm nay, Activity Heatmap & tổng quan tiến độ"
              phaseLabel="Phase 4"
            />
          }
        />
        <Route
          path="/vocabulary"
          element={
            <PhasePlaceholder
              title="Từ vựng"
              subtitle="Quản lý kho từ, tra cứu IPA/nghĩa tự động và theo dõi SRS"
              phaseLabel="Phase 2"
            />
          }
        />
        <Route
          path="/sessions"
          element={
            <PhasePlaceholder
              title="Buổi học"
              subtitle="Gom nhóm từ vựng theo chủ đề và theo dõi tiến độ thuộc"
              phaseLabel="Phase 2"
            />
          }
        />
        <Route
          path="/practice"
          element={
            <PhasePlaceholder
              title="Luyện tập"
              subtitle="6 chế độ: SRS Flashcard, Quiz, Trắc nghiệm, Nghe viết, Ghép cặp & AI Quiz"
              phaseLabel="Phase 3"
            />
          }
        />
        <Route
          path="/results"
          element={
            <PhasePlaceholder
              title="Kết quả học tập"
              subtitle="Lịch sử làm bài và danh sách từ đã thuộc vững"
              phaseLabel="Phase 5"
            />
          }
        />
        <Route
          path="/leaderboard"
          element={
            <PhasePlaceholder
              title="Xếp hạng cá nhân"
              subtitle="7 cấp bậc Rank, chu kỳ tuần và phân bổ điểm"
              phaseLabel="Phase 5"
            />
          }
        />
        <Route
          path="/settings"
          element={
            <PhasePlaceholder
              title="Cài đặt"
              subtitle="Hồ sơ, giao diện, mục tiêu ngày, âm thanh, SRS & AI Key"
              phaseLabel="Phase 5"
            />
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
