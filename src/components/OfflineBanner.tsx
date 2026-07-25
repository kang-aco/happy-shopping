import { CloudOff, RefreshCw } from 'lucide-react';

interface Props {
  online: boolean;
  pending: number;
}

/** 상단 고정 배너 — 오프라인 상태와 동기화 대기 건수를 알려줍니다 (PRD 9장) */
export default function OfflineBanner({ online, pending }: Props) {
  if (online && pending === 0) return null;

  const offline = !online;
  return (
    <div
      role="status"
      className={`fixed top-0 inset-x-0 z-50 pt-safe animate-fade-in ${
        offline ? 'bg-ink text-white' : 'bg-primary-soft text-primary-strong'
      }`}
    >
      <div className="mx-auto max-w-md px-4 py-2 flex items-center gap-2 text-sm font-medium">
        {offline ? (
          <>
            <CloudOff size={16} aria-hidden />
            <span>오프라인 모드 — 변경사항은 연결되면 저장돼요</span>
          </>
        ) : (
          <>
            <RefreshCw size={16} className="animate-spin" aria-hidden />
            <span>{pending}건 동기화 중…</span>
          </>
        )}
      </div>
    </div>
  );
}
