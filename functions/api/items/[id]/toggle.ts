/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../../server/env';
import { findOwnedItem, toItem, touchList, type ItemRow } from '../../../../server/db';
import { handle, json, parseId, requireDeviceId } from '../../../../server/http';

/** POST /api/items/:id/toggle — 체크 상태 반전 (3-2) */
export const onRequestPost = handle(async ({ request, env, params }: Ctx<'id'>) => {
  const userId = requireDeviceId(request);
  const itemId = parseId(params.id, '물품 ID');
  const item = await findOwnedItem(env, itemId, userId);

  const row = await env.DB.prepare(
    `UPDATE items SET is_checked = 1 - is_checked, updated_at = datetime('now')
      WHERE id = ?1 RETURNING *`,
  )
    .bind(itemId)
    .first<ItemRow>();

  await touchList(env, item.list_id).run();
  return json(toItem(row!, env));
});
