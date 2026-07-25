/// <reference types="@cloudflare/workers-types" />
import type { Ctx } from '../../server/env';
import { imageUrl } from '../../server/db';
import { badRequest, handle, json, requireDeviceId } from '../../server/http';

const MAX_BYTES = 5 * 1024 * 1024; // 5MB (PRD 10장)
const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * POST /api/upload — 물품 이미지 업로드 (5-1)
 * multipart/form-data 의 `file` 필드를 R2 에 저장하고 key/url 을 반환합니다.
 * 키 형식: items/{device_id}/{list_id}/{timestamp}-{rand}.{ext}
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

  const listId = String(form?.get('list_id') ?? 'misc').replace(/[^0-9a-zA-Z_-]/g, '') || 'misc';
  const key = `items/${userId}/${listId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

  await env.IMAGES.put(key, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: { deviceId: userId },
  });

  return json({ key, url: imageUrl(key, env) }, 201);
});
