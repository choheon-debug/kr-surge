// 급등주 자료 형태
export type Market = "코스피" | "코스닥";

export type Stock = {
  code: string; name: string; market: Market;
  price: number; change: number; rate: number;      // 종가(장중엔 지금 값)·전일 대비·등락률 %
  limit: boolean;                                   // 상한가 (+29.5% 이상)
  newly: boolean;                                   // 신규상장 첫날 (가격제한폭이 달라 +30%를 넘을 수 있음)
  tradeValue: number;                               // 거래대금 (억)
  volRatio: number | null;                          // 전일 대비 거래량 증가율 %
  marketCap: number;                                // 시가총액 (억)
  est?: boolean;                                    // 거래대금을 종가×거래량으로 어림한 기록
  halted: boolean;                                  // 지금 거래정지
  after?: { next: number | null; now: number | null };   // 지난 날짜: 다음 거래일 등락률, 오늘까지 등락률
};

export type Day = { date: string; stocks: Stock[]; live: boolean; asOf: string; note?: string };

export type Detail = {
  stock: Stock | null;
  name: string; market: Market; newly: boolean; halted: boolean; tradeState: string;
  facts: { cap: string; foreign: string; per: string; pbr: string; high52: number; low52: number; target: number | null };
  flows: { date: string; foreign: number; inst: number; person: number; close: number }[];
  news: { title: string; source: string; at: string; url: string; body: string }[];
  disclosures: { title: string; at: string; url: string }[];
  history: { n: number; next: number | null; week: number | null; list: { date: string; rate: number; next: number | null }[] } | null;
};

export type Bar = { t: number; o: number; h: number; l: number; c: number; v: number };
