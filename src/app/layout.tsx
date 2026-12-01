import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";

const zen = Zen_Maru_Gothic({
  weight: ["400", "700"],
  subsets: ["latin"],
  preload: false,
  display: "swap",
  variable: "--font-zen",
});

const APP_NAME = "ぷちぷちASMR";
const DESCRIPTION =
  "触って、鳴らして、育てる。泡、スライム、ジッパー、ウッドスープなど、20種類のASMRオブジェクトで遊ぶ小さなアプリ。";
// 共有したときの画像のURLの土台。独自ドメインにしたら NEXT_PUBLIC_SITE_URL で変える
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://asmr-touch-one.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: DESCRIPTION,
  applicationName: APP_NAME,
  openGraph: {
    title: APP_NAME,
    description: DESCRIPTION,
    siteName: APP_NAME,
    locale: "ja_JP",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: APP_NAME, description: DESCRIPTION },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#10243a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={zen.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
