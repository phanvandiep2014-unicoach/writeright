import type { CSSProperties } from 'react';

// Cổng sang UNICOACH LMS (khóa học, bài giao, thi thử 4 kỹ năng).
// Đổi địa chỉ bằng NEXT_PUBLIC_UNICOACH_LMS_URL lúc build — cùng biến /login đang dùng cho SSO.
// Mở tab mới để học viên đang viết dở bài trên WriteRight không mất bài.
export const LMS_URL = (process.env.NEXT_PUBLIC_UNICOACH_LMS_URL || 'https://lms.unicoach.vn').replace(/\/+$/, '');
export const LMS_APP_URL = `${LMS_URL}/app`;

export default function LmsGateLink({
  className = 'app-nav-link',
  style,
  label = 'LMS ↗',
}: { className?: string; style?: CSSProperties; label?: string }) {
  return (
    <a
      href={LMS_APP_URL}
      target="_blank"
      rel="noopener"
      className={className}
      style={style}
      title="Vào UNICOACH LMS — khóa học, bài được giao, thi thử 4 kỹ năng"
    >
      {label}
    </a>
  );
}
