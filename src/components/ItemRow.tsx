import { useRef, useState } from 'react';
import { Check, CloudUpload, Trash2 } from 'lucide-react';
import { won } from '../lib/format';
import { isPending } from '../store/useDetailStore';
import type { Item } from '../../shared/types';

interface Props {
  item: Item;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
  onEdit: (item: Item) => void;
}

const REVEAL = 88; // 삭제 버튼 너비
const THRESHOLD = 44;

/**
 * 물품 한 줄.
 * - 왼쪽 체크박스: 구매 완료 토글 (48×48 터치 영역)
 * - 본문 탭: 수정 시트
 * - 좌측으로 스와이프: 삭제 버튼 노출 (3-5)
 */
export default function ItemRow({ item, onToggle, onDelete, onEdit }: Props) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const moved = useRef(false);

  const pending = isPending(item);
  const lineTotal = item.price !== null ? item.price * (item.quantity || 1) : null;

  const onPointerDown = (e: React.PointerEvent) => {
    if (pending) return;
    start.current = { x: e.clientX, y: e.clientY, base: offset };
    moved.current = false;
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    // 세로 스크롤 의도면 스와이프를 포기합니다.
    if (!moved.current && Math.abs(dy) > Math.abs(dx)) {
      start.current = null;
      setDragging(false);
      return;
    }
    if (Math.abs(dx) > 4) moved.current = true;
    setOffset(Math.min(0, Math.max(-REVEAL, start.current.base + dx)));
  };

  const onPointerUp = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    setOffset((current) => (current < -THRESHOLD ? -REVEAL : 0));
  };

  return (
    <li className="relative overflow-hidden bg-surface">
      {/* 스와이프 중에만 렌더링 — 평소에는 카드 모서리로 빨간색이 비치지 않도록 */}
      {offset < 0 && (
        <button
          type="button"
          aria-label={`${item.name} 삭제`}
          onClick={() => {
            setOffset(0);
            onDelete(item.id);
          }}
          className="absolute inset-y-0 right-0 bg-danger text-white flex items-center justify-center gap-1 text-sm font-medium"
          style={{ width: REVEAL }}
        >
          <Trash2 size={18} aria-hidden />
          삭제
        </button>
      )}

      <div
        className={`relative flex items-center gap-3 bg-surface pr-4 ${
          dragging ? '' : 'transition-transform duration-200'
        }`}
        style={{ transform: `translateX(${offset}px)`, touchAction: 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={item.is_checked}
          aria-label={`${item.name} 구매 완료`}
          disabled={pending}
          onClick={() => onToggle(item.id)}
          className="tap-target shrink-0 pl-4"
        >
          <span
            className={`size-6 rounded-lg border-2 flex items-center justify-center transition ${
              item.is_checked
                ? 'bg-success border-success text-white animate-pop'
                : 'border-line bg-surface'
            }`}
          >
            {item.is_checked && <Check size={16} strokeWidth={3} aria-hidden />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (moved.current) return; // 스와이프 중에는 시트를 열지 않음
            if (offset !== 0) {
              setOffset(0);
              return;
            }
            onEdit(item);
          }}
          className="flex-1 min-w-0 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            {item.image_url && (
              <img
                src={item.image_url}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-9 rounded-lg object-cover border border-line shrink-0"
              />
            )}
            <span
              className={`truncate font-medium ${
                item.is_checked ? 'line-through text-muted' : 'text-ink'
              }`}
            >
              {item.name}
            </span>
            {(item.quantity > 1 || item.unit !== '개') && (
              <span className="shrink-0 text-sm text-muted">
                {item.quantity}
                {item.unit}
              </span>
            )}
            {pending && (
              <span className="shrink-0 text-muted" title="동기화 대기 중">
                <CloudUpload size={14} aria-label="동기화 대기 중" />
              </span>
            )}
          </div>
          {item.memo && <p className="mt-0.5 text-xs text-muted truncate">{item.memo}</p>}
        </button>

        {lineTotal !== null && (
          <span className={`shrink-0 text-sm tabular-nums ${item.is_checked ? 'text-muted' : 'text-ink'}`}>
            {won(lineTotal)}
          </span>
        )}
      </div>
    </li>
  );
}
