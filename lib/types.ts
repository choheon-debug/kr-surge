// 급등주 자료 형태
export type Market = "코스피" | "코스닥";
export type Warn = "투자주의" | "투자경고" | "투자위험" | "단기과열" | "관리종목" | "CB 전환 물량";
export type ReasonKind = "공시" | "뉴스" | "테마" | "불명";

export type Stock = {
  code: string; name: string; market: Market; sector: string;
  price: number; change: number; rate: number;      // 등락률 %
  limit: boolean;                                   // 상한가
  tradeValue: number;                               // 거래대금 (억)
  volRatio: number;                                 // 전일 대비 거래량 증가율 %
  marketCap: number;                                // 시가총액 (억)
  themes: string[]; warns: Warn[];
  reason: { kind: ReasonKind; text: string };
  after?: { next: number | null; now: number | null };   // 지난 날짜: 다음 거래일 등락률, 오늘까지 등락률
};

export type Day = { date: string; stocks: Stock[]; live: boolean; asOf: string; mock: boolean };

export type Detail = {
  stock: Stock;
  rank: string; range52: [number, number]; foreign: number; industry: string; country: string; at: string;
  reasonText: string; reasonBadge: "호재 공시" | "뉴스" | "테마" | "이유 불명";
  disclosures: { title: string; date: string; url?: string }[];
  news: { title: string; source: string; date: string; tone: "긍정" | "부정" | "중립"; url?: string }[];
  flows: { foreign: number; inst: number; person: number } | null;   // 억
  risks: { label: string; value: string; level: "ok" | "mid" | "bad" }[];
  history: { n: number; next: number; week: number } | null;
  mock: boolean;
};

export type Bar = { t: number; o: number; h: number; l: number; c: number; v: number };
