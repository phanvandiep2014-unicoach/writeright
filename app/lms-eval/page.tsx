import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import EvalDetailView from '@/components/EvalDetailView';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { verifyLmsToken } from '@/lib/unicoach';
import { withBase } from '@/lib/base-path';

// /lms-eval?id=<id bài chấm>&t=<token> — Giáo viên / quản trị viên UNICOACH LMS xem bản chấm của học viên (chỉ đọc).
// 02/12/2026 (Phan): GV và QTV cần mở được bài WriteRight của học viên từ hồ sơ học viên bên LMS.
// LMS ký token HS256 bằng UNICOACH_SSO_SECRET (khoá SSO sẵn có), hạn 10 phút, với purpose='view-eval'
// và eval = id bài chấm. Token SSO đăng nhập thường của học viên KHÔNG có purpose này nên không mở được trang.
// Token chỉ khớp đúng một bài: đổi id trên URL là bị từ chối. (Dùng query ?id= thay vì thư mục [id].)

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Bản chấm Writing · WriteRight', robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Fail({ msg }: { msg: string }) {
  return (
    <div className="min-h-screen bg-navy-900 flex items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-navy-700 bg-navy-800/60 p-6 text-center">
        <h1 className="text-white text-xl mb-2" style={{ fontFamily: 'var(--font-heading)' }}>Không mở được bản chấm</h1>
        <p className="text-navy-300 text-sm">{msg}</p>
      </div>
    </div>
  );
}

export default async function LmsEvalPage({ searchParams }: {
  searchParams: Promise<{ id?: string; t?: string }>;
}) {
  const { id = '', t } = await searchParams;
  if (!UUID.test(id)) return notFound();

  const secret = process.env.UNICOACH_SSO_SECRET;
  if (!secret) return <Fail msg="WriteRight chưa được cấu hình kết nối với UNICOACH LMS." />;
  let p: any;
  try { p = verifyLmsToken(String(t || ''), secret); }
  catch (e: any) { return <Fail msg={(e?.message || 'Link không hợp lệ.') + ' Hãy bấm mở lại từ hồ sơ học viên trên LMS.'} />; }
  if (p.purpose !== 'view-eval' || p.eval !== id) return <Fail msg="Link này không dành cho bài chấm này." />;

  let row: any = null;
  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.from('evaluations')
      .select('id,user_id,task_type,task_prompt,essay_text,word_count,overall_band,ta_band,cc_band,lr_band,gra_band,created_at,feedback')
      .eq('id', id).maybeSingle();
    if (error) console.error('[lms-eval]', error.message);
    if (data) {
      const { data: prof } = await admin.from('profiles').select('full_name,avatar_url,tier').eq('id', data.user_id).maybeSingle();
      row = { ...data, evaluation_id: data.id, sharer_name: prof?.full_name || p.name || p.sub, sharer_avatar: prof?.avatar_url || null, sharer_tier: prof?.tier || null };
    }
  } catch (e: any) { console.error('[lms-eval]', e?.message); }
  if (!row) return <Fail msg="Không tìm thấy bài chấm (có thể học viên đã xoá bài)." />;

  return (
    <div className="min-h-screen bg-navy-900">
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/" className="app-logo-link" aria-label="WriteRight home">
            <img src={withBase('/favicon.svg')} alt="" width={30} height={30} />
            <span className="app-logo-wordmark">Write<span className="gold-foil">Right</span></span>
          </Link>
          <span style={{ flex: 1 }} />
          <span className="app-nav-link" style={{ cursor: 'default', opacity: .7 }}>Bản chấm của học viên · xem từ UNICOACH LMS</span>
        </div>
      </header>
      <EvalDetailView row={row} />
    </div>
  );
}
