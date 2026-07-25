/// <reference types="@cloudflare/workers-types" />

/** wrangler.toml 의 바인딩과 1:1로 대응합니다. */
export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  R2_PUBLIC_BASE_URL?: string;
}

export type Ctx<P extends string = string> = EventContext<Env, P, Record<string, unknown>>;
