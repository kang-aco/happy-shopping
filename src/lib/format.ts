/** 원화 표기: 45000 → ₩45,000 */
export function won(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return `₩${value.toLocaleString('ko-KR')}`;
}

/** 숫자 입력 필드용: "3,000" → 3000 */
export function parseWon(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  return Number(digits);
}

/** 상대 시간: 방금 / 3시간 전 / 어제 / 7월 21일 */
export function relativeTime(iso: string): string {
  // D1 의 datetime('now') 는 UTC 기준 'YYYY-MM-DD HH:MM:SS' 형태입니다.
  const utc = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const date = new Date(utc);
  if (Number.isNaN(date.getTime())) return '';

  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return '방금';
  if (diffMin < 60) return `${diffMin}분 전`;
  if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)}시간 전`;
  if (diffMin < 60 * 48) return '어제';
  return date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
}

export function progressPercent(checked: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((checked / total) * 100);
}
