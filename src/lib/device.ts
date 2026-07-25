const KEY = 'shopping-list.device-id';

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Phase 1 식별자 (PRD 11장).
 * localStorage 의 UUID 를 모든 API 요청 헤더(X-Device-ID)에 실어 보냅니다.
 */
export function getDeviceId(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
    const created = randomId();
    localStorage.setItem(KEY, created);
    return created;
  } catch {
    // 시크릿 모드 등 localStorage 차단 환경: 세션 동안만 유지되는 임시 ID
    return (globalThis as { __deviceId?: string }).__deviceId ??
      ((globalThis as { __deviceId?: string }).__deviceId = randomId());
  }
}
