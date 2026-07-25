import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, Loader2, Mic, PackagePlus, Plus, Square, Trash2 } from 'lucide-react';
import AddItemSheet from '../components/AddItemSheet';
import ItemRow from '../components/ItemRow';
import ProgressBar from '../components/ProgressBar';
import EmptyState from '../components/EmptyState';
import { RowSkeleton } from '../components/Skeleton';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { isSpeechSupported } from '../lib/voice';
import { useDetailStore } from '../store/useDetailStore';
import { useMetaStore } from '../store/useMetaStore';
import { toast } from '../store/useToastStore';
import { won } from '../lib/format';
import type { CreateItemInput, Item } from '../../shared/types';

export default function ListDetailPage() {
  const { id } = useParams();
  const listId = Number(id);

  const { list, loading, error, fetchDetail, clear, addItem, updateItem, toggleItem, removeItem, clearChecked } =
    useDetailStore();
  const orderOf = useMetaStore((s) => s.orderOf);
  const emojiOf = useMetaStore((s) => s.emojiOf);
  const refreshFrequent = useMetaStore((s) => s.refreshFrequent);
  const frequent = useMetaStore((s) => s.frequent);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [quickName, setQuickName] = useState('');
  const [showDone, setShowDone] = useState(true);
  // 음성 지원 여부는 렌더마다 바뀌지 않으므로 한 번만 확인합니다.
  const [voiceSupported] = useState(isSpeechSupported);

  useEffect(() => {
    if (Number.isInteger(listId) && listId > 0) void fetchDetail(listId);
    return clear;
  }, [listId, fetchDetail, clear]);

  const { pull, refreshing } = usePullToRefresh(async () => {
    await fetchDetail(listId);
  });

  const items = list?.items ?? [];

  /** 미완료 물품을 카테고리별로 묶어 정렬 (4-2) */
  const groups = useMemo(() => {
    const pending = items.filter((i) => !i.is_checked);
    const map = new Map<string, Item[]>();
    for (const item of pending) {
      const bucket = map.get(item.category);
      if (bucket) bucket.push(item);
      else map.set(item.category, [item]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => orderOf(a) - orderOf(b) || a.localeCompare(b))
      .map(([category, list]) => ({
        category,
        items: list.sort((a, b) => a.created_at.localeCompare(b.created_at)),
      }));
  }, [items, orderOf]);

  const checked = useMemo(() => items.filter((i) => i.is_checked), [items]);

  const remainingTotal = useMemo(
    () => items.filter((i) => !i.is_checked).reduce((sum, i) => sum + (i.price ?? 0) * (i.quantity || 1), 0),
    [items],
  );

  const submitItem = async (input: CreateItemInput) => {
    if (editing) {
      await updateItem(editing.id, input);
      setSheetOpen(false);
      setEditing(null);
      return;
    }
    await addItem(input);
    void refreshFrequent();
    setSheetOpen(false);
  };

  const quickAdd = async (input: CreateItemInput) => {
    await addItem(input);
    void refreshFrequent();
    toast.success(`'${input.name}' 추가됨`);
  };

  const submitQuickName = async () => {
    const name = quickName.trim();
    if (!name) return;
    setQuickName('');
    await quickAdd({ name });
  };

  /**
   * 음성으로 인식한 물품을 담습니다.
   * 전에 담아본 물품이면 그때 쓰던 카테고리·단위를 그대로 이어받습니다.
   */
  const voice = useVoiceInput({
    onItems: async (parsed) => {
      for (const spoken of parsed) {
        const known = frequent.find((f) => f.name === spoken.name);
        await addItem({
          name: spoken.name,
          quantity: spoken.quantity,
          unit: spoken.unit ?? known?.unit ?? '개',
          category: known?.category,
        });
      }
      void refreshFrequent();
      toast.success(
        parsed.length === 1
          ? `'${parsed[0].name}' 추가됨`
          : `${parsed.map((p) => p.name).join(', ')} ${parsed.length}개 추가됨`,
      );
    },
    onEmpty: (heard) => toast.info(`'${heard}' — 물품을 알아듣지 못했어요`),
    onError: (message) => toast.error(message),
  });

  if (error) {
    return (
      <div className="mx-auto max-w-md px-5 pt-20">
        <EmptyState
          emoji="😥"
          title="목록을 열 수 없어요"
          description={error}
          action={
            <Link to="/" className="btn-ghost inline-flex items-center">
              홈으로 돌아가기
            </Link>
          }
        />
      </div>
    );
  }

  const budgetOver = list?.total_budget ? list.estimated_total > list.total_budget : false;

  return (
    <div className="min-h-dvh mx-auto max-w-md pb-32">
      {(pull > 0 || refreshing) && (
        <div
          className="fixed top-0 inset-x-0 z-40 flex justify-center pt-3 pointer-events-none"
          style={{ opacity: refreshing ? 1 : Math.min(1, pull / 70) }}
        >
          <Loader2 size={20} className={`text-primary ${refreshing ? 'animate-spin' : ''}`} />
        </div>
      )}

      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-sm pt-safe border-b border-line">
        <div className="px-2 pt-3 pb-2 flex items-center gap-1">
          <Link to="/" aria-label="뒤로" className="tap-target text-ink rounded-2xl active:bg-line/50">
            <ChevronLeft size={24} />
          </Link>
          <h1 className="text-lg font-bold truncate">
            {list ? `${list.emoji} ${list.name}` : '불러오는 중…'}
          </h1>
        </div>

        {list && (
          <div className="px-5 pb-3 space-y-2">
            <ProgressBar checked={list.checked_count} total={list.item_count} size="md" />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">
                {list.item_count === 0
                  ? '물품을 담아보세요'
                  : `${list.checked_count}/${list.item_count} 완료`}
              </span>
              {list.estimated_total > 0 && (
                <span className={budgetOver ? 'text-danger font-medium' : 'text-ink'}>
                  남은 {won(remainingTotal)}
                  <span className="text-muted"> / 총 {won(list.estimated_total)}</span>
                </span>
              )}
            </div>
            {list.total_budget ? (
              <p className={`text-xs ${budgetOver ? 'text-danger' : 'text-muted'}`}>
                예산 {won(list.total_budget)}
                {budgetOver
                  ? ` · ${won(list.estimated_total - list.total_budget)} 초과`
                  : ` · ${won(list.total_budget - list.estimated_total)} 남음`}
              </p>
            ) : null}
          </div>
        )}
      </header>

      <main className="px-5 pt-4">
        {loading && !list ? (
          <div className="card divide-y divide-line overflow-hidden">
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            emoji="📝"
            title="담긴 물품이 없어요"
            description={
              voiceSupported
                ? '아래 입력창에 이름만 적어도 바로 담깁니다.\n🎤 를 누르고 "우유 두 개 넣어줘" 라고 말해도 돼요.'
                : '아래 입력창에 물품 이름만 적어도 바로 담깁니다.\n수량·가격은 나중에 탭해서 채워도 돼요.'
            }
            action={
              <button type="button" className="btn-primary" onClick={() => setSheetOpen(true)}>
                자세히 추가하기
              </button>
            }
          />
        ) : (
          <div className="space-y-5">
            {groups.map(({ category, items: rows }) => (
              <section key={category}>
                <h2 className="px-1 pb-2 text-sm font-semibold text-muted">
                  {emojiOf(category)} {category}
                  <span className="ml-1 font-normal">({rows.length})</span>
                </h2>
                <ul className="card divide-y divide-line overflow-hidden">
                  {rows.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      onToggle={toggleItem}
                      onDelete={removeItem}
                      onEdit={(target) => {
                        setEditing(target);
                        setSheetOpen(true);
                      }}
                    />
                  ))}
                </ul>
              </section>
            ))}

            {checked.length > 0 && (
              <section>
                <div className="flex items-center justify-between px-1 pb-2">
                  <button
                    type="button"
                    className="text-sm font-semibold text-muted flex items-center gap-1"
                    aria-expanded={showDone}
                    onClick={() => setShowDone((v) => !v)}
                  >
                    완료한 물품 ({checked.length})
                    <span aria-hidden>{showDone ? '▾' : '▸'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void clearChecked()}
                    className="text-sm text-muted flex items-center gap-1 active:text-danger"
                  >
                    <Trash2 size={14} aria-hidden />
                    비우기
                  </button>
                </div>
                {showDone && (
                  <ul className="card divide-y divide-line overflow-hidden opacity-80">
                    {checked.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        onToggle={toggleItem}
                        onDelete={removeItem}
                        onEdit={(target) => {
                          setEditing(target);
                          setSheetOpen(true);
                        }}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {/* 하단 고정 입력 바 — 이름만 적고 엔터로 바로 담기 (PRD 8.2) */}
      <div className="fixed bottom-0 inset-x-0 z-30">
        <div className="mx-auto max-w-md px-4 pt-3 pb-safe bg-surface border-t border-line">
          {voice.status === 'listening' ? (
            /* 듣는 중 — 인식 중인 말을 그대로 보여주고, 탭하면 즉시 종료 */
            <button
              type="button"
              onClick={voice.stop}
              className="w-full min-h-12 px-4 py-2 rounded-2xl bg-primary-soft border border-primary/30
                         flex items-center gap-3 text-left active:scale-[.99] transition"
            >
              <span className="relative flex size-3 shrink-0">
                <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 animate-ping" />
                <span className="relative inline-flex size-3 rounded-full bg-primary" />
              </span>
              <span className="flex-1 min-w-0 text-sm font-medium text-primary-strong truncate">
                {voice.transcript || '듣고 있어요… 예) 우유 두 개 넣어줘'}
              </span>
              <Square size={16} className="shrink-0 text-primary-strong" aria-hidden />
              <span className="sr-only">음성 입력 끝내기</span>
            </button>
          ) : (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submitQuickName();
              }}
            >
              <input
                className="field flex-1"
                placeholder="물품 이름을 적어보세요"
                aria-label="물품 빠르게 추가"
                value={quickName}
                maxLength={60}
                onChange={(e) => setQuickName(e.target.value)}
              />
              {voiceSupported && !quickName.trim() && (
                <button
                  type="button"
                  aria-label="음성으로 추가"
                  onClick={voice.start}
                  className="tap-target rounded-2xl bg-primary-soft text-primary-strong border border-primary/30 active:scale-95 transition"
                >
                  <Mic size={20} />
                </button>
              )}
              <button
                type="submit"
                aria-label="담기"
                disabled={!quickName.trim()}
                className="tap-target rounded-2xl bg-primary text-white disabled:opacity-30 active:scale-95 transition"
              >
                <Plus size={22} />
              </button>
              <button
                type="button"
                aria-label="자세히 추가"
                onClick={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
                className="tap-target rounded-2xl border border-line text-ink active:bg-canvas transition"
              >
                <PackagePlus size={20} />
              </button>
            </form>
          )}
        </div>
      </div>

      <AddItemSheet
        open={sheetOpen}
        listId={listId}
        editing={editing}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        onSubmit={submitItem}
        onQuickAdd={quickAdd}
      />
    </div>
  );
}
