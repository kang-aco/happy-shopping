import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useToastStore } from '../store/useToastStore';

const TONE = {
  info: { icon: Info, className: 'bg-ink text-white' },
  success: { icon: CheckCircle2, className: 'bg-success text-white' },
  error: { icon: XCircle, className: 'bg-danger text-white' },
} as const;

/** 화면 하단 토스트 (2초, 액션이 있으면 4초) */
export default function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-24 inset-x-0 z-60 flex flex-col items-center gap-2 px-4 pointer-events-none">
      {toasts.map((t) => {
        const { icon: Icon, className } = TONE[t.tone];
        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg animate-toast-in ${className}`}
          >
            <Icon size={16} aria-hidden />
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="ml-1 underline underline-offset-2 font-semibold"
                onClick={() => {
                  t.action?.run();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
