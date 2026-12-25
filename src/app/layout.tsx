import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "桜水産市場 業務支援システム（試作版）",
  description: "相対取引・せり結果・引渡し・日次照合の試作版",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
