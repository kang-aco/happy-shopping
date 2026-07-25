import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Minus, Plus, X } from 'lucide-react';
import BottomSheet from './BottomSheet';
import { api } from '../lib/api';
import { compressImage } from '../lib/image';
import { parseWon, won } from '../lib/format';
import { useMetaStore } from '../store/useMetaStore';
import { toast } from '../store/useToastStore';
import { DEFAULT_CATEGORY, UNITS, type CreateItemInput, type Item } from '../../shared/types';

interface Props {
  open: boolean;
  listId: number;
  /** 값이 있으면 수정 모드 */
  editing?: Item | null;
  onClose: () => void;
  onSubmit: (input: CreateItemInput) => Promise<void> | void;
  /** 빠른 추가 칩 — 폼을 거치지 않고 바로 담습니다 (4-4) */
  onQuickAdd: (input: CreateItemInput) => Promise<void> | void;
}

export default function AddItemSheet({
  open,
  listId,
  editing,
  onClose,
  onSubmit,
  onQuickAdd,
}: Props) {
  const categories = useMetaStore((s) => s.categories);
  const frequent = useMetaStore((s) => s.frequent);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('개');
  const [price, setPrice] = useState('');
  const [memo, setMemo] = useState('');
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setCategory(editing?.category ?? DEFAULT_CATEGORY);
    setQuantity(editing?.quantity ?? 1);
    setUnit(editing?.unit ?? '개');
    setPrice(editing?.price ? String(editing.price) : '');
    setMemo(editing?.memo ?? '');
    setImageKey(null);
    setImagePreview(editing?.image_url ?? null);
    setUploading(false);
    setSaving(false);
  }, [open, editing]);

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const { key, url } = await api.upload(compressed, listId);
      setImageKey(key);
      setImagePreview(url);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || saving || uploading) return;
    setSaving(true);
    await onSubmit({
      name: trimmed,
      category,
      quantity,
      unit,
      price: parseWon(price),
      memo: memo.trim() || null,
      ...(imageKey ? { image_key: imageKey } : {}),
    });
    setSaving(false);
  };

  return (
    <BottomSheet open={open} title={editing ? '물품 수정' : '물품 추가'} onClose={onClose}>
      {/* 빠른 추가: 최근/자주 구매한 물품 (F-03) */}
      {!editing && frequent.length > 0 && (
        <div className="mb-5">
          <p className="text-sm font-medium mb-2">
            자주 구매 <span className="text-muted font-normal">— 탭하면 바로 담겨요</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {frequent.slice(0, 12).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => void onQuickAdd({ name: f.name, category: f.category, unit: f.unit })}
                className="h-10 px-3 rounded-full border border-primary/30 bg-primary-soft
                           text-sm font-medium text-primary-strong active:scale-[.97] transition"
              >
                + {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-5"
      >
        <div>
          <label htmlFor="item-name" className="block text-sm font-medium mb-2">
            물품명 <span className="text-danger">*</span>
          </label>
          <input
            id="item-name"
            data-autofocus
            className="field"
            placeholder="예) 우유"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <fieldset>
          <legend className="block text-sm font-medium mb-2">카테고리</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.name}
                onClick={() => setCategory(c.name)}
                className={`h-10 px-3 rounded-full border text-sm font-medium transition ${
                  category === c.name
                    ? 'border-primary bg-primary-soft text-primary-strong'
                    : 'border-line bg-surface text-ink active:bg-canvas'
                }`}
              >
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex gap-3">
          <div className="flex-1">
            <span className="block text-sm font-medium mb-2">수량</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="수량 줄이기"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="tap-target border border-line rounded-2xl active:bg-canvas"
              >
                <Minus size={18} />
              </button>
              <input
                aria-label="수량"
                className="field text-center flex-1 px-1"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(9999, Number(e.target.value.replace(/\D/g, '')) || 1)))}
              />
              <button
                type="button"
                aria-label="수량 늘리기"
                onClick={() => setQuantity((q) => Math.min(9999, q + 1))}
                className="tap-target border border-line rounded-2xl active:bg-canvas"
              >
                <Plus size={18} />
              </button>
            </div>
          </div>

          <div className="w-28">
            <label htmlFor="item-unit" className="block text-sm font-medium mb-2">
              단위
            </label>
            <select
              id="item-unit"
              className="field"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="item-price" className="block text-sm font-medium mb-2">
            예상 가격 <span className="text-muted font-normal">(선택, 개당)</span>
          </label>
          <input
            id="item-price"
            className="field"
            inputMode="numeric"
            placeholder="예) 3,000"
            value={price ? Number(price).toLocaleString('ko-KR') : ''}
            onChange={(e) => setPrice(String(parseWon(e.target.value) ?? ''))}
          />
          {price && quantity > 1 && (
            <p className="mt-1 text-xs text-muted">
              합계 {won(Number(price) * quantity)} ({quantity}
              {unit})
            </p>
          )}
        </div>

        <div>
          <label htmlFor="item-memo" className="block text-sm font-medium mb-2">
            메모 <span className="text-muted font-normal">(선택)</span>
          </label>
          <input
            id="item-memo"
            className="field"
            placeholder="예) 2L 짜리로"
            value={memo}
            maxLength={200}
            onChange={(e) => setMemo(e.target.value)}
          />
        </div>

        {/* 사진 첨부 → R2 업로드 (5-1 ~ 5-3) */}
        <div>
          <span className="block text-sm font-medium mb-2">
            사진 <span className="text-muted font-normal">(선택)</span>
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void pickImage(e.target.files?.[0])}
          />
          {imagePreview ? (
            <div className="relative inline-block">
              <img
                src={imagePreview}
                alt="첨부한 물품 사진"
                className="size-24 rounded-2xl object-cover border border-line"
              />
              <button
                type="button"
                aria-label="사진 제거"
                onClick={() => {
                  setImageKey(null);
                  setImagePreview(null);
                }}
                className="absolute -top-2 -right-2 size-8 rounded-full bg-ink text-white flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="btn-ghost flex items-center gap-2"
            >
              {uploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
              {uploading ? '올리는 중…' : '사진 첨부'}
            </button>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={!name.trim() || saving || uploading}
        >
          {saving ? '저장 중…' : editing ? '수정하기' : '담기'}
        </button>
      </form>
    </BottomSheet>
  );
}
