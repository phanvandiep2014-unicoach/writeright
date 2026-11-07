'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase-browser';
import Link from 'next/link';
import { StreakBar } from '@/components/StreakBar';
import { EvalCard } from '@/components/EvalCard';
import { GoalRitual } from '@/components/GoalRitual';
import { WeeklyReport } from '@/components/WeeklyReport';
import { MentorNote } from '@/components/MentorNote';

type Evaluation = {
  id: string; task_type: number; task_prompt: string | null;
  word_count: number; overall_band: number;
  ta_band: number; cc_band: number; lr_band: number; gra_band: number;
  created_at: string;
};

function Crest({ size = 32 }: { size?: number }) {
  // Huy hiệu WriteRight chính thức — Master Brand Kit 2026 (hai bút lông ngỗng chéo, khiên Sapphire + nguyệt quế)
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/crest.svg" alt="WriteRight" width={size} height={Math.round(size * 1.025)} style={{ display: 'block', objectFit: 'contain' }} />
  );
}

export default function DashboardPage() {
  const supabase = createClient();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [stats, setStats] = useState({ total: 0, avg: 0, max: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = '/login?next=/dashboard'; return; }
      setUser(user);
      const { data: prof } = await supabase.from('profiles')
        .select('full_name,avatar_url,tier,public_token,role').eq('id', user.id).single();
      // `tier_expires_at` chỉ có sau khi chạy sql/annual-billing.sql —
      // thiếu cột thì select lỗi, nên thử bộ đầy đủ trước rồi lùi về 'plan'.
      let ent: any = null;
      {
        const full = await supabase.from('user_entitlements')
          .select('plan, tier_expires_at').eq('user_id', user.id).maybeSingle();
        if (full.error && /tier_expires_at/i.test(full.error.message)) {
          const basic = await supabase.from('user_entitlements')
            .select('plan').eq('user_id', user.id).maybeSingle();
          ent = basic.data;
        } else {
          ent = full.data;
        }
      }
      setProfile(prof ? { ...prof, tier: (ent?.plan ?? prof.tier), tier_expires_at: ent?.tier_expires_at ?? null } : prof);
      const { data: evs } = await supabase.from('evaluations')
        .select('id,task_type,task_prompt,word_count,overall_band,ta_band,cc_band,lr_band,gra_band,created_at')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
      const list = evs || [];
      setEvaluations(list);
      if (list.length > 0) {
        const bands = list.map(e => e.overall_band).filter(Boolean);
        setStats({
          total: list.length,
          avg: bands.length ? Math.round((bands.reduce((a, b) => a + b, 0) / bands.length) * 10) / 10 : 0,
          max: bands.length ? Math.max(...bands) : 0,
        });
      }
      setLoading(false);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  const tierLabel = profile?.tier === 'premium' ? 'Premium' : profile?.tier === 'standard' ? 'Standard' : 'Free';

  // Hạn dùng. Không có auto-renew nên người dùng PHẢI thấy ngày này —
  // nếu không họ sẽ mất quyền mà không hiểu vì sao.
  const expiresAt: Date | null = profile?.tier_expires_at ? new Date(profile.tier_expires_at) : null;
  const daysLeft = expiresAt
    ? Math.ceil((expiresAt.getTime() - Date.now()) / 86400000)
    : null;
  // Hiện bất cứ khi nào có ngày hết hạn, KHÔNG lọc theo tier hiện tại:
  // view `user_entitlements` đã hạ tier hết hạn xuống 'free', nên lọc theo
  // tier thì đúng người cần thấy lời nhắc gia hạn lại là người không thấy.
  const showExpiry = daysLeft !== null;
  const expiryUrgent = daysLeft !== null && daysLeft <= 7;
  const expiryText = expiresAt
    ? expiresAt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '';
  const tierStyle: React.CSSProperties = (profile?.tier === 'premium' || profile?.tier === 'standard')
    ? { background: 'rgba(200,161,75,.15)', border: '1px solid rgba(200,161,75,.45)', color: '#E7CE8E' }
    : { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', color: 'rgba(231,206,142,.55)' };

  return (
    <div className="min-h-screen" style={{ background: 'var(--royal-sapphire)' }}>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/" className="app-logo-link" aria-label="WriteRight home">
            <Crest size={32} />
            <span className="app-logo-wordmark hidden sm:inline">
              Write<span className="gold-foil">Right</span>
            </span>
          </Link>
          <Link href="/practice" className="app-nav-link">Luyện tập</Link>
          <Link href="/courses" className="app-nav-link">Khóa học</Link>
          <Link href="/mock" className="app-nav-link">Thi thử</Link>
          {(profile?.role === 'admin' || profile?.role === 'teacher') && (
            <Link href="/admin/courses" className="app-nav-link" style={{ fontSize: '.8rem', opacity: .7 }}>⚙ Admin</Link>
          )}
          <div style={{ flex: 1 }} />
          <Link href="/evaluate" style={{
            fontFamily: 'var(--font-body)', fontSize: '.9rem', fontWeight: 600,
            padding: '8px 18px', borderRadius: 8, textDecoration: 'none', whiteSpace: 'nowrap',
            background: 'linear-gradient(135deg,#8A6A28,#E7CE8E 40%,#C8A14B 65%,#A9863A)',
            color: '#11183A',
          }}>+ Chấm bài mới</Link>
          <button onClick={handleSignOut} className="app-nav-link"
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '.85rem' }}>
            Đăng xuất
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '40px 20px 80px' }}>
        {/* Profile */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 36 }}>
          {profile?.avatar_url
            ? <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer"
                style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(200,161,75,.5)' }} />
            : <div style={{ width: 72, height: 72, borderRadius: '50%', flexShrink: 0, background: 'rgba(200,161,75,.12)', border: '2px solid rgba(200,161,75,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-subhead)', fontSize: 28, color: '#E7CE8E' }}>
                {(profile?.full_name || user?.email || 'W').charAt(0).toUpperCase()}
              </div>
          }
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 'clamp(24px,4vw,34px)', color: '#fff', margin: '0 0 6px', lineHeight: 1.2 }}>
              {profile?.full_name || 'Dashboard'}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: '.88rem', color: 'rgba(231,206,142,.6)' }}>{user?.email}</span>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: '.75rem', fontWeight: 600, padding: '2px 10px', borderRadius: 20, letterSpacing: '.04em', ...tierStyle }}>{tierLabel}</span>
              {showExpiry && (
                <span
                  style={{
                    fontFamily: 'var(--font-body)', fontSize: '.78rem',
                    color: expiryUrgent ? '#F0B4B4' : 'rgba(231,206,142,.6)',
                  }}
                >
                  {daysLeft! > 0
                    ? `Hết hạn ${expiryText} · còn ${daysLeft} ngày`
                    : `Đã hết hạn ${expiryText}`}
                  {' · '}
                  <Link href="/pricing" style={{ color: '#E7CE8E', textDecoration: 'underline' }}>
                    Gia hạn
                  </Link>
                </span>
              )}
              {profile?.public_token && (
                <a href={`/p/${profile.public_token}`} target="_blank" rel="noopener noreferrer"
                  style={{ fontFamily: 'var(--font-body)', fontSize: '.8rem', color: 'rgba(200,161,75,.6)', textDecoration: 'none' }}>
                  Hồ sơ công khai ↗
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Lộ trình cá nhân + Khai bút */}
        <GoalRitual />

        {/* Streak */}
        <div style={{ marginBottom: 16 }}><StreakBar /></div>

        {/* Học bạ tuần */}
        <WeeklyReport />

        {/* Thư mentor khi chững band */}
        <MentorNote />

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 36 }}>
          {[
            { label: 'TỔNG BÀI CHẤM', value: stats.total || (loading ? '…' : 0) },
            { label: 'ĐIỂM TRUNG BÌNH', value: stats.avg || (loading ? '…' : '—') },
            { label: 'ĐIỂM CAO NHẤT', value: stats.max || (loading ? '…' : '—') },
          ].map(s => (
            <div key={s.label} style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(200,161,75,.18)', borderRadius: 14, padding: '22px 16px', textAlign: 'center' }}>
              <p style={{ fontFamily: 'var(--font-subhead)', fontSize: 'clamp(28px,5vw,42px)', fontWeight: 700, color: '#fff', margin: 0, lineHeight: 1 }}>{s.value}</p>
              <p style={{ fontFamily: 'var(--font-body)', fontSize: '.7rem', letterSpacing: '.12em', color: 'rgba(231,206,142,.5)', marginTop: 8 }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* History */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 style={{ fontFamily: 'var(--font-body)', fontSize: '.75rem', letterSpacing: '.14em', color: 'rgba(200,161,75,.6)', textTransform: 'uppercase', margin: 0 }}>Lịch sử chấm điểm</h2>
          {evaluations.length > 0 && <span style={{ fontFamily: 'var(--font-body)', fontSize: '.75rem', color: 'rgba(231,206,142,.35)' }}>Click vào bài để xem chi tiết</span>}
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map(i => <div key={i} style={{ height: 100, background: 'rgba(255,255,255,.04)', borderRadius: 14, border: '1px solid rgba(200,161,75,.1)' }} />)}
          </div>
        ) : evaluations.length === 0 ? (
          <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(200,161,75,.15)', borderRadius: 16, padding: '52px 24px', textAlign: 'center' }}>
            <p style={{ fontSize: 36, marginBottom: 12 }}>📝</p>
            <p style={{ fontFamily: 'var(--font-subhead)', fontSize: '1.15rem', color: '#E7CE8E', marginBottom: 8 }}>Chưa có bài chấm nào</p>
            <Link href="/evaluate" style={{ fontFamily: 'var(--font-body)', fontSize: '.9rem', color: 'rgba(200,161,75,.75)', textDecoration: 'none' }}>Chấm bài đầu tiên →</Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {evaluations.map(ev => (
              <EvalCard key={ev.id} id={ev.id} taskType={ev.task_type} taskPrompt={ev.task_prompt}
                wordCount={ev.word_count} overallBand={ev.overall_band}
                taBand={ev.ta_band} ccBand={ev.cc_band} lrBand={ev.lr_band} graBand={ev.gra_band}
                createdAt={ev.created_at} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
