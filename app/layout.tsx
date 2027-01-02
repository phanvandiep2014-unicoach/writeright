import type { Metadata, Viewport } from 'next';
import { Cinzel, Prata } from 'next/font/google';
import './globals.css';
import './writeright-theme.css';
import './uc-kinh.css';
import FunnelTracker from '@/components/FunnelTracker';
import { withBase } from '@/lib/base-path';
import { EB_GARAMOND_CSS } from './brand-fonts';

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
// EB Garamond được tự host (public/fonts + @font-face trong app/brand-fonts.ts) thay vì next/font/google:
// next/font phát cả subset latin-ext (113 KB) mà unicode-range của nó trùm lên chữ đ/Đ, nên MỌI trang
// tiếng Việt đều phải tải thêm file đó chỉ vì một chữ "đ". Tự host chỉ giữ latin + vietnamese (~55 KB).

export const metadata: Metadata = {
  title: 'WriteRight by UNICOACH — Luyện IELTS Writing cùng mentor AI',
  description: 'Chấm bài IELTS Writing chuẩn 4 tiêu chí, sửa lỗi chi tiết song ngữ và bài mẫu Band 9. Bắt đầu từ bạn — cùng nhau vươn tới band mục tiêu.',
  icons: {
    icon: [{ url: withBase('/favicon.svg'), type: 'image/svg+xml' }, { url: withBase('/favicon-32.png'), sizes: '32x32', type: 'image/png' }],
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
    description: 'Nhận band ước tính và góp ý theo 4 tiêu chí công khai của IELTS Writing.',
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
      className={`${cinzel.variable} ${prata.variable}`}
    >
      <head>
        <link rel="preload" href={withBase("/fonts/ebgaramond-normal-latin.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href={withBase("/fonts/ebgaramond-normal-vietnamese.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <style dangerouslySetInnerHTML={{ __html: EB_GARAMOND_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH }} />
      </head>
      <body className="min-h-screen antialiased">
        {children}
        <FunnelTracker />
      </body>
    </html>
  );
}
