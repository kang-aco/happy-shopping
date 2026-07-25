import { getDeviceId } from './device';
import type {
  Category,
  CreateItemInput,
  CreateListInput,
  FrequentItem,
  Item,
  ListDetail,
  ShoppingList,
  UpdateItemInput,
  UpdateListInput,
} from '../../shared/types';

/** 서버가 내려준 에러 메시지를 그대로 사용자에게 보여주기 위한 에러 타입 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 네트워크 자체가 끊긴 경우 — 오프라인 큐로 넘길지 판단하는 데 씁니다. */
export class NetworkError extends Error {
  constructor() {
    super('네트워크에 연결할 수 없어요');
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: {
        'X-Device-ID': getDeviceId(),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new NetworkError();
  }

  if (response.status === 204) return undefined as T;

  if (!response.ok) {
    const message = await response
      .json()
      .then((data) => (data as { error?: string })?.error)
      .catch(() => undefined);
    throw new ApiError(response.status, message ?? '요청을 처리하지 못했어요');
  }

  return (await response.json()) as T;
}

/* ── 엔드포인트 래퍼 ─────────────────────────────────────────── */

export const api = {
  lists: {
    all: (archived = false) => request<ShoppingList[]>(`/api/lists?archived=${archived ? 1 : 0}`),
    detail: (id: number) => request<ListDetail>(`/api/lists/${id}`),
    create: (input: CreateListInput) =>
      request<ShoppingList>('/api/lists', { method: 'POST', body: input }),
    update: (id: number, input: UpdateListInput) =>
      request<ShoppingList>(`/api/lists/${id}`, { method: 'PUT', body: input }),
    remove: (id: number) => request<void>(`/api/lists/${id}`, { method: 'DELETE' }),
    duplicate: (id: number, input: { name?: string; include_checked?: boolean } = {}) =>
      request<ShoppingList>(`/api/lists/${id}/duplicate`, { method: 'POST', body: input }),
  },
  items: {
    create: (listId: number, input: CreateItemInput) =>
      request<Item>(`/api/lists/${listId}/items`, { method: 'POST', body: input }),
    update: (id: number, input: UpdateItemInput) =>
      request<Item>(`/api/items/${id}`, { method: 'PUT', body: input }),
    toggle: (id: number) => request<Item>(`/api/items/${id}/toggle`, { method: 'POST' }),
    remove: (id: number) => request<void>(`/api/items/${id}`, { method: 'DELETE' }),
  },
  categories: () => request<Category[]>('/api/categories'),
  frequent: {
    all: () => request<FrequentItem[]>('/api/frequent'),
    remove: (name: string) =>
      request<void>(`/api/frequent?name=${encodeURIComponent(name)}`, { method: 'DELETE' }),
  },
  /** 이미지 업로드는 FormData 라 별도 처리 (5-1) */
  upload: async (file: File, listId: number): Promise<{ key: string; url: string }> => {
    const form = new FormData();
    form.append('file', file);
    form.append('list_id', String(listId));

    let response: Response;
    try {
      response = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'X-Device-ID': getDeviceId() },
        body: form,
      });
    } catch {
      throw new NetworkError();
    }
    if (!response.ok) {
      const message = await response
        .json()
        .then((d) => (d as { error?: string })?.error)
        .catch(() => undefined);
      throw new ApiError(response.status, message ?? '이미지를 올리지 못했어요');
    }
    return (await response.json()) as { key: string; url: string };
  },
};
