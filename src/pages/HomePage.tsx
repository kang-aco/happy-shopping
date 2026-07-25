import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, ShoppingCart } from 'lucide-react';
import ListCard from '../components/ListCard';
import ListMenuSheet from '../components/ListMenuSheet';
import NewListSheet from '../components/NewListSheet';
import EmptyState from '../components/EmptyState';
import { CardSkeleton } from '../components/Skeleton';
import { useListStore } from '../store/useListStore';
import { toast } from '../store/useToastStore';
import type { ShoppingList } from '../../shared/types';

export default function HomePage() {
  const navigate = useNavigate();
  const { lists, archived, loading, loaded, error, fetchLists } = useListStore();

  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ShoppingList | null>(null);
  const [menuTarget, setMenuTarget] = useState<ShoppingList | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    if (!loaded) void fetchLists();
  }, [loaded, fetchLists]);

  const filter = (source: ShoppingList[]) => {
    const q = query.trim().toLowerCase();
    return q ? source.filter((l) => l.name.toLowerCase().includes(q)) : source;
  };

  const visible = useMemo(() => filter(lists), [lists, query]);
  const visibleArchived = useMemo(() => filter(archived), [archived, query]);

  const openNew = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  return (
    <div className="min-h-dvh mx-auto max-w-md pb-32">
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-sm pt-safe">
        <div className="px-5 pt-5 pb-3 flex items-center gap-2">
          <ShoppingCart className="text-primary" size={24} aria-hidden />
          <h1 className="text-2xl font-bold">쇼핑리스트</h1>
        </div>
        <div className="px-5 pb-3">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              aria-hidden
            />
            <input
              className="field pl-11"
              type="search"
              placeholder="목록 검색"
              aria-label="목록 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      <main className="px-5 space-y-6">
        {error && (
          <p className="rounded-2xl bg-danger-soft text-danger text-sm px-4 py-3">{error}</p>
        )}

        <section aria-labelledby="active-heading" className="space-y-3">
          <h2 id="active-heading" className="text-sm font-semibold text-muted">
            진행 중인 목록
          </h2>

          {loading && !loaded ? (
            <>
              <CardSkeleton />
              <CardSkeleton />
            </>
          ) : visible.length ? (
            visible.map((list) => <ListCard key={list.id} list={list} onMenu={setMenuTarget} />)
          ) : query ? (
            <EmptyState emoji="🔍" title="검색 결과가 없어요" description={`'${query}'와 일치하는 목록이 없습니다`} />
          ) : (
            <EmptyState
              emoji="🛒"
              title="아직 목록이 없어요"
              description={'장볼 물건을 담을 첫 목록을 만들어 보세요.\n마트에서 하나씩 체크하면 됩니다.'}
              action={
                <button type="button" className="btn-primary" onClick={openNew}>
                  첫 목록 만들기
                </button>
              }
            />
          )}
        </section>

        {visibleArchived.length > 0 && (
          <section aria-labelledby="archived-heading" className="space-y-3">
            <button
              type="button"
              id="archived-heading"
              className="text-sm font-semibold text-muted flex items-center gap-1"
              aria-expanded={showArchived}
              onClick={() => setShowArchived((v) => !v)}
            >
              보관된 목록 ({visibleArchived.length})
              <span aria-hidden>{showArchived ? '▾' : '▸'}</span>
            </button>
            {showArchived &&
              visibleArchived.map((list) => (
                <ListCard key={list.id} list={list} onMenu={setMenuTarget} />
              ))}
          </section>
        )}
      </main>

      {/* FAB — 엄지로 닿는 하단 고정 (PRD 8.1) */}
      <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none">
        <div className="mx-auto max-w-md px-5 pb-safe pt-6 bg-gradient-to-t from-canvas via-canvas to-transparent">
          <button
            type="button"
            onClick={openNew}
            className="btn-primary w-full pointer-events-auto flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
          >
            <Plus size={20} aria-hidden />새 목록
          </button>
        </div>
      </div>

      <NewListSheet
        open={sheetOpen}
        editing={editing}
        onClose={() => setSheetOpen(false)}
        onSubmit={async (input) => {
          if (editing) {
            await useListStore.getState().updateList(editing.id, input);
            setSheetOpen(false);
            toast.success('목록을 수정했어요');
            return;
          }
          const created = await useListStore.getState().createList(input);
          setSheetOpen(false);
          if (created) navigate(`/list/${created.id}`);
        }}
      />

      <ListMenuSheet
        list={menuTarget}
        onClose={() => setMenuTarget(null)}
        onEdit={(list) => {
          setMenuTarget(null);
          setEditing(list);
          setSheetOpen(true);
        }}
        onDuplicate={async (list) => {
          setMenuTarget(null);
          await useListStore.getState().duplicateList(list.id);
        }}
        onArchive={async (list) => {
          setMenuTarget(null);
          await useListStore.getState().updateList(list.id, { is_archived: !list.is_archived });
          toast.success(list.is_archived ? '보관을 해제했어요' : '목록을 보관했어요');
        }}
        onDelete={async (list) => {
          setMenuTarget(null);
          await useListStore.getState().deleteList(list.id);
        }}
      />
    </div>
  );
}
