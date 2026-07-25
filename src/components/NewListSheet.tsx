import { useEffect, useState } from 'react';
import BottomSheet from './BottomSheet';
import { parseWon, won } from '../lib/format';
import type { ShoppingList } from '../../shared/types';

const EMOJIS = ['🛒', '🥕', '🎉', '🍳', '🧺', '🎂', '🏕️', '🐶'];

/** 자주 쓰는 목록 이름 프리셋 — 첫 사용자의 입력 부담을 줄입니다 */
const PRESETS = ['이번 주 장보기', '주말 파티 준비', '생필품 채우기', '캠핑 준비물'];

interface Props {
  open: boolean;
  /** 값이 있으면 수정 모드 */
  editing?: ShoppingList | null;
  onClose: () => void;
  onSubmit: (input: { name: string; emoji: string; total_budget: number | null }) => Promise<void>;
}

export default function NewListSheet({ open, editing, onClose, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🛒');
  const [budget, setBudget] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setEmoji(editing?.emoji ?? '🛒');
    setBudget(editing?.total_budget ? String(editing.total_budget) : '');
    setSaving(false);
  }, [open, editing]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    await onSubmit({ name: trimmed, emoji, total_budget: parseWon(budget) });
    setSaving(false);
  };

  return (
    <BottomSheet open={open} title={editing ? '목록 수정' : '새 목록'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-5"
      >
        <div>
          <label htmlFor="list-name" className="block text-sm font-medium mb-2">
            목록 이름
          </label>
          <input
            id="list-name"
            data-autofocus
            className="field"
            placeholder="예) 이번 주 장보기"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
          />
          {!editing && (
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setName(preset)}
                  className="text-sm text-muted border border-line rounded-full px-3 py-1.5 active:bg-canvas"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
        </div>

        <fieldset>
          <legend className="block text-sm font-medium mb-2">아이콘</legend>
          <div className="flex flex-wrap gap-2">
            {EMOJIS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={emoji === option}
                onClick={() => setEmoji(option)}
                className={`size-12 rounded-2xl border text-xl transition ${
                  emoji === option
                    ? 'border-primary bg-primary-soft'
                    : 'border-line bg-surface active:bg-canvas'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="list-budget" className="block text-sm font-medium mb-2">
            예산 <span className="text-muted font-normal">(선택)</span>
          </label>
          <input
            id="list-budget"
            className="field"
            inputMode="numeric"
            placeholder="예) 50,000"
            value={budget ? Number(budget).toLocaleString('ko-KR') : ''}
            onChange={(e) => setBudget(String(parseWon(e.target.value) ?? ''))}
          />
          {budget && <p className="mt-1 text-xs text-muted">{won(Number(budget))} 까지 쓸 예정</p>}
        </div>

        <button type="submit" className="btn-primary w-full" disabled={!name.trim() || saving}>
          {saving ? '저장 중…' : editing ? '수정하기' : '목록 만들기'}
        </button>
      </form>
    </BottomSheet>
  );
}
