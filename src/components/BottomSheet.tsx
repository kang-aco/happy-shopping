import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** 모바일 표준 바텀 시트 — 배경 탭/ESC 로 닫히고, 열릴 때 첫 입력에 포커스 */
export default function BottomSheet({ open, title, onClose, children }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const first = panelRef.current?.querySelector<HTMLElement>('[data-autofocus]');
    first?.focus();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="닫기"
        className="absolute inset-0 bg-ink/30 animate-fade-in"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-md bg-surface rounded-t-3xl border-t border-line
                   max-h-[88vh] overflow-y-auto animate-sheet-in"
      >
        <div className="sticky top-0 bg-surface/95 backdrop-blur-sm border-b border-line
                        flex items-center justify-between px-5 py-4 rounded-t-3xl">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="tap-target -mr-3 text-muted">
            <X size={22} />
          </button>
        </div>
        <div className="px-5 py-5 pb-safe">{children}</div>
      </div>
    </div>
  );
}
