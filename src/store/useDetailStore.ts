import { create } from 'zustand';
import { api, NetworkError } from '../lib/api';
import { enqueue } from '../lib/offlineQueue';
import { toast } from './useToastStore';
import { useListStore } from './useListStore';
import type { CreateItemInput, Item, ListDetail, UpdateItemInput } from '../../shared/types';

/** 오프라인에서 만든 물품은 음수 임시 ID 를 갖고, 동기화 전까지 수정할 수 없습니다. */
export const isPending = (item: Item) => item.id < 0;

interface DetailState {
  list: ListDetail | null;
  loading: boolean;
  error: string | null;

  fetchDetail: (id: number) => Promise<void>;
  reload: () => Promise<void>;
  clear: () => void;

  addItem: (input: CreateItemInput) => Promise<void>;
  updateItem: (id: number, input: UpdateItemInput) => Promise<void>;
  toggleItem: (id: number) => Promise<void>;
  removeItem: (id: number) => Promise<void>;
  clearChecked: () => Promise<void>;
}

let tempId = -1;

export const useDetailStore = create<DetailState>((set, get) => ({
  list: null,
  loading: false,
  error: null,

  fetchDetail: async (id) => {
    set({ loading: true, error: null });
    try {
      const list = await api.lists.detail(id);
      set({ list, loading: false });
    } catch (err) {
      set({
        loading: false,
        error:
          err instanceof NetworkError
            ? '오프라인이라 목록을 불러오지 못했어요'
            : ((err as Error).message ?? '목록을 불러오지 못했어요'),
      });
    }
  },

  reload: async () => {
    const id = get().list?.id;
    if (id) await get().fetchDetail(id);
  },

  clear: () => set({ list: null, error: null }),

  addItem: async (input) => {
    const list = get().list;
    if (!list) return;

    const optimistic: Item = {
      id: tempId--,
      list_id: list.id,
      name: input.name,
      category: input.category ?? '기타',
      quantity: input.quantity ?? 1,
      unit: input.unit ?? '개',
      price: input.price ?? null,
      is_checked: false,
      memo: input.memo ?? null,
      image_url: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setItems(set, get, (items) => [...items, optimistic]);

    try {
      const created = await api.items.create(list.id, input);
      setItems(set, get, (items) => items.map((i) => (i.id === optimistic.id ? created : i)));
    } catch (err) {
      if (err instanceof NetworkError) {
        enqueue({ path: `/api/lists/${list.id}/items`, method: 'POST', body: input });
        toast.info('오프라인 — 연결되면 저장할게요');
        return;
      }
      setItems(set, get, (items) => items.filter((i) => i.id !== optimistic.id));
      toast.error((err as Error).message);
    }
  },

  updateItem: async (id, input) => {
    const before = get().list?.items.find((i) => i.id === id);
    if (!before) return;
    if (isPending(before)) {
      toast.info('동기화된 뒤에 수정할 수 있어요');
      return;
    }

    setItems(set, get, (items) => items.map((i) => (i.id === id ? { ...i, ...input } as Item : i)));

    try {
      const updated = await api.items.update(id, input);
      setItems(set, get, (items) => items.map((i) => (i.id === id ? updated : i)));
    } catch (err) {
      if (err instanceof NetworkError) {
        // 절대값 PUT 이라 재전송이 중복돼도 안전합니다.
        enqueue({ path: `/api/items/${id}`, method: 'PUT', body: input });
        return;
      }
      setItems(set, get, (items) => items.map((i) => (i.id === id ? before : i)));
      toast.error((err as Error).message);
    }
  },

  toggleItem: async (id) => {
    const item = get().list?.items.find((i) => i.id === id);
    if (!item) return;
    await get().updateItem(id, { is_checked: !item.is_checked });
  },

  removeItem: async (id) => {
    const list = get().list;
    const before = list?.items.find((i) => i.id === id);
    if (!list || !before) return;
    if (isPending(before)) {
      toast.info('동기화된 뒤에 삭제할 수 있어요');
      return;
    }

    setItems(set, get, (items) => items.filter((i) => i.id !== id));

    try {
      await api.items.remove(id);
      toast.action(`'${before.name}' 삭제됨`, '되돌리기', () => {
        void get().addItem({
          name: before.name,
          category: before.category,
          quantity: before.quantity,
          unit: before.unit,
          price: before.price,
          memo: before.memo,
        });
      });
    } catch (err) {
      if (err instanceof NetworkError) {
        enqueue({ path: `/api/items/${id}`, method: 'DELETE' });
        return;
      }
      setItems(set, get, (items) => [...items, before]);
      toast.error((err as Error).message);
    }
  },

  clearChecked: async () => {
    const list = get().list;
    if (!list) return;
    const checked = list.items.filter((i) => i.is_checked && !isPending(i));
    if (!checked.length) return;

    setItems(set, get, (items) => items.filter((i) => !i.is_checked || isPending(i)));
    await Promise.all(
      checked.map((item) =>
        api.items.remove(item.id).catch((err) => {
          if (err instanceof NetworkError) {
            enqueue({ path: `/api/items/${item.id}`, method: 'DELETE' });
          }
        }),
      ),
    );
    toast.success(`완료한 물품 ${checked.length}개를 정리했어요`);
  },
}));

/** 물품 배열을 갱신하면서 홈 화면 카드의 요약값도 함께 맞춥니다. */
function setItems(
  set: (fn: (state: DetailState) => Partial<DetailState>) => void,
  get: () => DetailState,
  update: (items: Item[]) => Item[],
) {
  set((state) => {
    if (!state.list) return {};
    const items = update(state.list.items);
    return { list: { ...state.list, items, ...summarize(items) } };
  });

  const list = get().list;
  if (list) useListStore.getState().patchSummary(list.id, summarize(list.items));
}

export function summarize(items: Item[]) {
  return {
    item_count: items.length,
    checked_count: items.filter((i) => i.is_checked).length,
    estimated_total: items.reduce((sum, i) => sum + (i.price ?? 0) * (i.quantity || 1), 0),
  };
}
