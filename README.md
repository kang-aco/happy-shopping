# 🛒 쇼핑리스트

장볼 때 필요한 물품을 적어두고, 마트에서 하나씩 체크하며 잊지 않고 사는 모바일 웹앱.
`PRD` 와 5단계 로드맵(`User 쇼핑앱을 만들고 싶어…txt`)을 그대로 구현했습니다.

- **프론트엔드** React 19 + TypeScript + Tailwind CSS v4 + Zustand + Lucide
- **백엔드** Cloudflare Pages Functions (Workers)
- **DB** Cloudflare D1 · **스토리지** Cloudflare R2 · **배포** Cloudflare Pages

---

## 1. 빠른 시작 (로컬)

```bash
npm install
npm run db:migrate:local          # 로컬 D1에 스키마 + 카테고리 시딩
npm run build                     # dist 생성
npm run pages:dev                 # http://127.0.0.1:8788
```

> `npm run dev`(Vite, 5173)만 띄우면 `/api/*` 는 8788 로 프록시되므로,
> **API 가 필요한 화면을 개발할 땐 `npm run pages:dev` 를 함께 실행**하세요.
> 로컬 D1/R2 데이터는 `.wrangler/state/` 에 저장됩니다(깃 무시).

## 2. Cloudflare 리소스 연결 (최초 1회, 계정 로그인 필요)

```bash
npx wrangler login

# D1 데이터베이스
npx wrangler d1 create shopping-list-db
#   → 출력된 database_id 를 wrangler.toml 의 REPLACE_WITH_YOUR_D1_DATABASE_ID 에 붙여넣기

# R2 버킷
npx wrangler r2 bucket create shopping-list-images

# 원격 DB에 스키마 적용
npm run db:migrate:remote

# 첫 배포 (Pages 프로젝트가 없으면 대화형으로 생성됩니다)
npm run pages:deploy
```

### 이미지 서빙 방식 두 가지

| 방식 | 설정 | 특징 |
|------|------|------|
| **프록시 (기본값)** | `R2_PUBLIC_BASE_URL=""` | 버킷을 공개하지 않고 `/api/images/*` 로 서빙. 추가 설정 불필요 |
| **R2 퍼블릭 도메인** | 버킷에 r2.dev 또는 커스텀 도메인 연결 후 `wrangler.toml` 의 `R2_PUBLIC_BASE_URL` 에 입력 | CDN 직접 서빙이라 더 빠름 |

## 3. 배포 (Cloudflare Pages)

### 방법 A — Pages Git 연동 (권장)

Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Connect to Git** 에서
`kang-aco/happy-shopping` 를 선택하고 아래 값으로 설정하면 `main` push 마다 자동 빌드·배포됩니다.

| 항목 | 값 |
|------|-----|
| Framework preset | None (또는 Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` |
| Node 버전 | 저장소의 `.node-version`(22)이 자동 적용 |

D1/R2 바인딩은 `wrangler.toml` 설정을 Pages 가 그대로 사용하므로 대시보드에서 따로 추가할 필요가 없습니다.
단, **`database_id` 를 실제 값으로 채워 커밋한 뒤** 연동해야 합니다.

> ⚠️ 마이그레이션은 자동으로 실행되지 않습니다. 스키마를 바꾼 뒤에는 배포 전에
> `npm run db:migrate:remote` 를 한 번 실행하세요.

### 방법 B — GitHub Actions

마이그레이션까지 CI 에서 처리하려면 `docs/github-actions-deploy.yml.example` 을
`.github/workflows/deploy.yml` 로 옮기고 저장소 Secrets 에 두 값을 등록하세요.

- `CLOUDFLARE_API_TOKEN` — Pages + D1 + R2 편집 권한
- `CLOUDFLARE_ACCOUNT_ID`

(워크플로 파일을 푸시하려면 GitHub 토큰에 `workflow` 스코프가 필요합니다.
A 와 B 를 함께 켜면 배포가 중복되니 하나만 쓰세요.)

---

## 4. 구조

```
functions/api/        Pages Functions (파일 경로 = API 경로)
  lists/index.ts        GET/POST   /api/lists
  lists/[id].ts         GET/PUT/DELETE /api/lists/:id
  lists/[id]/items.ts   GET/POST   /api/lists/:id/items
  lists/[id]/duplicate.ts POST     /api/lists/:id/duplicate
  items/[id].ts         PUT/DELETE /api/items/:id
  items/[id]/toggle.ts  POST       /api/items/:id/toggle
  frequent.ts           GET/POST/DELETE /api/frequent
  categories.ts         GET        /api/categories
  upload.ts             POST       /api/upload        (R2 업로드)
  images/[[path]].ts    GET        /api/images/*      (R2 서빙)
server/               Functions 공용 모듈 (라우팅 대상 아님)
  env.ts  http.ts  db.ts
shared/types.ts       프론트/백엔드 공용 타입
migrations/           D1 마이그레이션 (0001 스키마, 0002 카테고리 시드)
src/                  React 앱 (pages / components / store / lib / hooks)
```

## 5. 데이터 모델

`lists` · `items` · `frequent_items` · `categories` — 상세는 `migrations/0001_init.sql` 참고.

- 목록 요약(물품 수 / 완료 수 / 예상 총액)은 **서버에서 집계**해 내려줍니다(`LIST_SELECT`).
- 물품 추가 시 `frequent_items` 를 UPSERT 해 '자주 구매' 칩이 자동으로 쌓입니다.

## 6. 인증 (Phase 1)

로그인 없이 `localStorage` 의 UUID(`device_id`)를 `X-Device-ID` 헤더로 보내고,
모든 쿼리에서 `user_id` 로 격리합니다. 다른 기기의 목록은 404 로 막힙니다.
→ Phase 3 에서 Cloudflare Access / JWT 로 교체할 수 있도록 헤더 한 곳(`server/http.ts:requireDeviceId`)에 모아뒀습니다.

## 7. 오프라인 동작

- 오프라인이 되면 상단에 배너가 뜨고, 변경은 `localStorage` 큐에 순서대로 쌓입니다.
- 큐에 들어가는 요청은 **멱등**하도록 설계했습니다. 체크 토글도 `/toggle`(반전) 대신
  `PUT { is_checked: true }`(절대값)로 보내 재전송이 중복돼도 상태가 뒤집히지 않습니다.
- 온라인 복귀 시 순서대로 재전송한 뒤 서버 상태로 다시 동기화합니다.
- 단, **새 목록 생성은 온라인에서만** 가능합니다(서버가 발급한 ID 가 있어야 물품을 담을 수 있어서).
  오프라인에서 추가한 물품은 ☁ 아이콘으로 '동기화 대기' 표시됩니다.

## 8. 로드맵 대비 구현 현황

| 단계 | 항목 | 상태 |
|------|------|------|
| 1 | 프로젝트/D1/R2/wrangler/Pretendard/디자인 토큰 | ✅ |
| 2 | 목록 CRUD API·홈 화면·바텀시트·라우팅·Zustand | ✅ |
| 3 | 물품 CRUD·체크 토글·스와이프 삭제·진행률·스켈레톤 | ✅ |
| 4 | 카테고리 시드/그룹화·자주 구매·가격·총액·복제 | ✅ |
| 5 | R2 업로드·이미지 압축·오프라인 큐·코드 스플리팅·CI/CD | ✅ |
| — | 커스텀 도메인 연결(5-8) | 계정 소유자 작업 |
| Phase 2+ | 템플릿·공유 링크·실시간 협업·푸시·OCR | 미착수 |
