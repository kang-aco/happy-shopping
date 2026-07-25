/// <reference types="@cloudflare/workers-types" />
import type { Env } from './env';
import { notFound } from './http';
import type { Item, ShoppingList } from '../shared/types';

/** D1 는 BOOLEAN 을 0/1 로 저장하므로 경계에서 변환합니다. */
export interface ListRow {
  id: number;
  name: string;
  emoji: string | null;
  total_budget: number | null;
  is_archived: number;
  created_at: string;
  updated_at: string;
  item_count?: number;
  checked_count?: number;
  estimated_total?: number;
}

export interface ItemRow {
  id: number;
  list_id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  price: number | null;
  is_checked: number;
  memo: string | null;
  image_key: string | null;
  created_at: string;
  updated_at: string;
}

export function toList(row: ListRow): ShoppingList {
  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji ?? '🛒',
    total_budget: row.total_budget,
    is_archived: row.is_archived === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    item_count: row.item_count ?? 0,
    checked_count: row.checked_count ?? 0,
    estimated_total: row.estimated_total ?? 0,
  };
}

export function toItem(row: ItemRow, env: Env): Item {
  return {
    id: row.id,
    list_id: row.list_id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    unit: row.unit,
    price: row.price,
    is_checked: row.is_checked === 1,
    memo: row.memo,
    image_url: imageUrl(row.image_key, env),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * R2 오브젝트 키를 브라우저가 접근할 URL 로 변환합니다.
 * 퍼블릭 도메인이 설정돼 있으면 그쪽을, 아니면 자체 프록시(/api/images/*)를 씁니다.
 */
export function imageUrl(key: string | null, env: Env): string | null {
  if (!key) return null;
  const base = env.R2_PUBLIC_BASE_URL?.replace(/\/$/, '');
  return base ? `${base}/${key}` : `/api/images/${key}`;
}

/** 목록 요약(물품 수/완료 수/예상 총액)을 붙인 SELECT 구문 */
export const LIST_SELECT = `
  SELECT l.*,
         COALESCE(s.item_count, 0)      AS item_count,
         COALESCE(s.checked_count, 0)   AS checked_count,
         COALESCE(s.estimated_total, 0) AS estimated_total
    FROM lists l
    LEFT JOIN (
      SELECT list_id,
             COUNT(*)                                    AS item_count,
             SUM(is_checked)                             AS checked_count,
             SUM(COALESCE(price, 0) * COALESCE(quantity, 1)) AS estimated_total
        FROM items GROUP BY list_id
    ) s ON s.list_id = l.id
`;

/** 소유권 확인: 다른 기기의 목록에는 접근할 수 없습니다. */
export async function findOwnedList(env: Env, listId: number, userId: string): Promise<ListRow> {
  const row = await env.DB.prepare(`${LIST_SELECT} WHERE l.id = ?1 AND l.user_id = ?2`)
    .bind(listId, userId)
    .first<ListRow>();
  if (!row) throw notFound('목록을 찾을 수 없습니다');
  return row;
}

/** 물품 소유권 확인 (items → lists 조인) */
export async function findOwnedItem(env: Env, itemId: number, userId: string): Promise<ItemRow> {
  const row = await env.DB.prepare(
    `SELECT i.* FROM items i
       JOIN lists l ON l.id = i.list_id
      WHERE i.id = ?1 AND l.user_id = ?2`,
  )
    .bind(itemId, userId)
    .first<ItemRow>();
  if (!row) throw notFound('물품을 찾을 수 없습니다');
  return row;
}

export function touchList(env: Env, listId: number) {
  return env.DB.prepare(`UPDATE lists SET updated_at = datetime('now') WHERE id = ?1`).bind(listId);
}

/** 물품 추가 시 '자주 구매' 빈도 갱신 (4-5) */
export function upsertFrequent(
  env: Env,
  userId: string,
  name: string,
  category: string,
  unit: string,
) {
  return env.DB.prepare(
    `INSERT INTO frequent_items (user_id, name, category, unit, use_count, last_used)
     VALUES (?1, ?2, ?3, ?4, 1, datetime('now'))
     ON CONFLICT(user_id, name) DO UPDATE SET
       use_count = use_count + 1,
       category  = excluded.category,
       unit      = excluded.unit,
       last_used = datetime('now')`,
  ).bind(userId, name, category, unit);
}
