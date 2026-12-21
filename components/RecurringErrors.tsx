'use client';
/**
 * Laureate — "Hồ sơ lỗi lặp lại" trên trang Progress (21/12/2026). Dữ liệu: 10 bài chấm gần nhất
 * (usePracticeData.recent), phân loại bằng lib/error-patterns.ts, không gọi AI.
 * Chưa có Laureate: thấy lỗi lặp lại nhiều nhất + lời mời; phần còn lại mờ.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { withBase } from '@/lib/base-path';
import { patternProfile, type PatternRow } from '@/lib/error-patterns';
import { track } from '@/lib/track-client';

const TREND: Record<string, [string, string]> = {
  down: ['▼ Đang giảm', 'text-emerald-300 border-emerald-700/60'],
  up: ['▲ Đang tăng', 'text-rose-300 border-rose-700/60'],
  flat: ['= Chưa đổi', 'text-navy-300 border-navy-600'],
  new: ['Mới có ít bài', 'text-navy-400 border-navy-700'],
};

export default function RecurringErrors({ rows }: { rows: PatternRow[] }) {
  const [info, setInfo] = useState<{ laureate: boolean; enrolled: boolean } | null>(null);
  useEffect(() => {
    fetch(withBase('/api/evaluate/paragraph')).then(r => (r.ok ? r.json() : null)).then(setInfo).catch(() => setInfo(null));
  }, []);
  const { stats, essays } = useMemo(() => patternProfile(rows), [rows]);
  if (!info || !essays || !stats.length) return null;

  const top = stats.slice(0, 5);
  const per = (n: number, e: number) => (e ? (n / e).toFixed(1).replace('.0', '') : '0');
  const Item = ({ s, i }: { s: (typeof top)[number]; i: number }) => (
    <li className="border border-navy-700 rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-mono text-navy-400">#{i + 1}</span>
        <span className="text-base font-semibold text-white">{s.label}</span>
        <span className={'text-xs px-2 py-0.5 rounded-full border ' + TREND[s.trend][1]}>{TREND[s.trend][0]}</span>
        <span className="text-xs text-navy-400 ml-auto">
          {s.trend === 'new' ? `${s.count} lỗi trong ${s.recentEssays} bài` : `${per(s.recent, s.recentEssays)} lỗi/bài gần đây · trước đó ${per(s.older, s.olderEssays)}`}
        </span>
      </div>
      <p className="text-sm text-navy-200 mt-2">{s.hint}</p>
      {s.examples.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm" style={{ fontFamily: 'Georgia, serif' }}>
          {s.examples.map((x, j) => <li key={j}><s className="text-rose-300">{x.original}</s> → <span className="text-emerald-300">{x.corrected}</span></li>)}
        </ul>
      )}
    </li>
  );

  return (
    <section className="bg-navy-800 border border-brand-500/30 rounded-2xl p-5">
      <h2 className="text-xs font-mono uppercase tracking-wider text-brand-400 mb-1">Hồ sơ lỗi lặp lại · Laureate</h2>
      <p className="text-sm text-navy-300 mb-4">Lỗi cụ thể bạn hay lặp lại trong {essays} bài gần nhất, so 5 bài mới nhất với 5 bài trước đó.</p>
      {info.laureate ? (
        <>
          <ol className="space-y-3">{top.map((s, i) => <Item key={s.id} s={s} i={i} />)}</ol>
          <Link href="/practice/mistakes" className="inline-block mt-4 text-sm text-brand-400 underline">Luyện lại chính các lỗi này →</Link>
        </>
      ) : (
        <>
          <ol className="space-y-3"><Item s={top[0]} i={0} /></ol>
          {top.length > 1 && (
            <div className="relative mt-3">
              <ol aria-hidden className="space-y-3" style={{ filter: 'blur(6px)', pointerEvents: 'none', userSelect: 'none' }}>
                {top.slice(1, 3).map((s, i) => <Item key={s.id} s={s} i={i + 1} />)}
              </ol>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center p-4">
                <p className="text-white font-semibold">Còn {top.length - 1} lỗi lặp lại khác, kèm xu hướng và ví dụ từ bài của bạn</p>
                <a className="btn-royal" style={{ minHeight: 44 }} href={withBase('/pricing?plan=' + (info.enrolled ? 'laureate_hv' : 'laureate_monthly'))}
                  onClick={() => track('checkout_click', '/practice/progress')}>
                  {info.enrolled ? 'Lên Laureate 99.000đ/tháng' : 'Xem gói Laureate'}
                </a>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
