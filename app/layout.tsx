import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "급등주 분석", description: "코스피·코스닥 급등주와 급등 이유, 위험 요소, 급등 뒤 결과를 정리합니다." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#eaeaea" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body className="min-h-dvh">{children}</body></html>;
}
