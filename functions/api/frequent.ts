/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../server/env';
import { upsertFrequent } from '../../server/db';
import { cleanText, handle, json, noContent, readJson, requireDeviceId } from '../../server/http';
import { DEFAULT_CATEGORY, type FrequentItem } from '../../shared/types';

/** GET /api/frequent — 자주 구매한 물품 Top 20 (4-3) */
export const onRequestGet = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);
  const { results } = await env.DB.prepare(
    `SELECT id, name, category, unit, use_count, last_used
       FROM frequent_items WHERE user_id = ?1
      ORDER BY use_count DESC, last_used DESC LIMIT 20`,
  )
    .bind(userId)
    .all<FrequentItem>();

  return json(results);
});

/** POST /api/frequent — 빈도 직접 증가 */
export const onRequestPost = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);
  const body = await readJson<{ name: string; category?: string; unit?: string }>(request);
  const name = cleanText(body.name, 60, '물품 이름', true)!;
  const category = cleanText(body.category, 20, '카테고리') ?? DEFAULT_CATEGORY;
  const unit = cleanText(body.unit, 10, '단위') ?? '개';

  await upsertFrequent(env, userId, name, category, unit).run();
  return noContent();
});

/** DELETE /api/frequent?name=우유 — 추천 목록에서 제거 */
export const onRequestDelete = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);
  const name = cleanText(new URL(request.url).searchParams.get('name'), 60, '물품 이름', true)!;
  await env.DB.prepare(`DELETE FROM frequent_items WHERE user_id = ?1 AND name = ?2`)
    .bind(userId, name)
    .run();
  return noContent();
});
