import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase-server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { consentedCsv, overview, type Person, type Row } from '@/lib/phieu-nghien-cuu';

/**
 * Kết quả phiếu đồng ý nghiên cứu - CHỈ admin.
 * GET → số đếm + người đã rút lại · GET ?csv=1 → danh sách người đang đồng ý.
 */
export const dynamic = 'force-dynamic';
const PAGE = 1000;

// user_id là UUID ngẫu nhiên nên mã băm không dò ngược được nếu không có quyền vào CSDL.
const pid = (userId: string) => 'WR-' + createHash('sha256').update('phieu-wr:' + userId).digest('hex').slice(0, 12);

export async function GET(req: Request) {
  const { data: { user } } = await (await createServerSupabase()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
  const db = createAdminSupabase();
  const { data: me } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin') return NextResponse.json({ error: 'Chỉ admin xem được' }, { status: 403 });

  // Supabase cắt ở 1000 dòng mỗi lần. Đọc thiếu một dòng rút lại là dùng nhầm bài, nên phải đọc hết.
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from('research_consents')
      .select('id, user_id, status, quote_ok, interview_ok, text_version, created_at').order('id').range(from, from + PAGE - 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }
  const people = new Map<string, Person>();
  const ids = Array.from(new Set(rows.map(r => r.user_id)));
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('profiles').select('id, email, role, lms_student_code').in('id', ids.slice(i, i + 100));
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    (data as Person[]).forEach(p => people.set(p.id, p));
  }

  if (new URL(req.url).searchParams.get('csv') === '1') {
    const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    return new Response(consentedCsv(rows, people, pid), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="dong-y-nghien-cuu-writeright-${day}.csv"`,
      },
    });
  }
  return NextResponse.json(overview(rows, people), { headers: { 'Cache-Control': 'no-store' } });
}
