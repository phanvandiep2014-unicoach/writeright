'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withBase } from '@/lib/base-path';

/** Lời mời đọc phiếu đồng ý nghiên cứu trên Dashboard. Chỉ mời đọc, không xin đồng ý ngay tại đây. "Để sau" = ẩn 7 ngày. */
const KEY = 'wr-phieu-nghien-cuu-de-sau';
const WEEK = 7 * 86_400_000;

export function ResearchInvite() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < WEEK) return; } catch {}
    fetch(withBase('/api/phieu-nghien-cuu'), { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null)).then(d => setShow(d?.invite === true)).catch(() => {});
  }, []);
  if (!show) return null;

  function later() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    setShow(false);
  }
  const btn = { display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '8px 16px', borderRadius: 8, fontFamily: 'var(--font-body)', fontSize: 16, fontWeight: 600, cursor: 'pointer', color: 'var(--champagne)', textDecoration: 'none' } as const;
  return (
    <section aria-label="Lời mời tham gia nghiên cứu" style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(200,161,75,.3)', borderRadius: 14, padding: '18px 20px', marginBottom: 24, fontFamily: 'var(--font-body)' }}>
      <p style={{ margin: '0 0 12px', fontSize: 17, lineHeight: 1.55, color: 'var(--ivory)' }}>
        Nhóm nghiên cứu xin phép dùng bài viết đã ẩn danh của bạn để tìm hiểu AI thay đổi giọng văn người học ra sao. Người tham gia được chấm miễn phí 3 bài mỗi tháng. Bạn đọc phiếu rồi tự quyết định, không tham gia cũng không ảnh hưởng tới việc học.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <Link href="/phieu-nghien-cuu" style={{ ...btn, border: '1px solid var(--imperial-gold)' }}>Đọc phiếu</Link>
        <button type="button" onClick={later} style={{ ...btn, background: 'none', border: '1px solid transparent' }}>Để sau</button>
      </div>
    </section>
  );
}
