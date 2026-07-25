import type { ReactNode } from 'react';

interface Props {
  emoji: string;
  title: string;
  description: string;
  action?: ReactNode;
}

/** 빈 화면 안내 (2-5 / 3-6) */
export default function EmptyState({ emoji, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-14">
      <div className="text-5xl" aria-hidden>
        {emoji}
      </div>
      <p className="mt-4 text-base font-bold">{title}</p>
      <p className="mt-1 text-sm text-muted whitespace-pre-line">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
