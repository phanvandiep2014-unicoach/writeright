import type { Metadata } from 'next';
import Link from 'next/link';
import { FORM } from '@/lib/phieu-nghien-cuu';
import { ConsentForm } from './ConsentForm';
import s from './phieu.module.css';

export const metadata: Metadata = {
  title: 'Phiếu đồng ý tham gia nghiên cứu — WriteRight',
  robots: { index: false, follow: false },
};

// Phải đăng nhập mới vào được (middleware.ts). Thông tin nghiên cứu hiện trước, các ô chọn ở cuối trang.
export default function Page() {
  return (
    <div className={s.page}>
      <main className={s.wrap}>
        <Link href="/dashboard" className={s.back}>← Về Dashboard</Link>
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
