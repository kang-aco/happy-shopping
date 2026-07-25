import { parseVoiceItems } from '../src/lib/voice.ts';

interface Case {
  say: string;
  want: { name: string; quantity: number; unit?: string }[];
}

const cases: Case[] = [
  { say: '우유 넣어줘', want: [{ name: '우유', quantity: 1 }] },
  { say: '우유', want: [{ name: '우유', quantity: 1 }] },
  { say: '우유 좀 사야 돼', want: [{ name: '우유', quantity: 1 }] },
  { say: '계란 추가해줘', want: [{ name: '계란', quantity: 1 }] },
  { say: '휴지 담아줘.', want: [{ name: '휴지', quantity: 1 }] },
  { say: '우유를 넣어줘', want: [{ name: '우유', quantity: 1 }] },
  { say: '우유도 넣어줘', want: [{ name: '우유', quantity: 1 }] },

  // 수량 + 단위
  { say: '우유 두 개 넣어줘', want: [{ name: '우유', quantity: 2, unit: '개' }] },
  { say: '계란 한 판 사야 해', want: [{ name: '계란', quantity: 1, unit: '판' }] },
  { say: '양파 2kg 추가', want: [{ name: '양파', quantity: 2, unit: 'kg' }] },
  { say: '우유 3', want: [{ name: '우유', quantity: 3, unit: '개' }] },
  { say: '생수 2리터 넣어줘', want: [{ name: '생수', quantity: 2, unit: 'L' }] },
  { say: '라면 한봉지', want: [{ name: '라면', quantity: 1, unit: '봉지' }] },
  { say: '두부 세 팩', want: [{ name: '두부', quantity: 3, unit: '팩' }] },

  // 여러 개
  {
    say: '우유랑 계란 넣어줘',
    want: [
      { name: '우유', quantity: 1 },
      { name: '계란', quantity: 1 },
    ],
  },
  {
    say: '우유 두 개하고 양파 1kg 사야 돼',
    want: [
      { name: '우유', quantity: 2, unit: '개' },
      { name: '양파', quantity: 1, unit: 'kg' },
    ],
  },
  {
    say: '사과, 바나나, 딸기 담아줘',
    want: [
      { name: '사과', quantity: 1 },
      { name: '바나나', quantity: 1 },
      { name: '딸기', quantity: 1 },
    ],
  },

  {
    say: '미역이랑 두부 넣어줘',
    want: [
      { name: '미역', quantity: 1 },
      { name: '두부', quantity: 1 },
    ],
  },
  {
    say: '사과랑 과자 담아줘',
    want: [
      { name: '사과', quantity: 1 },
      { name: '과자', quantity: 1 },
    ],
  },

  // 수사·연결어와 헷갈리는 이름 (회귀 방지)
  { say: '오이 넣어줘', want: [{ name: '오이', quantity: 1 }] },
  { say: '사과 넣어줘', want: [{ name: '사과', quantity: 1 }] },
  { say: '과자 넣어줘', want: [{ name: '과자', quantity: 1 }] },
  { say: '고구마 사야 돼', want: [{ name: '고구마', quantity: 1 }] },
  { say: '네 번째 칸 휴지', want: [{ name: '네 번째 칸 휴지', quantity: 1 }] },
  { say: '한우 넣어줘', want: [{ name: '한우', quantity: 1 }] },
  { say: '단호박 추가해줘', want: [{ name: '단호박', quantity: 1 }] },

  // 빈 입력
  { say: '', want: [] },
  { say: '넣어줘', want: [] },
];

let pass = 0;
let fail = 0;

for (const { say, want } of cases) {
  const got = parseVoiceItems(say);
  const same =
    got.length === want.length &&
    got.every((g, i) => {
      const w = want[i];
      return g.name === w.name && g.quantity === w.quantity && (w.unit === undefined || g.unit === w.unit);
    });

  if (same) {
    pass += 1;
    console.log(`PASS  "${say}" → ${JSON.stringify(got)}`);
  } else {
    fail += 1;
    console.log(`FAIL  "${say}"\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
