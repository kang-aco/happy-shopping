/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../server/env';
import {
  findOwnedList,
  LIST_SELECT,
  toItem,
  toList,
  type ItemRow,
  type ListRow,
} from '../../../server/db';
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
import type { ListDetail, UpdateListInput } from '../../../shared/types';

/** GET /api/lists/:id — 목록 + 물품 전체 */
export const onRequestGet = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');

  const list = await findOwnedList(env, listId, userId);
  const { results } = await env.DB.prepare(
    `SELECT * FROM items WHERE list_id = ?1 ORDER BY is_checked ASC, created_at ASC`,
  )
    .bind(listId)
    .all<ItemRow>();

  const detail: ListDetail = { ...toList(list), items: results.map((row) => toItem(row, env)) };
  return json(detail);
});

/** PUT /api/lists/:id — 이름/예산/보관 상태 수정 */
export const onRequestPut = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');
  await findOwnedList(env, listId, userId);

  const body = await readJson<UpdateListInput>(request);
  const sets: string[] = [];
  const binds: unknown[] = [];

  if (body.name !== undefined) {
    sets.push(`name = ?${binds.push(cleanText(body.name, 40, '목록 이름', true))}`);
  }
  if (body.emoji !== undefined) {
    sets.push(`emoji = ?${binds.push(cleanText(body.emoji, 8, '이모지') ?? '🛒')}`);
  }
  if (body.total_budget !== undefined) {
    sets.push(`total_budget = ?${binds.push(cleanNumber(body.total_budget, { label: '예산' }))}`);
  }
  if (body.is_archived !== undefined) {
    sets.push(`is_archived = ?${binds.push(body.is_archived ? 1 : 0)}`);
  }
  if (!sets.length) return json({ error: '변경할 내용이 없습니다' }, 400);

  sets.push(`updated_at = datetime('now')`);
  binds.push(listId, userId);

  await env.DB.prepare(
    `UPDATE lists SET ${sets.join(', ')} WHERE id = ?${binds.length - 1} AND user_id = ?${binds.length}`,
  )
    .bind(...binds)
    .run();

  const updated = await env.DB.prepare(`${LIST_SELECT} WHERE l.id = ?1`).bind(listId).first<ListRow>();
  return json(toList(updated!));
});

/** DELETE /api/lists/:id — 목록 삭제 (물품 CASCADE) */
export const onRequestDelete = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');
  await findOwnedList(env, listId, userId);

  // 삭제 후에는 조회할 수 없으므로 이미지 키를 먼저 모아둡니다.
  const { results: images } = await env.DB.prepare(
    `SELECT DISTINCT image_key FROM items WHERE list_id = ?1 AND image_key IS NOT NULL`,
  )
    .bind(listId)
    .all<{ image_key: string }>();

  // D1 는 기본적으로 FK 강제가 켜져 있지 않을 수 있어 물품을 명시적으로 지웁니다.
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM items WHERE list_id = ?1`).bind(listId),
    env.DB.prepare(`DELETE FROM lists WHERE id = ?1 AND user_id = ?2`).bind(listId, userId),
  ]);

  // 복제된 목록이 같은 키를 참조할 수 있으니 남은 참조가 없을 때만 R2 에서 지웁니다.
  for (const { image_key } of images) {
    const stillReferenced = await env.DB.prepare(`SELECT 1 FROM items WHERE image_key = ?1 LIMIT 1`)
      .bind(image_key)
      .first();
    if (!stillReferenced) await env.IMAGES.delete(image_key).catch(() => undefined);
  }

  return noContent();
});
