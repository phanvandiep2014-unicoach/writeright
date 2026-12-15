'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import EvalDetailView from '@/components/EvalDetailView';
import { withBase } from '@/lib/base-path';

/**
 * /so-sanh?code=… — học viên được mời nộp một bài, xem HAI bản chấm (A/B, không biết bản nào cũ/mới)
 * rồi chọn bản hữu ích hơn. Dữ liệu: /api/ab-review → bảng ab_reviews. Xem app/api/ab-review/route.ts.
 */

type Graded = { result: any; band: number | null };
type Pick = 'A' | 'B' | 'same' | '';

const wordsOf = (s: string) => (s.trim().match(/\S+/g) || []).length;
const fmt = (b: number | null) => (typeof b === 'number' ? (Number.isInteger(b) ? b.toFixed(1) : String(b)) : '—');

function Choice({ label, value, onChange }: { label: string; value: Pick; onChange: (v: Pick) => void }) {
  const opts: { v: Pick; t: string }[] = [{ v: 'A', t: 'Bản A' }, { v: 'B', t: 'Bản B' }, { v: 'same', t: 'Như nhau' }];
  return (
    <div>
      <p className="text-base text-navy-100 mb-2">{label}</p>
      <div className="flex gap-2 flex-wrap">
        {opts.map(o => (
          <button key={o.v} type="button" onClick={() => onChange(o.v)}
            className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${value === o.v
              ? 'bg-brand-500 text-navy-900 border-brand-500' : 'border-navy-600 text-navy-300 hover:border-brand-500/60'}`}>
            {o.t}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SoSanhPage() {
  const [code, setCode] = useState('');
  const [reviewer, setReviewer] = useState('');
  const [taskType, setTaskType] = useState<1 | 2>(2);
  const [taskPrompt, setTaskPrompt] = useState('');
  const [essayText, setEssayText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [id, setId] = useState<string | null>(null);
  const [A, setA] = useState<Graded | null>(null);
  const [B, setB] = useState<Graded | null>(null);
  const [tab, setTab] = useState<'A' | 'B'>('A');
  const [preferred, setPreferred] = useState<Pick>('');
  const [fairerBand, setFairerBand] = useState<Pick>('');
  const [clearerErrors, setClearerErrors] = useState<Pick>('');
  const [expectedBand, setExpectedBand] = useState('');
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('code');
    if (c) setCode(c);
  }, []);

  const wc = wordsOf(essayText);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await fetch(withBase('/api/ab-review'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, reviewer, taskType, taskPrompt, essayText }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setError(j.error || 'Không chấm được bài, vui lòng thử lại.'); return; }
      setId(j.id); setA(j.A); setB(j.B); setTab('A');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Mất kết nối. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  async function sendReview() {
    if (!preferred) { setError('Vui lòng chọn bản bạn thấy hữu ích hơn.'); return; }
    setError(''); setBusy(true);
    try {
      const res = await fetch(withBase('/api/ab-review'), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, id, preferred, fairerBand, clearerErrors, expectedBand, comment }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setError(j.error || 'Không gửi được đánh giá, vui lòng thử lại.'); return; }
      setSent(true);
    } catch {
      setError('Mất kết nối. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  const shown = tab === 'A' ? A : B;

  return (
    <div className="min-h-screen bg-navy-900 pb-16">
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/" className="app-logo-link" aria-label="WriteRight home">
            <img src={withBase('/favicon.svg')} alt="" width={30} height={30} />
            <span className="app-logo-wordmark">Write<span className="gold-foil">Right</span></span>
          </Link>
          <span style={{ flex: 1 }} />
          <span className="app-nav-link" style={{ cursor: 'default', opacity: .7 }}>So sánh hai bản chấm</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-8 space-y-6">
        {!A || !B ? (
          <form onSubmit={submit} className="rounded-2xl border border-navy-700 bg-navy-800/60 p-6 md:p-8 space-y-5">
            <div>
              <h1 className="text-white text-2xl md:text-3xl" style={{ fontFamily: 'var(--font-heading)' }}>Giúp WriteRight chấm tốt hơn</h1>
              <p className="text-navy-300 mt-2 leading-relaxed">
                Dán một bài IELTS Writing của bạn. Bài sẽ được chấm bằng hai cách khác nhau (Bản A và Bản B).
                Bạn đọc cả hai rồi cho biết bản nào giúp bạn nhiều hơn. Lượt này không trừ vào lượt chấm của bạn.
              </p>
            </div>

            {!code && (
              <label className="block">
                <span className="text-sm text-navy-300">Mã tham gia</span>
                <input value={code} onChange={e => setCode(e.target.value)} required
                  className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" />
              </label>
            )}

            <label className="block">
              <span className="text-sm text-navy-300">Tên của bạn (không bắt buộc)</span>
              <input value={reviewer} onChange={e => setReviewer(e.target.value)} maxLength={80}
                className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" />
            </label>

            <div className="flex gap-2">
              {([1, 2] as const).map(t => (
                <button key={t} type="button" onClick={() => setTaskType(t)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold border ${taskType === t
                    ? 'bg-brand-500 text-navy-900 border-brand-500' : 'border-navy-600 text-navy-300'}`}>
                  Task {t}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="text-sm text-navy-300">Đề bài{taskType === 1 ? ' (với Task 1 Academic, mô tả ngắn biểu đồ nếu có)' : ''}</span>
              <textarea value={taskPrompt} onChange={e => setTaskPrompt(e.target.value)} rows={4} required
                className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" />
            </label>

            <label className="block">
              <span className="text-sm text-navy-300">Bài viết của bạn · {wc} từ</span>
              <textarea value={essayText} onChange={e => setEssayText(e.target.value)} rows={14} required
                className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" style={{ fontFamily: 'Georgia, serif' }} />
            </label>

            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button type="submit" disabled={busy}
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-brand-500 text-navy-900 font-semibold disabled:opacity-60">
              {busy ? 'Đang chấm bằng hai cách, khoảng 2–3 phút…' : 'Chấm bằng hai cách'}
            </button>
          </form>
        ) : (
          <>
            <section className="rounded-2xl border border-navy-700 bg-navy-800/60 p-5 md:p-6">
              <p className="text-navy-300">Đọc kỹ cả hai bản, rồi cho biết ý kiến ở cuối trang.</p>
              <div className="flex gap-2 mt-4">
                {(['A', 'B'] as const).map(k => {
                  const g = k === 'A' ? A : B;
                  return (
                    <button key={k} type="button" onClick={() => setTab(k)}
                      className={`flex-1 px-4 py-3 rounded-xl border text-left transition ${tab === k
                        ? 'border-brand-500 bg-brand-500/10' : 'border-navy-600 hover:border-brand-500/50'}`}>
                      <div className="text-lg font-semibold text-white">Bản {k}</div>
                      <div className="text-sm text-navy-400">Band {fmt(g.band)}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {shown && (
              <EvalDetailView key={tab} row={{
                feedback: shown.result, overall_band: shown.band, essay_text: essayText, task_type: taskType,
              }} />
            )}

            <section className="rounded-2xl border border-brand-500/30 bg-navy-800 p-6 md:p-8 space-y-5">
              {sent ? (
                <div>
                  <h2 className="text-white text-xl font-semibold">Cảm ơn bạn!</h2>
                  <p className="text-navy-300 mt-2">Ý kiến của bạn giúp WriteRight chọn cách chấm tốt hơn cho mọi học viên.</p>
                </div>
              ) : (
                <>
                  <h2 className="text-white text-xl font-semibold">Ý kiến của bạn</h2>
                  <Choice label="Nhìn chung, bản nào giúp bạn nhiều hơn?" value={preferred} onChange={setPreferred} />
                  <Choice label="Điểm của bản nào sát với trình độ thật của bạn hơn?" value={fairerBand} onChange={setFairerBand} />
                  <Choice label="Phần sửa lỗi của bản nào dễ hiểu, dễ áp dụng hơn?" value={clearerErrors} onChange={setClearerErrors} />
                  <label className="block">
                    <span className="text-base text-navy-100">Nếu bài này đã được giáo viên chấm, hoặc bạn biết band thật của mình, ghi ở đây (không bắt buộc)</span>
                    <input value={expectedBand} onChange={e => setExpectedBand(e.target.value)} inputMode="decimal" placeholder="vd. 6.5"
                      className="mt-2 w-32 rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" />
                  </label>
                  <label className="block">
                    <span className="text-base text-navy-100">Bạn thích hoặc chưa thích điều gì ở mỗi bản? (không bắt buộc)</span>
                    <textarea value={comment} onChange={e => setComment(e.target.value)} rows={4} maxLength={2000}
                      className="mt-2 w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-white" />
                  </label>
                  {error && <p className="text-red-400 text-sm">{error}</p>}
                  <button type="button" onClick={sendReview} disabled={busy}
                    className="px-6 py-3 rounded-full bg-brand-500 text-navy-900 font-semibold disabled:opacity-60">
                    {busy ? 'Đang gửi…' : 'Gửi ý kiến'}
                  </button>
                </>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
