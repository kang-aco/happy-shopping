-- 기본 카테고리 시딩 (4-1)
INSERT OR IGNORE INTO categories (name, sort_order, icon, emoji) VALUES
    ('채소/과일',  10, 'Carrot',       '🥬'),
    ('정육/수산',  20, 'Fish',         '🥩'),
    ('유제품/계란', 30, 'Milk',         '🥚'),
    ('식료품',     40, 'ShoppingBasket', '🍚'),
    ('냉동식품',   50, 'Snowflake',    '🧊'),
    ('간식/음료',  60, 'CupSoda',      '🍪'),
    ('생활용품',   70, 'SprayCan',     '🧻'),
    ('기타',       99, 'Package',      '📦');
