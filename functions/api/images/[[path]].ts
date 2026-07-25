/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../../server/env';
import { handle } from '../../../server/http';

/**
 * GET /api/images/* — R2 오브젝트 서빙 프록시.
 * R2 버킷을 퍼블릭으로 열지 않아도 이미지가 보이도록 하는 폴백 경로입니다.
 * (R2_PUBLIC_BASE_URL 을 설정하면 프론트는 그 도메인을 직접 사용합니다.)
 *
 * <img> 는 커스텀 헤더를 보낼 수 없어 기기 인증을 걸 수 없습니다. 대신 키를 추측
 * 불가능한 UUID 로 만들어(`functions/api/upload.ts`) URL 을 아는 사람만 볼 수 있게 합니다.
 * 키에 기기 ID 를 넣지 않으므로 사진 URL 이 공유돼도 목록 접근으로 이어지지 않습니다.
 */
export const onRequestGet = handle(async ({ env, params, request }: Ctx<'path'>) => {
  const segments = Array.isArray(params.path) ? params.path : [params.path];
  const key = segments.filter(Boolean).join('/');
  // 이미지 외의 오브젝트가 이 경로로 새어나가지 않도록 프리픽스를 고정합니다.
  if (!key || !key.startsWith('items/')) return new Response('Not found', { status: 404 });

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
