import {
  Award,
  Crown,
  Flame,
  Gem,
  Shield,
  ShieldAlert,
  Swords,
  type LucideProps
} from 'lucide-react';
import type { RankInfo } from '@/types/models';

const RANK_ICON_MAP = {
  shield: Shield,
  award: Award,
  'shield-alert': ShieldAlert,
  gem: Gem,
  swords: Swords,
  flame: Flame,
  crown: Crown
} as const;

export function RankIcon({
  icon,
  ...props
}: LucideProps & { icon: RankInfo['icon'] }) {
  const Comp = RANK_ICON_MAP[icon] || Shield;
  return <Comp {...props} />;
}
