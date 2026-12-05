import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'R2 影像库 · Cloudflare Pages + Telegram Bot',
  description:
    '基于 Cloudflare Pages Functions 与 R2 对象存储的 Telegram Bot 管理员图库与文件分发下载站',
  openGraph: {
    title: 'R2 影像库 · Cloudflare Pages + Telegram Bot',
    description:
      '基于 Cloudflare Pages Functions 与 R2 对象存储的 Telegram Bot 管理员图库与文件分发下载站',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'R2 影像库 · Cloudflare Pages + Telegram Bot',
    description:
      '基于 Cloudflare Pages Functions 与 R2 对象存储的 Telegram Bot 管理员图库与文件分发下载站',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500..600&family=JetBrains+Mono:wght@400;500&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#FAFAFA] text-zinc-950 antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
