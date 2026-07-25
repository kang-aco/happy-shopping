import { create } from 'zustand';
import { api } from '../lib/api';
import type { Category, FrequentItem } from '../../shared/types';

/** 카테고리 정의와 '자주 구매' 목록처럼 화면 전반에서 쓰는 마스터 데이터 */
interface MetaState {
  categories: Category[];
  frequent: FrequentItem[];
  loaded: boolean;
  load: () => Promise<void>;
  refreshFrequent: () => Promise<void>;
  removeFrequent: (name: string) => Promise<void>;
  /** 카테고리 정렬 순서 (없는 카테고리는 맨 뒤) */
  orderOf: (category: string) => number;
  emojiOf: (category: string) => string;
}

const FALLBACK: Category[] = [
  { id: 1, name: '채소/과일', sort_order: 10, icon: null, emoji: '🥬' },
  { id: 2, name: '정육/수산', sort_order: 20, icon: null, emoji: '🥩' },
  { id: 3, name: '유제품/계란', sort_order: 30, icon: null, emoji: '🥚' },
  { id: 4, name: '식료품', sort_order: 40, icon: null, emoji: '🍚' },
  { id: 5, name: '냉동식품', sort_order: 50, icon: null, emoji: '🧊' },
  { id: 6, name: '간식/음료', sort_order: 60, icon: null, emoji: '🍪' },
  { id: 7, name: '생활용품', sort_order: 70, icon: null, emoji: '🧻' },
  { id: 8, name: '기타', sort_order: 99, icon: null, emoji: '📦' },
];

export const useMetaStore = create<MetaState>((set, get) => ({
  categories: FALLBACK,
  frequent: [],
  loaded: false,

  load: async () => {
    const [categories, frequent] = await Promise.all([
      api.categories().catch(() => FALLBACK),
      api.frequent.all().catch(() => []),
    ]);
    set({ categories: categories.length ? categories : FALLBACK, frequent, loaded: true });
  },

  refreshFrequent: async () => {
    const frequent = await api.frequent.all().catch(() => null);
    if (frequent) set({ frequent });
  },

  removeFrequent: async (name) => {
    set((state) => ({ frequent: state.frequent.filter((f) => f.name !== name) }));
    await api.frequent.remove(name).catch(() => undefined);
  },

  orderOf: (category) => get().categories.find((c) => c.name === category)?.sort_order ?? 1000,
  emojiOf: (category) => get().categories.find((c) => c.name === category)?.emoji ?? '📦',
}));
