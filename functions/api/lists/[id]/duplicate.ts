/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../../server/env';
import { findOwnedList, LIST_SELECT, toList, type ListRow } from '../../../../server/db';
import { cleanText, handle, json, parseId, readJson, requireDeviceId } from '../../../../server/http';

interface DuplicateInput {
  name?: string;
  /** true 면 완료된 물품도 함께 복제 (기본: 미완료만) */
  include_checked?: boolean;
}

/** POST /api/lists/:id/duplicate — 같은 물품으로 새 목록 생성 (4-8) */
export const onRequestPost = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const listId = parseId(params.id, '목록 ID');
  const source = await findOwnedList(env, listId, userId);

  const body = await readJson<DuplicateInput>(request).catch(() => ({}) as DuplicateInput);
  const name = cleanText(body.name, 40, '목록 이름') ?? `${source.name} (복사본)`;
  const includeChecked = body.include_checked === true;

  const created = await env.DB.prepare(
    `INSERT INTO lists (user_id, name, emoji, total_budget) VALUES (?1, ?2, ?3, ?4) RETURNING *`,
  )
    .bind(userId, name, source.emoji ?? '🛒', source.total_budget)
    .first<ListRow>();

  await env.DB.prepare(
    `INSERT INTO items (list_id, name, category, quantity, unit, price, memo, image_key)
     SELECT ?1, name, category, quantity, unit, price, memo, image_key
       FROM items WHERE list_id = ?2 AND (?3 = 1 OR is_checked = 0)`,
  )
    .bind(created!.id, listId, includeChecked ? 1 : 0)
    .run();

  const withCounts = await env.DB.prepare(`${LIST_SELECT} WHERE l.id = ?1`)
    .bind(created!.id)
    .first<ListRow>();

  return json(toList(withCounts!), 201);
});
