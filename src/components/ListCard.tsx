import { Link } from 'react-router-dom';
import { MoreVertical } from 'lucide-react';
import ProgressBar from './ProgressBar';
import { relativeTime, won } from '../lib/format';
import type { ShoppingList } from '../../shared/types';

interface Props {
  list: ShoppingList;
  onMenu: (list: ShoppingList) => void;
}

export default function ListCard({ list, onMenu }: Props) {
  const done = list.item_count > 0 && list.checked_count === list.item_count;

  return (
    <div className={`card relative transition ${list.is_archived ? 'opacity-60' : ''}`}>
      <Link
        to={`/list/${list.id}`}
        className="block p-4 pr-14 rounded-2xl active:bg-canvas transition"
      >
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden>
            {list.emoji}
          </span>
          <span className="font-bold truncate">{list.name}</span>
          {done && (
            <span className="ml-auto shrink-0 text-xs font-semibold text-success bg-success-soft px-2 py-0.5 rounded-full">
              완료
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2 text-sm text-muted">
          <span>
            {list.item_count === 0 ? '물품 없음' : `${list.checked_count}/${list.item_count} 완료`}
          </span>
          {list.estimated_total > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{won(list.estimated_total)} 예상</span>
            </>
          )}
          <span className="ml-auto text-xs">{relativeTime(list.updated_at)}</span>
        </div>

        {list.item_count > 0 && (
          <div className="mt-3">
            <ProgressBar checked={list.checked_count} total={list.item_count} />
          </div>
        )}
      </Link>

      <button
        type="button"
        aria-label={`${list.name} 더보기`}
        onClick={() => onMenu(list)}
        className="tap-target absolute top-1.5 right-1.5 text-muted rounded-2xl active:bg-canvas"
      >
        <MoreVertical size={20} />
      </button>
    </div>
  );
}
