/**
 * 음성 발화를 물품 목록으로 바꾸는 파서.
 *
 * "우유 넣어줘"                     → [{ name: '우유', quantity: 1 }]
 * "우유 두 개랑 계란 한 판 사야 돼"  → [{ name: '우유', quantity: 2, unit: '개' },
 *                                    { name: '계란', quantity: 1, unit: '판' }]
 *
 * 음성인식 결과에는 문장 부호가 거의 없고 조사가 붙어 오기 때문에,
 * 뒤에 붙는 명령어(넣어줘/사야 돼…)와 조사를 떼어내는 것이 핵심입니다.
 */

export interface ParsedVoiceItem {
  name: string;
  quantity: number;
  unit?: string;
}

/** 발화 끝에 붙는 명령 표현 — 여러 번 겹칠 수 있어 반복 적용합니다. */
const COMMAND_TAIL =
  /\s*(좀|더)?\s*(사야\s*(돼|해|겠어|한다)|사와야\s*(돼|해)|사\s*와|사자|사줘|살게|사야지|필요해|필요함|넣어\s*줘|넣어|넣자|넣어야\s*(돼|해)|추가해\s*줘|추가해|추가|담아\s*줘|담아|담자|적어\s*줘|적어|메모해\s*줘|메모|기억해\s*줘|등록해\s*줘|주문해\s*줘|장바구니에?)\s*[.!?]*$/;

/**
 * 여러 물품을 잇는 표현.
 * '와/과'는 '사과', '과자'처럼 이름 안에 들어 있는 경우가 많아 아예 쓰지 않고,
 * '랑/이랑/하고'도 뒤에 공백이 올 때만 연결어로 봅니다.
 */
const SEPARATOR = /\s*,\s*|\s+그리고\s+|(?:이랑|랑|하고)\s+/;

/** 앞머리에 붙는 군더더기 */
const LEADING_NOISE = /^\s*(그리고|또|음+|어+|아|그|저)\s+/;

/** 이름 끝에 남는 조사 — '오이'의 '이'처럼 이름 일부일 수 있는 조사(이/가)는 제외합니다. */
const TRAILING_PARTICLE = /(를|을|은|는|도|만)$/;

/**
 * 고유어 수사만 인식합니다.
 * 한자어 수사(일·이·삼·사·오…)는 '오이', '사과' 같은 이름과 충돌해서 제외했습니다.
 */
const KOREAN_NUMBERS: Record<string, number> = {
  한: 1,
  하나: 1,
  두: 2,
  둘: 2,
  세: 3,
  셋: 3,
  네: 4,
  넷: 4,
  다섯: 5,
  여섯: 6,
  일곱: 7,
  여덟: 8,
  아홉: 9,
  열: 10,
};

/** 인식된 단위 표기를 앱의 단위 목록으로 맞춥니다. */
const UNIT_ALIASES: Record<string, string> = {
  개: '개',
  봉: '봉지',
  봉지: '봉지',
  팩: '팩',
  곽: '팩',
  병: '병',
  판: '판',
  통: '통',
  장: '장',
  박스: '박스',
  상자: '박스',
  단: '단',
  kg: 'kg',
  킬로: 'kg',
  킬로그램: 'kg',
  키로: 'kg',
  g: 'g',
  그램: 'g',
  l: 'L',
  리터: 'L',
  ml: 'ml',
  밀리리터: 'ml',
};

const NUMBER_WORDS = Object.keys(KOREAN_NUMBERS).sort((a, b) => b.length - a.length).join('|');
const UNIT_WORDS = Object.keys(UNIT_ALIASES).sort((a, b) => b.length - a.length).join('|');

/**
 * 수량 추출 패턴. 이름과 수사가 붙어 있으면 반드시 단위가 뒤따라야 인정합니다.
 * 그래야 '오이', '사과' 같은 이름이 수사로 잘못 쪼개지지 않습니다.
 */
const QUANTITY_PATTERNS: RegExp[] = [
  // "우유 두 개", "양파 2 kg", "우유 2"  ← 이름과 수량 사이에 공백
  new RegExp(`^(.+?)\\s+(\\d+|${NUMBER_WORDS})\\s*(${UNIT_WORDS})?$`, 'i'),
  // "양파2kg", "우유2개"  ← 붙어 있으면 단위 필수
  new RegExp(`^(.+?)\\s*(\\d+)\\s*(${UNIT_WORDS})$`, 'i'),
  // "계란한판", "우유한병"  ← 붙어 있으면 단위 필수
  new RegExp(`^(.+?)(${NUMBER_WORDS})\\s*(${UNIT_WORDS})$`, 'i'),
];

const MAX_ITEMS = 10;

function stripCommandTail(text: string): string {
  let result = text.trim().replace(/[.!?]+$/, '');
  for (let i = 0; i < 3; i += 1) {
    const next = result.replace(COMMAND_TAIL, '').trim();
    if (next === result) break;
    result = next;
  }
  return result;
}

function toQuantity(raw: string): number {
  const digits = Number(raw);
  if (Number.isFinite(digits)) return Math.min(9999, Math.max(1, Math.round(digits)));
  return KOREAN_NUMBERS[raw] ?? 1;
}

function toUnit(raw: string | undefined): string {
  if (!raw) return '개';
  return UNIT_ALIASES[raw] ?? UNIT_ALIASES[raw.toLowerCase()] ?? '개';
}

function cleanName(raw: string): string {
  return raw.replace(LEADING_NOISE, '').replace(TRAILING_PARTICLE, '').trim().slice(0, 60);
}

function parseChunk(chunk: string): ParsedVoiceItem | null {
  const text = stripCommandTail(chunk);
  if (!text) return null;

  for (const pattern of QUANTITY_PATTERNS) {
    const matched = pattern.exec(text);
    if (!matched) continue;
    const name = cleanName(matched[1]);
    if (!name) continue;
    return { name, quantity: toQuantity(matched[2]), unit: toUnit(matched[3]) };
  }

  const name = cleanName(text);
  return name ? { name, quantity: 1 } : null;
}

/**
 * 발화 한 문장을 물품 배열로 변환합니다.
 * 알아들을 수 없으면 빈 배열을 돌려줍니다(호출부에서 안내 문구를 띄웁니다).
 */
export function parseVoiceItems(transcript: string): ParsedVoiceItem[] {
  if (!transcript?.trim()) return [];

  const sentence = stripCommandTail(transcript);
  if (!sentence) return [];

  return sentence
    .split(SEPARATOR)
    .map(parseChunk)
    .filter((item): item is ParsedVoiceItem => item !== null)
    .slice(0, MAX_ITEMS);
}

/* ── 음성인식 지원 여부 ───────────────────────────────────────── */

export interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const isSpeechSupported = (): boolean => getSpeechRecognition() !== null;
