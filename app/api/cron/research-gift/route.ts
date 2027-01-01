import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { GIFT_DAYS, GIFT_END, grantResearchGift } from '@/lib/qua-nghien-cuu';
import { latestPerUser, type Row } from '@/lib/phieu-nghien-cuu';

/**
 * Cron hằng ngày: cộng 3 lượt của kỳ mới cho người tham gia nghiên cứu đã nhận lần trước từ 30 ngày trở lên
 * và phiếu trên WriteRight VẪN có hiệu lực (dòng mới nhất là 'dong_y'). Phiếu trên LMS được cấp qua /sso.
 * Chạy lại hay chạy trùng vẫn an toàn: điều kiện kỳ nằm trong câu ghi (lib/qua-nghien-cuu.ts).
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET chua duoc dat' }, { status: 500 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (Date.now() >= GIFT_END) return NextResponse.json({ ok: true, ended: true });
  const admin = createAdminSupabase();
  const { data: due, error } = await admin.from('profiles').select('id')
    .lte('research_gift_at', new Date(Date.now() - GIFT_DAYS * 86_400_000).toISOString())
    .not('enrolled_override', 'is', true)
    .order('research_gift_at', { ascending: true }).limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let granted = 0;
  // Chia nhỏ để danh sách id không làm địa chỉ truy vấn quá dài.
  for (let i = 0; i < (due ?? []).length; i += 100) {
    const ids = due!.slice(i, i + 100).map(p => p.id);
    const { data: rows, error: cErr } = await admin.from('research_consents').select('id, user_id, status').in('user_id', ids);
    if (cErr) return NextResponse.json({ error: cErr.message, granted }, { status: 500 });
    const active = latestPerUser((rows ?? []) as Row[]).filter(r => r.status === 'dong_y');
    for (const r of active) if (await grantResearchGift(admin, r.user_id)) granted++;
  }
  return NextResponse.json({ ok: true, due: due?.length ?? 0, granted });
}
