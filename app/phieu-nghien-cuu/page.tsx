import type { Metadata } from 'next';
import Link from 'next/link';
import { FORM } from '@/lib/phieu-nghien-cuu';
import { ConsentForm } from './ConsentForm';
import s from './phieu.module.css';

export const metadata: Metadata = {
  title: 'Phiếu đồng ý tham gia nghiên cứu — WriteRight',
  description: 'Mời bạn tham gia nghiên cứu về bài viết IELTS và bản viết lại bằng AI. Người tham gia được chấm miễn phí 3 bài mỗi tháng.',
  robots: { index: false, follow: false },
};

// Ai cũng đọc được, kể cả khách mới; gửi phiếu thì phải đăng nhập (ConsentForm). Thông tin nghiên cứu hiện trước, các ô chọn ở cuối trang.
export default function Page() {
  return (
    <div className={s.page}>
      <main className={s.wrap}>
        <Link href="/" className={s.back}>← Về WriteRight</Link>
        <h1 className={s.title}>{FORM.title}</h1>
        <p className={s.soft}>{FORM.study}</p>
        <ConsentForm>
          {FORM.sections.map(([h, t]) => (
            <section key={h}><h2 className={s.h2}>{h}</h2><p className={s.p}>{t}</p></section>
          ))}
        </ConsentForm>
      </main>
    </div>
  );
}
