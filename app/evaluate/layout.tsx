import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Chấm bài IELTS Writing — WriteRight by UNICOACH',
  description: 'Dán bài luận, nhận band ước tính theo 4 tiêu chí công khai của IELTS, góp ý sửa lỗi và bài mẫu. Miễn phí 1 bài mỗi tuần.',
  openGraph: {
    title: 'Chấm bài IELTS Writing — WriteRight by UNICOACH',
    description: 'AI chấm Writing chuẩn IELTS: điểm 4 tiêu chí, sửa lỗi song ngữ, bài mẫu Band 9.',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Chấm bài IELTS Writing — WriteRight',
    description: 'Nhận band ước tính và góp ý theo 4 tiêu chí công khai của IELTS Writing.',
    images: ['/og-image.png'],
  },
};

export default function EvaluateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
