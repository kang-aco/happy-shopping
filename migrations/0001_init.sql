-- 쇼핑리스트 초기 스키마 (D1 / SQLite)
-- PRD 6장 데이터 모델 기준. BOOLEAN 은 SQLite 관례에 따라 INTEGER 0/1 로 저장합니다.

-- 목록 ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lists (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      TEXT    NOT NULL,                 -- device_id (Phase 1 식별자)
    name         TEXT    NOT NULL,                 -- "이번 주 장보기"
    emoji        TEXT    DEFAULT '🛒',
    total_budget INTEGER,                          -- 예산(원, optional)
    is_archived  INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- 물품 ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id    INTEGER NOT NULL,
    name       TEXT    NOT NULL,                   -- "우유"
    category   TEXT    NOT NULL DEFAULT '기타',
    quantity   INTEGER NOT NULL DEFAULT 1,
    unit       TEXT    NOT NULL DEFAULT '개',
    price      INTEGER,                            -- 예상 단가(원)
    is_checked INTEGER NOT NULL DEFAULT 0,
    memo       TEXT,
    image_key  TEXT,                               -- R2 오브젝트 키
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE
);

-- 자주 구매하는 물품 ------------------------------------------------
CREATE TABLE IF NOT EXISTS frequent_items (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   TEXT    NOT NULL,
    name      TEXT    NOT NULL,
    category  TEXT    NOT NULL DEFAULT '기타',
    unit      TEXT    NOT NULL DEFAULT '개',
    use_count INTEGER NOT NULL DEFAULT 1,
    last_used TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, name)
);

-- 카테고리 --------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    icon       TEXT,                               -- Lucide 아이콘 이름
    emoji      TEXT
);

-- 인덱스 ----------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_lists_user       ON lists(user_id, is_archived, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_list_id    ON items(list_id);
CREATE INDEX IF NOT EXISTS idx_items_category   ON items(category);
CREATE INDEX IF NOT EXISTS idx_frequent_count   ON frequent_items(user_id, use_count DESC);
