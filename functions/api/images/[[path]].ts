/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../server/env';
import { handle } from '../../../server/http';

/**
 * GET /api/images/* — R2 오브젝트 서빙 프록시.
 * R2 버킷을 퍼블릭으로 열지 않아도 이미지가 보이도록 하는 폴백 경로입니다.
 * (R2_PUBLIC_BASE_URL 을 설정하면 프론트는 그 도메인을 직접 사용합니다.)
 */
export const onRequestGet = handle(async ({ env, params, request }: Ctx<'path'>) => {
  const segments = Array.isArray(params.path) ? params.path : [params.path];
  const key = segments.filter(Boolean).join('/');
  if (!key) return new Response('Not found', { status: 404 });

  const object = await env.IMAGES.get(key);
  if (!object) return new Response('Not found', { status: 404 });

  const etag = object.httpEtag;
  if (request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', etag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(object.body, { headers });
});
