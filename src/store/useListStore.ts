import { create } from 'zustand';
import { api, ApiError, NetworkError } from '../lib/api';
import { enqueue } from '../lib/offlineQueue';
import { toast } from './useToastStore';
import type { CreateListInput, ShoppingList, UpdateListInput } from '../../shared/types';

interface ListState {
  lists: ShoppingList[];
  archived: ShoppingList[];
  loading: boolean;
  error: string | null;
  loaded: boolean;

  fetchLists: () => Promise<void>;
  createList: (input: CreateListInput) => Promise<ShoppingList | null>;
  updateList: (id: number, input: UpdateListInput) => Promise<void>;
  deleteList: (id: number) => Promise<void>;
  duplicateList: (id: number) => Promise<ShoppingList | null>;
  /** 상세 화면에서 물품이 바뀌었을 때 홈 카드의 요약값을 맞춰줍니다. */
  patchSummary: (id: number, patch: Partial<ShoppingList>) => void;
}

export const useListStore = create<ListState>((set, get) => ({
  lists: [],
  archived: [],
  loading: false,
  error: null,
  loaded: false,

  fetchLists: async () => {
    set({ loading: true, error: null });
    try {
      const [lists, archived] = await Promise.all([api.lists.all(false), api.lists.all(true)]);
      set({ lists, archived, loading: false, loaded: true });
    } catch (err) {
      set({
        loading: false,
        loaded: true,
        error:
          err instanceof NetworkError
            ? '오프라인이라 최신 목록을 불러오지 못했어요'
            : ((err as Error).message ?? '목록을 불러오지 못했어요'),
      });
    }
  },

  createList: async (input) => {
    try {
      const created = await api.lists.create(input);
      set((state) => ({ lists: [created, ...state.lists] }));
      return created;
    } catch (err) {
      // 새 목록은 서버가 발급한 ID 가 있어야 물품을 담을 수 있어 오프라인 큐에 넣지 않습니다.
      toast.error(
        err instanceof NetworkError ? '온라인일 때만 새 목록을 만들 수 있어요' : (err as Error).message,
      );
      return null;
    }
  },

  updateList: async (id, input) => {
    const before = get().lists.concat(get().archived).find((l) => l.id === id);
    if (!before) return;

    const apply = (list: ShoppingList): ShoppingList => ({ ...list, ...input } as ShoppingList);
    set((state) => reindex(state, id, apply));

    try {
      const updated = await api.lists.update(id, input);
      set((state) => reindex(state, id, () => updated));
    } catch (err) {
      if (err instanceof NetworkError) {
        enqueue({ path: `/api/lists/${id}`, method: 'PUT', body: input });
        return;
      }
      set((state) => reindex(state, id, () => before));
      toast.error((err as ApiError).message);
    }
  },

  deleteList: async (id) => {
    const snapshot = { lists: get().lists, archived: get().archived };
    set((state) => ({
      lists: state.lists.filter((l) => l.id !== id),
      archived: state.archived.filter((l) => l.id !== id),
    }));

    try {
      await api.lists.remove(id);
      toast.success('목록을 삭제했어요');
    } catch (err) {
      if (err instanceof NetworkError) {
        enqueue({ path: `/api/lists/${id}`, method: 'DELETE' });
        toast.info('오프라인이라 연결되면 삭제할게요');
        return;
      }
      set(snapshot);
      toast.error((err as ApiError).message);
    }
  },

  duplicateList: async (id) => {
    try {
      const created = await api.lists.duplicate(id);
      set((state) => ({ lists: [created, ...state.lists] }));
      toast.success('목록을 복제했어요');
      return created;
    } catch (err) {
      toast.error(
        err instanceof NetworkError ? '온라인일 때만 복제할 수 있어요' : (err as Error).message,
      );
      return null;
    }
  },

  patchSummary: (id, patch) => {
    set((state) => reindex(state, id, (list) => ({ ...list, ...patch })));
  },
}));

/** is_archived 변경 시 lists ↔ archived 사이를 옮겨 담습니다. */
function reindex(
  state: { lists: ShoppingList[]; archived: ShoppingList[] },
  id: number,
  update: (list: ShoppingList) => ShoppingList,
): { lists: ShoppingList[]; archived: ShoppingList[] } {
  const all = [...state.lists, ...state.archived].map((l) => (l.id === id ? update(l) : l));
  const byUpdatedDesc = (a: ShoppingList, b: ShoppingList) => b.updated_at.localeCompare(a.updated_at);
  return {
    lists: all.filter((l) => !l.is_archived).sort(byUpdatedDesc),
    archived: all.filter((l) => l.is_archived).sort(byUpdatedDesc),
  };
}
