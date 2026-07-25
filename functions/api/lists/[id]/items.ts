/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../../server/env';
import { findOwnedList, toItem, touchList, upsertFrequent, type ItemRow } from '../../../../server/db';
import {
  cleanImageKey,
  cleanNumber,
  cleanText,
  handle,
  json,
  parseId,
  readJson,
  requireDeviceId,
} from '../../../../server/http';
import { DEFAULT_CATEGORY, type CreateItemInput } from '../../../../shared/types';

/** GET /api/lists/:id/items — 물품만 조회 */
export const onRequestGet = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');
  await findOwnedList(env, listId, userId);

  const { results } = await env.DB.prepare(
    `SELECT * FROM items WHERE list_id = ?1 ORDER BY is_checked ASC, created_at ASC`,
  )
    .bind(listId)
    .all<ItemRow>();

  return json(results.map((row) => toItem(row, env)));
});

/** POST /api/lists/:id/items — 물품 추가 (+ 자주 구매 빈도 갱신) */
export const onRequestPost = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');
  await findOwnedList(env, listId, userId);

  const body = await readJson<CreateItemInput>(request);
  const name = cleanText(body.name, 60, '물품 이름', true)!;
  const category = cleanText(body.category, 20, '카테고리') ?? DEFAULT_CATEGORY;
  const unit = cleanText(body.unit, 10, '단위') ?? '개';
  const memo = cleanText(body.memo, 200, '메모');
  const imageKey = cleanImageKey(body.image_key);
  const quantity = cleanNumber(body.quantity, { min: 1, max: 9999, label: '수량' }) ?? 1;
  const price = cleanNumber(body.price, { label: '예상 가격' });

  const row = await env.DB.prepare(
    `INSERT INTO items (list_id, name, category, quantity, unit, price, memo, image_key)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING *`,
  )
    .bind(listId, name, category, quantity, unit, price, memo, imageKey)
    .first<ItemRow>();

  await env.DB.batch([upsertFrequent(env, userId, name, category, unit), touchList(env, listId)]);

  return json(toItem(row!, env), 201);
});
