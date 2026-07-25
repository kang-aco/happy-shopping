import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Copy, Pencil, Trash2 } from 'lucide-react';
import BottomSheet from './BottomSheet';
import type { ShoppingList } from '../../shared/types';

interface Props {
  list: ShoppingList | null;
  onClose: () => void;
  onEdit: (list: ShoppingList) => void;
  onDuplicate: (list: ShoppingList) => void;
  onArchive: (list: ShoppingList) => void;
  onDelete: (list: ShoppingList) => void;
}

/** 목록 카드의 ⋮ 메뉴 (2-4 / 4-8) */
export default function ListMenuSheet({
  list,
  onClose,
  onEdit,
  onDuplicate,
  onArchive,
  onDelete,
}: Props) {
  // 삭제는 되돌릴 수 없으므로 시트 안에서 한 번 더 확인받습니다.
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [list?.id]);

  if (!list) return null;

  const actions = [
    { icon: Pencil, label: '이름·예산 수정', run: () => onEdit(list) },
    { icon: Copy, label: '이 목록 복제', run: () => onDuplicate(list) },
    list.is_archived
      ? { icon: ArchiveRestore, label: '보관 해제', run: () => onArchive(list) }
      : { icon: Archive, label: '보관하기', run: () => onArchive(list) },
  ];

  return (
    <BottomSheet open title={`${list.emoji} ${list.name}`} onClose={onClose}>
      <div className="space-y-2">
        {actions.map(({ icon: Icon, label, run }) => (
          <button
            key={label}
            type="button"
            onClick={run}
            className="w-full h-14 px-4 rounded-2xl border border-line bg-surface
                       flex items-center gap-3 font-medium active:bg-canvas transition"
          >
            <Icon size={18} className="text-muted" aria-hidden />
            {label}
          </button>
        ))}

        {confirming ? (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4">
            <p className="text-sm font-medium text-ink">
              물품 {list.item_count}개와 함께 삭제됩니다. 계속할까요?
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setConfirming(false)}>
                취소
              </button>
              <button
                type="button"
                className="flex-1 h-12 rounded-2xl bg-danger text-white font-medium active:scale-[.98] transition"
                onClick={() => onDelete(list)}
              >
                삭제
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="w-full h-14 px-4 rounded-2xl border border-danger/30 bg-danger-soft text-danger
                       flex items-center gap-3 font-medium active:bg-danger/10 transition"
          >
            <Trash2 size={18} aria-hidden />
            목록 삭제
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
