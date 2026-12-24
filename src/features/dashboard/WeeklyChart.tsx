import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { getDayKey } from '@/lib/utils/date';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

interface WeeklyChartProps {
  dailyActivity: Record<string, number>;
  dailyGoal: number;
}

export function WeeklyChart({ dailyActivity, dailyGoal }: WeeklyChartProps) {
  const navigate = useNavigate();

  const data = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      const key = getDayKey(d);
      return {
        key,
        label: WEEKDAY_LABELS[d.getDay()],
        fullDate: d.toLocaleDateString('vi-VN'),
        count: Number(dailyActivity[key] || 0),
        isToday: i === 6
      };
    });
  }, [dailyActivity]);

  const total7Days = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" /> 7 ngày gần nhất
        </CardTitle>
        <CardDescription>
          Tổng cộng <strong className="text-foreground tabular-nums">{total7Days}</strong> từ · Mục
          tiêu <strong className="text-foreground tabular-nums">{dailyGoal}</strong> từ/ngày
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {total7Days === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-sm text-muted-foreground mb-3">
              Chưa có hoạt động nào trong 7 ngày qua.
            </p>
            <Button size="sm" onClick={() => navigate('/practice')}>
              Luyện tập ngay
            </Button>
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12, fontWeight: 600 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--secondary)', opacity: 0.5 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as (typeof data)[number];
                    return (
                      <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-md">
                        <div className="font-bold text-foreground">{item.count} từ đã luyện</div>
                        <div className="text-muted-foreground">{item.fullDate}</div>
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={dailyGoal}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <Bar dataKey="count" radius={[8, 8, 2, 2]} maxBarSize={36}>
                  {data.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.count >= dailyGoal
                          ? '#10b981'
                          : entry.isToday
                            ? 'var(--primary)'
                            : '#94a3b8'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
