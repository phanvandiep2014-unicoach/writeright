import type { Metadata, Viewport } from 'next';
import { Cinzel, Prata, Montserrat } from 'next/font/google';
import './globals.css';
import './writeright-theme.css';
import FunnelTracker from '@/components/FunnelTracker';
import { withBase, BASE } from '@/lib/base-path';
import Script from 'next/script';

/* ============================================================
   Brand fonts â loaded via next/font so the @font-face rules
   are injected directly into <head>, not via a CSS @import that
   gets buried mid-stylesheet by the bundler (which made every
   brand font silently fail to load). next/font also self-hosts
   the font files, so there's no external Google Fonts request
   at all on page load.
   ============================================================ */
const cinzel = Cinzel({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-cinzel',
  display: 'swap',
});
// Prata — font tiêu đề chung của hệ thống UNICOACH. CÓ tiếng Việt, chỉ một độ đậm 400.
const prata = Prata({
  subsets: ['latin', 'vietnamese'],
  weight: ['400'],
  variable: '--font-prata',
  display: 'swap',
});
// Montserrat — font UI của Master Brand Kit 2026 (nhãn, nút, số liệu, caption). CÓ tiếng Việt.
const montserrat = Montserrat({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-montserrat',
  display: 'swap',
});
// EB Garamond được tự host (public/fonts + @font-face trong globals.css) thay vì next/font/google:
// next/font phát cả subset latin-ext (113 KB) mà unicode-range của nó trùm lên chữ đ/Đ, nên MỌI trang
// tiếng Việt đều phải tải thêm file đó chỉ vì một chữ "đ". Tự host chỉ giữ latin + vietnamese (~55 KB).

export const metadata: Metadata = {
  title: 'WriteRight by UNICOACH — Luyện IELTS Writing cùng mentor AI',
  description: 'Chấm bài IELTS Writing chuẩn 4 tiêu chí, sửa lỗi chi tiết song ngữ và bài mẫu Band 9. Bắt đầu từ bạn — cùng nhau vươn tới band mục tiêu.',
  icons: {
    icon: withBase('/favicon.svg'),
    apple: withBase('/apple-touch-icon.png'),
  },
  openGraph: {
    title: 'WriteRight by UNICOACH — AI IELTS Writing Coach',
    description: 'AI chấm Writing chuẩn IELTS: điểm 4 tiêu chí, sửa lỗi song ngữ, bài mẫu Band 9. Nâng band ngay.',
    type: 'website',
    images: [{ url: withBase('/og-image.png'), width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WriteRight — AI IELTS Writing Coach',
    description: 'Nhận phản hồi chuẩn giám khảo cho bài IELTS Writing trong vài giây.',
    images: [withBase('/og-image.png')],
  },
};

// Thanh trạng thái trên di động đổi màu theo chế độ sáng/tối.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4ECD8' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0E24' },
  ],
};

/* Chạy TRƯỚC khi trình duyệt vẽ khung hình đầu tiên: nếu người dùng đã
   chọn sáng/tối bằng tay thì gắn data-theme ngay, tránh loé trắng một
   nhịp rồi mới đổi sang tối. Không có lựa chọn nào thì để trống và CSS
   media query tự bám theo hệ điều hành. */
const NO_FLASH = `(function(){try{var m=localStorage.getItem('wr-theme');if(m==='dark'||m==='light')document.documentElement.setAttribute('data-theme',m);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${cinzel.variable} ${prata.variable} ${montserrat.variable}`}
    >
      <head>
        <link rel="preload" href={withBase("/fonts/ebgaramond-normal-latin.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href={withBase("/fonts/ebgaramond-normal-vietnamese.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH }} />
        {/* PWA: chỉ bật khi chạy dưới unicoach.vn/writeright — manifest, service worker và icon do LMS phục vụ ở gốc unicoach.vn */}
        {BASE ? <link rel="manifest" href="/manifest.json" /> : null}
        {BASE ? <meta name="apple-mobile-web-app-capable" content="yes" /> : null}
        {BASE ? <meta name="mobile-web-app-capable" content="yes" /> : null}
        {BASE ? <meta name="apple-mobile-web-app-title" content="UNICOACH" /> : null}
      </head>
      <body className="min-h-screen antialiased">
        {children}
        <FunnelTracker />
        {BASE ? <Script src="/pwa-register.js" strategy="afterInteractive" /> : null}
      </body>
    </html>
  );
}
