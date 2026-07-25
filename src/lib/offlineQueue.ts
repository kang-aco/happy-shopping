import { ApiError, NetworkError, request, type RequestOptions } from './api';

/**
 * 오프라인 작업 큐 (5-4).
 *
 * 네트워크가 끊긴 동안의 변경을 localStorage 에 순서대로 쌓아두고,
 * 온라인이 되면 같은 순서로 재전송합니다.
 *
 * 큐에 넣는 요청은 모두 **멱등(idempotent)** 하도록 설계했습니다.
 * 예를 들어 체크 토글은 `/toggle`(반전) 대신 `PUT { is_checked: true }`(절대값)로 보냅니다.
 * 그래야 재전송이 중복돼도 결과가 뒤집히지 않습니다.
 */

const KEY = 'shopping-list.queue';

export interface QueuedMutation {
  id: string;
  path: string;
  method: 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

type Listener = (size: number) => void;
const listeners = new Set<Listener>();

function read(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function write(queue: QueuedMutation[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(queue));
  } catch {
    /* 저장 실패는 무시 — 큐 없이 온라인 요청만 수행 */
  }
  listeners.forEach((fn) => fn(queue.length));
}

export function queueSize(): number {
  return read().length;
}

export function subscribeQueue(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function enqueue(mutation: Omit<QueuedMutation, 'id'>) {
  const queue = read();
  queue.push({ ...mutation, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` });
  write(queue);
}

let flushing = false;

/**
 * 큐를 앞에서부터 순서대로 재전송합니다.
 * - 네트워크 오류: 즉시 중단하고 남은 작업 보존 (다음 온라인 이벤트에 재시도)
 * - 4xx (이미 삭제된 항목 등): 재시도해도 성공할 수 없으므로 버리고 진행
 * @returns 전송에 성공한 작업 수
 */
export async function flushQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;

  try {
    let queue = read();
    while (queue.length > 0) {
      const [head] = queue;
      try {
        const options: RequestOptions = { method: head.method, body: head.body };
        await request(head.path, options);
        sent += 1;
      } catch (err) {
        if (err instanceof NetworkError) break;
        if (err instanceof ApiError && err.status >= 500) break;
        // 4xx: 되돌릴 수 없는 실패 → 버림
      }
      queue = read().filter((m) => m.id !== head.id);
      write(queue);
    }
  } finally {
    flushing = false;
  }

  return sent;
}

export function clearQueue() {
  write([]);
}
