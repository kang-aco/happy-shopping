/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../server/env';
import { LIST_SELECT, toList, type ListRow } from '../../../server/db';
import { cleanNumber, cleanText, handle, json, readJson, requireDeviceId } from '../../../server/http';
import type { CreateListInput } from '../../../shared/types';

/** GET /api/lists?archived=0|1 — 목록 조회 (최신순) */
export const onRequestGet = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);
  const archived = new URL(request.url).searchParams.get('archived') === '1' ? 1 : 0;

  const { results } = await env.DB.prepare(
    `${LIST_SELECT} WHERE l.user_id = ?1 AND l.is_archived = ?2 ORDER BY l.updated_at DESC LIMIT 100`,
  )
    .bind(userId, archived)
    .all<ListRow>();

  return json(results.map(toList));
});

/** POST /api/lists — 새 목록 생성 */
export const onRequestPost = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);
  const body = await readJson<CreateListInput>(request);

  const name = cleanText(body.name, 40, '목록 이름', true)!;
  const emoji = cleanText(body.emoji, 8, '이모지') ?? '🛒';
  const budget = cleanNumber(body.total_budget, { label: '예산' });

  const row = await env.DB.prepare(
    `INSERT INTO lists (user_id, name, emoji, total_budget) VALUES (?1, ?2, ?3, ?4) RETURNING *`,
  )
    .bind(userId, name, emoji, budget)
    .first<ListRow>();

  return json(toList(row!), 201);
});
