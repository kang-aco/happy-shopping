/** 프론트엔드와 Pages Functions 가 공유하는 API 타입 정의 */

export interface ShoppingList {
  id: number;
  name: string;
  emoji: string;
  total_budget: number | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  /** 목록 조회 시 서버가 계산해서 내려주는 요약값 */
  item_count: number;
  checked_count: number;
  estimated_total: number;
}

export interface Item {
  id: number;
  list_id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  price: number | null;
  is_checked: boolean;
  memo: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ListDetail extends ShoppingList {
  items: Item[];
}

export interface Category {
  id: number;
  name: string;
  sort_order: number;
  icon: string | null;
  emoji: string | null;
}

export interface FrequentItem {
  id: number;
  name: string;
  category: string;
  unit: string;
  use_count: number;
  last_used: string;
}

export interface CreateListInput {
  name: string;
  emoji?: string;
  total_budget?: number | null;
}

export interface UpdateListInput {
  name?: string;
  emoji?: string;
  total_budget?: number | null;
  is_archived?: boolean;
}

export interface CreateItemInput {
  name: string;
  category?: string;
  quantity?: number;
  unit?: string;
  price?: number | null;
  memo?: string | null;
  image_key?: string | null;
}

export interface UpdateItemInput extends Partial<CreateItemInput> {
  is_checked?: boolean;
}

export interface ApiError {
  error: string;
}

export const UNITS = [
  '개',
  '봉지',
  '팩',
  '병',
  '판',
  '통',
  '장',
  'kg',
  'g',
  'L',
  'ml',
  '박스',
  '단',
] as const;
export const DEFAULT_CATEGORY = '기타';
