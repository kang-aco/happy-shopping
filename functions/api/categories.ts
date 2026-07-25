/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../server/env';
import { handle } from '../../server/http';
import type { Category } from '../../shared/types';

/** GET /api/categories — 카테고리 정의 (정렬 순서 포함) */
export const onRequestGet = handle(async ({ env }: Ctx) => {
  const { results } = await env.DB.prepare(
    `SELECT id, name, sort_order, icon, emoji FROM categories ORDER BY sort_order ASC`,
  ).all<Category>();

  return new Response(JSON.stringify(results), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // 거의 바뀌지 않는 마스터 데이터라 엣지 캐시를 허용합니다.
      'Cache-Control': 'public, max-age=300',
    },
  });
});
