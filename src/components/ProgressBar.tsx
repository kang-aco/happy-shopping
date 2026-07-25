import { progressPercent } from '../lib/format';

interface Props {
  checked: number;
  total: number;
  /** 목록 상세 상단에서는 두껍게, 카드 안에서는 얇게 */
  size?: 'sm' | 'md';
}

export default function ProgressBar({ checked, total, size = 'sm' }: Props) {
  const percent = progressPercent(checked, total);
  const done = total > 0 && checked === total;

  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${total}개 중 ${checked}개 완료`}
      className={`w-full rounded-full bg-line overflow-hidden ${size === 'md' ? 'h-2' : 'h-1.5'}`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${
          done ? 'bg-success' : 'bg-primary'
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
