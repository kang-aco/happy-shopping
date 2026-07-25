/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../server/env';
import { findOwnedItem, toItem, touchList, type ItemRow } from '../../../server/db';
import {
  cleanNumber,
  cleanText,
  handle,
  json,
  noContent,
  parseId,
  readJson,
  requireDeviceId,
} from '../../../server/http';
import type { UpdateItemInput } from '../../../shared/types';

/** PUT /api/items/:id — 물품 수정 (체크/수량/가격/메모/이미지) */
export const onRequestPut = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const itemId = parseId(params.id, '물품 ID');
  const current = await findOwnedItem(env, itemId, userId);

  const body = await readJson<UpdateItemInput>(request);
  const sets: string[] = [];
  const binds: unknown[] = [];

  if (body.name !== undefined) sets.push(`name = ?${binds.push(cleanText(body.name, 60, '물품 이름', true))}`);
  if (body.category !== undefined) sets.push(`category = ?${binds.push(cleanText(body.category, 20, '카테고리', true))}`);
  if (body.unit !== undefined) sets.push(`unit = ?${binds.push(cleanText(body.unit, 10, '단위', true))}`);
  if (body.memo !== undefined) sets.push(`memo = ?${binds.push(cleanText(body.memo, 200, '메모'))}`);
  if (body.image_key !== undefined) sets.push(`image_key = ?${binds.push(cleanText(body.image_key, 200, '이미지'))}`);
  if (body.quantity !== undefined) {
    sets.push(`quantity = ?${binds.push(cleanNumber(body.quantity, { min: 1, max: 9999, label: '수량' }) ?? 1)}`);
  }
  if (body.price !== undefined) sets.push(`price = ?${binds.push(cleanNumber(body.price, { label: '예상 가격' }))}`);
  if (body.is_checked !== undefined) sets.push(`is_checked = ?${binds.push(body.is_checked ? 1 : 0)}`);

  if (!sets.length) return json({ error: '변경할 내용이 없습니다' }, 400);
  sets.push(`updated_at = datetime('now')`);
  binds.push(itemId);

  const row = await env.DB.prepare(
    `UPDATE items SET ${sets.join(', ')} WHERE id = ?${binds.length} RETURNING *`,
  )
    .bind(...binds)
    .first<ItemRow>();

  await touchList(env, current.list_id).run();
  return json(toItem(row!, env));
});

/** DELETE /api/items/:id — 물품 삭제 (이미지도 함께 정리) */
export const onRequestDelete = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const itemId = parseId(params.id, '물품 ID');
  const item = await findOwnedItem(env, itemId, userId);

  await env.DB.prepare(`DELETE FROM items WHERE id = ?1`).bind(itemId).run();
  await touchList(env, item.list_id).run();
  if (item.image_key) {
    await env.IMAGES.delete(item.image_key).catch(() => undefined);
  }

  return noContent();
});
