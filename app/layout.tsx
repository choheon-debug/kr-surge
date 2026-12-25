import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "상한가 분석", description: "코스피·코스닥 그날 상한가 종목과 이유, 위험 요소, 다음 날 결과를 정리합니다." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#eaeaea" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body className="min-h-dvh">{children}</body></html>;
}
