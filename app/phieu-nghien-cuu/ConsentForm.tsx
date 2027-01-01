'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { withBase } from '@/lib/base-path';
import { FORM, LMS_FORM_URL, TEXT_VERSION, type Answer, type ChoiceKey, type FormState } from '@/lib/phieu-nghien-cuu';
import s from './phieu.module.css';

const API = withBase('/api/phieu-nghien-cuu');
const NONE: Record<ChoiceKey, boolean> = { read: false, essays: false, quote: false, interview: false };
const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const isIn = (a: Answer | null) => a?.status === 'dong_y' || a?.status === 'duoi_18';

function StatusBox({ a }: { a: Answer }) {
  const lms = <a href={LMS_FORM_URL}>trả lời phiếu trên LMS</a>;
  const [head, text] = ({
    dong_y: ['Phiếu đã có hiệu lực', <>Bạn đã đồng ý tham gia ngày {day(a.created_at)}. Bạn đổi hoặc rút lại ở cuối trang.</>],
    duoi_18: ['Phiếu chưa có hiệu lực', <>Bạn chưa đủ 18 tuổi nên cần phụ huynh xác nhận. Nếu bạn có tài khoản LMS UNICOACH, hãy {lms} để phụ huynh xác nhận tại đó. Nếu không, bài của bạn không được dùng trong nghiên cứu.</>],
    tu_choi: ['Bạn đã chọn không tham gia', <>Bài của bạn không được dùng trong nghiên cứu. Nếu đổi ý, bạn có thể trả lời lại ở cuối trang.</>],
    rut_lai: ['Phiếu đã được rút lại', <>Bài viết sẽ được gỡ khỏi nghiên cứu trong vòng 7 ngày. Nếu đổi ý, bạn có thể trả lời lại ở cuối trang.</>],
  } as Record<Answer['status'], [string, ReactNode]>)[a.status];
  return <div className={s.status} role="status"><h2 className={s.h2}>{head}</h2><p className={s.p}>{text}</p></div>;
}

export function ConsentForm({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FormState | null>(null);
  const [ticks, setTicks] = useState(NONE);
  const [adult, setAdult] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [guest, setGuest] = useState(false);

  // Ô chỉ được tích lại theo đúng câu trả lời người dùng đã gửi trước đó. Chưa trả lời thì mọi ô để trống.
  function show(d: FormState) {
    const a = d.answer;
    setState(d);
    setTicks(a && isIn(a) ? { read: true, essays: true, quote: a.quote_ok, interview: a.interview_ok } : NONE);
    setAdult(a?.status === 'dong_y' ? true : a?.status === 'duoi_18' ? false : null);
  }

  async function call(body?: object) {
    setBusy(true); setErr('');
    try {
      const r = await fetch(API, body
        ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
        : { cache: 'no-store' });
      if (r.status === 401 && !body) { setGuest(true); return; }
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Có lỗi, bạn thử lại.'); return; }
      show(d);
      if (body) window.scrollTo(0, 0);
    } catch {
      setErr('Không kết nối được. Bạn kiểm tra mạng rồi thử lại.');
    } finally { setBusy(false); }
  }
  useEffect(() => { call(); /* chỉ chạy một lần khi mở trang */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const a = state?.answer ?? null;
  const joined = isIn(a);
  return (
    <>
      {a && <StatusBox a={a} />}
      {a?.status === 'dong_y' && state?.gifted && (
        <div className={s.status}><h2 className={s.h2}>Bạn đã nhận quà cảm ơn</h2>
          <p className={s.p}>Quà đã được cộng vào tài khoản của bạn. Nếu bạn nhận lượt chấm, 3 lượt mới sẽ tự được cộng sau mỗi 30 ngày, đến hết 31/03/2027. <Link href="/evaluate">Chấm bài ngay</Link></p></div>
      )}
      {children}
      <div className={s.box}>
        <h2 className={s.h2}>{joined ? 'Lựa chọn hiện tại của bạn' : 'Lựa chọn của bạn'}</h2>
        {guest ? (
          <>
            <p className={s.p}>Bạn đăng nhập để trả lời phiếu. Chưa có tài khoản thì đăng nhập bằng Google là tạo được ngay, miễn phí.</p>
            <Link className={`btn-foil ${s.btn}`} href="/login?next=/phieu-nghien-cuu">Đăng nhập để tham gia</Link>
          </>
        ) : !state ? (
          err ? <><p className={s.err} role="alert">{err}</p><button type="button" className={s.btn} disabled={busy} onClick={() => call()}>Tải lại</button></>
            : <p className={s.p}>Đang tải…</p>
        ) : state.linked && !a ? (
          <>
            <p className={s.p}>Tài khoản của bạn đã gắn với LMS UNICOACH. Bạn trả lời một lần trên LMS là đủ cho cả WriteRight.</p>
            <a className={`btn-foil ${s.btn}`} href={LMS_FORM_URL}>Trả lời trên LMS</a>
          </>
        ) : (
          <form onSubmit={e => { e.preventDefault(); call({ join: true, version: TEXT_VERSION, ...ticks, adult }); }}>
            {FORM.choices.map((c, i) => (
              <label key={c.key} className={s.opt}>
                <input type="checkbox" checked={ticks[c.key]} onChange={e => setTicks({ ...ticks, [c.key]: e.target.checked })} />
                <span>{i + 1}. {c.text}<span className={s.tag}>{c.required ? 'Cần tích để tham gia' : 'Không bắt buộc'}</span></span>
              </label>
            ))}
            <fieldset className={s.field}>
              <legend className={s.h2}>Bạn đã đủ 18 tuổi chưa?</legend>
              {[true, false].map(v => (
                <label key={String(v)} className={s.opt}>
                  <input type="radio" name="adult" checked={adult === v} onChange={() => setAdult(v)} />
                  <span>{v ? 'Đã đủ 18 tuổi' : 'Chưa đủ 18 tuổi'}</span>
                </label>
              ))}
            </fieldset>
            <p className={s.err} role="alert">{err}</p>
            <div className={s.acts}>
              <button type="submit" className={`btn-foil ${s.btn}`} disabled={busy}>{joined ? 'Lưu thay đổi' : 'Gửi phiếu đồng ý'}</button>
              {(!a || joined) && (
                <button type="button" className={s.btn} disabled={busy} onClick={() => call({ join: false })}>{joined ? 'Rút lại đồng ý' : 'Tôi không tham gia'}</button>
              )}
            </div>
          </form>
        )}
      </div>
    </>
  );
}
