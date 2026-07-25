/// <reference types="@cloudflare/workers-types" />

/** API 공통 응답/에러 처리 유틸 */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const notFound = (msg = '대상을 찾을 수 없습니다') => new HttpError(404, msg);

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/**
 * 핸들러를 감싸 예외를 JSON 에러로 변환합니다.
 * 모든 라우트는 이 래퍼를 통해 등록합니다.
 */
export function handle<T extends { request: Request }>(
  fn: (ctx: T) => Promise<Response> | Response,
) {
  return async (ctx: T): Promise<Response> => {
    try {
      return await fn(ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ error: err.message }, err.status);
      }
      console.error('[api] unhandled error', err);
      return json({ error: '서버에서 문제가 발생했어요. 잠시 후 다시 시도해 주세요.' }, 500);
    }
  };
}

/** Phase 1 인증: localStorage 에 저장된 device UUID 를 헤더로 받습니다. */
export function requireDeviceId(request: Request): string {
  const deviceId = request.headers.get('X-Device-ID')?.trim();
  if (!deviceId || deviceId.length < 8 || deviceId.length > 64) {
    throw new HttpError(401, '기기 식별자가 없습니다. 앱을 새로고침해 주세요.');
  }
  return deviceId;
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw badRequest('요청 본문이 올바른 JSON 이 아닙니다');
  }
}

export function parseId(raw: string | string[] | undefined, label = 'id'): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw badRequest(`올바르지 않은 ${label} 입니다`);
  return id;
}

/** 사용자 입력 문자열 정리: 트림 + 길이 제한 */
export function cleanText(value: unknown, max: number, label: string, required = false): string | null {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`${label}을(를) 입력해 주세요`);
    return null;
  }
  if (typeof value !== 'string') throw badRequest(`${label} 형식이 올바르지 않습니다`);
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw badRequest(`${label}을(를) 입력해 주세요`);
    return null;
  }
  if (trimmed.length > max) throw badRequest(`${label}은(는) ${max}자 이내로 입력해 주세요`);
  return trimmed;
}

/**
 * 이미지 키 검증.
 * 클라이언트가 보내는 값이므로 업로드 API 가 만든 형식(items/{list_id}/{uuid}.{ext})만 받습니다.
 */
const IMAGE_KEY_PATTERN = /^items\/\d+\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export function cleanImageKey(value: unknown): string | null {
  const key = cleanText(value, 200, '이미지');
  if (key === null) return null;
  if (!IMAGE_KEY_PATTERN.test(key)) throw badRequest('이미지 정보가 올바르지 않습니다');
  return key;
}

/** 숫자 입력 정리 (null 허용) */
export function cleanNumber(
  value: unknown,
  { min = 0, max = 100_000_000, label }: { min?: number; max?: number; label: string },
): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num = typeof value === 'string' ? Number(value.replace(/,/g, '')) : Number(value);
  if (!Number.isFinite(num)) throw badRequest(`${label}은(는) 숫자로 입력해 주세요`);
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) throw badRequest(`${label} 범위를 벗어났습니다`);
  return rounded;
}
