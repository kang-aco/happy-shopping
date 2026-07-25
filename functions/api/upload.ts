/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../server/env';
import { findOwnedList, imageUrl } from '../../server/db';
import { badRequest, handle, json, parseId, requireDeviceId } from '../../server/http';

const MAX_BYTES = 5 * 1024 * 1024; // 5MB (PRD 10장)
const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * POST /api/upload — 물품 이미지 업로드 (5-1)
 * multipart/form-data 의 `file` 필드를 R2 에 저장하고 key/url 을 반환합니다.
 *
 * 키 형식: items/{list_id}/{uuid}.{ext}
 *
 * 이미지 URL 은 <img> 로 노출되므로 헤더 인증을 걸 수 없다.
 * 따라서 **키에 기기 ID 를 넣지 않는다** — 사진 URL 을 공유했을 때 상대가 거기서
 * 기기 ID 를 읽어 X-Device-ID 로 되쓰면 목록 전체가 열리기 때문이다.
 * 대신 추측 불가능한 UUID 를 쓰고, 소유권은 D1 의 items.image_key 로만 관리한다.
 */
export const onRequestPost = handle(async ({ request, env }: Ctx) => {
  const userId = requireDeviceId(request);

  const form = await request.formData().catch(() => null);
  const entry = form?.get('file');
  if (!entry || typeof entry === 'string') throw badRequest('업로드할 이미지를 첨부해 주세요');
  const file = entry as File;

  const ext = ALLOWED[file.type];
  if (!ext) throw badRequest('JPEG, PNG, WebP 형식만 올릴 수 있어요');
  if (file.size > MAX_BYTES) throw badRequest('이미지는 5MB 이하만 올릴 수 있어요');

  // 남의 목록에 사진을 밀어 넣지 못하도록 소유권을 확인한다.
  const listId = parseId(form?.get('list_id') as string | undefined, '목록 ID');
  await findOwnedList(env, listId, userId);

  const key = `items/${listId}/${crypto.randomUUID()}.${ext}`;

  await env.IMAGES.put(key, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    // customMetadata 는 퍼블릭 버킷에서 x-amz-meta-* 헤더로 새어나갈 수 있어 비워둔다.
  });

  return json({ key, url: imageUrl(key, env) }, 201);
});
