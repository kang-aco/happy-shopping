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

## 2. Cloudflare 리소스

아래 리소스는 이미 생성돼 있고 `wrangler.toml` 에 연결돼 있습니다.

| 종류 | 이름 | 비고 |
|------|------|------|
| D1 | `shopping-list-db` | 프로덕션 (APAC) |
| D1 | `shopping-list-db-preview` | 프리뷰 브랜치용 |
| R2 | `shopping-list-images` | 프로덕션 |
| R2 | `shopping-list-images-preview` | 프리뷰 브랜치용 |

다른 계정에서 처음부터 세팅한다면:

```bash
npx wrangler login
npx wrangler d1 create shopping-list-db          # 출력된 database_id 를 wrangler.toml 에 반영
npx wrangler r2 bucket create shopping-list-images
npm run db:migrate:remote                        # 원격 DB에 스키마 적용
npm run pages:deploy                             # 대시보드 연동 대신 CLI 로 배포할 때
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

> 💡 저장소를 만든 직후 Pages 에 연결하면 **프로덕션 분기 목록이 비어 보입니다**(빈 저장소에는 브랜치가 없어서).
> 첫 push 이후 페이지를 새로고침하면 `main` 이 나타납니다.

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

**한계** — 식별자가 기기(브라우저)에 묶여 있어 다른 기기에서는 같은 목록이 보이지 않고,
브라우저 저장소를 지우면 접근이 끊깁니다(데이터는 D1 에 남습니다).

### 이미지 URL 정책

`<img>` 태그는 커스텀 헤더를 보낼 수 없어 이미지 경로에는 기기 인증을 걸 수 없습니다.
그래서 **키에 기기 ID 를 넣지 않고**(`items/{list_id}/{uuid}.{ext}`) 추측 불가능한 UUID 로만 만듭니다.
사진 URL 이 외부로 공유돼도 그 사진 한 장만 열릴 뿐, 목록 접근 권한으로 이어지지 않습니다.
클라이언트가 보낸 `image_key` 는 이 형식과 정확히 일치할 때만 저장합니다(`server/http.ts:cleanImageKey`).

## 7. 오프라인 동작

- 오프라인이 되면 상단에 배너가 뜨고, 변경은 `localStorage` 큐에 순서대로 쌓입니다.
- 큐에 들어가는 요청은 **멱등**하도록 설계했습니다. 체크 토글도 `/toggle`(반전) 대신
  `PUT { is_checked: true }`(절대값)로 보내 재전송이 중복돼도 상태가 뒤집히지 않습니다.
- 온라인 복귀 시 순서대로 재전송한 뒤 서버 상태로 다시 동기화합니다.
- 단, **새 목록 생성은 온라인에서만** 가능합니다(서버가 발급한 ID 가 있어야 물품을 담을 수 있어서).
  오프라인에서 추가한 물품은 ☁ 아이콘으로 '동기화 대기' 표시됩니다.

## 8. 음성으로 담기

목록 상세 하단의 🎤 를 누르고 말하면 물품이 바로 담깁니다.

```
"우유 넣어줘"                    → 우유 1개
"우유 두 개랑 계란 한 판 사야 돼"  → 우유 2개 + 계란 1판
"사과, 바나나, 딸기 담아줘"       → 3개 한 번에
```

- 브라우저 내장 **Web Speech API**(`ko-KR`)를 사용합니다. 서버·API 키·추가 비용이 없습니다.
- 명령어(`넣어줘`, `사야 돼`, `담아줘`…)와 조사는 떼어내고, 고유어 수사(한/두/세…)와
  단위(개·판·봉지·kg·리터…)를 읽어 수량으로 변환합니다 — `src/lib/voice.ts`
- 전에 담아본 물품이면 그때 쓰던 카테고리·단위를 이어받습니다.
- 지원하지 않는 브라우저에서는 🎤 버튼이 나타나지 않습니다(타이핑 입력은 그대로 동작).

파서 회귀 테스트: `npm run test:voice` (28케이스, Node 타입 스트리핑으로 실행)

> '와/과'는 연결어로 쓰지 않습니다. '사과', '과자'처럼 이름 안에 들어 있는 경우가 많아
> 물품이 잘못 쪼개지기 때문입니다. 여러 개를 말할 땐 `랑`, `하고`, 쉼표를 씁니다.

## 9. 로드맵 대비 구현 현황

| 단계 | 항목 | 상태 |
|------|------|------|
| 1 | 프로젝트/D1/R2/wrangler/Pretendard/디자인 토큰 | ✅ |
| 2 | 목록 CRUD API·홈 화면·바텀시트·라우팅·Zustand | ✅ |
| 3 | 물품 CRUD·체크 토글·스와이프 삭제·진행률·스켈레톤 | ✅ |
| 4 | 카테고리 시드/그룹화·자주 구매·가격·총액·복제 | ✅ |
| 5 | R2 업로드·이미지 압축·오프라인 큐·코드 스플리팅·CI/CD | ✅ |
| — | 커스텀 도메인 연결(5-8) | 계정 소유자 작업 |
| Phase 2+ | 템플릿·공유 링크·실시간 협업·푸시·OCR | 미착수 |
