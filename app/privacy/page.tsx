import Link from 'next/link';

export const metadata = {
  title: 'Chính sách bảo mật — WriteRight',
};

export default function PrivacyPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'var(--kinh-toi)', WebkitBackdropFilter: 'var(--kinh-mo)', backdropFilter: 'var(--kinh-mo)', boxShadow: 'var(--kinh-mep-toi)',
        borderBottom: '1px solid rgba(200,161,75,.25)'
      }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link href="/" style={{ fontFamily: 'var(--font-wordmark)', fontWeight: 900, fontSize: 18, color: 'var(--champagne)', textDecoration: 'none' }}>
            Write<span style={{ color: 'var(--imperial-gold)' }}>Right</span>
          </Link>
          <Link href="/" style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: '#9c8657', textDecoration: 'none' }}>← Trang chủ</Link>
        </div>
      </header>

      <main style={{ maxWidth: '720px', margin: '0 auto', padding: '60px 20px 80px' }}>
        <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 28, color: 'var(--ivory)', marginBottom: 8 }}>
          Chính sách bảo mật
        </h1>
        <p style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: '#9c8657', marginBottom: 40 }}>
          Cập nhật lần cuối: 01/01/2027
        </p>

        <div style={{ fontFamily: 'var(--font-body)', fontSize: 16, color: '#cdbb8e', lineHeight: 1.8, display: 'flex', flexDirection: 'column', gap: 32 }}>

          <p>Đơn vị chịu trách nhiệm: Hộ kinh doanh UNICOACH, Số 8, Ngõ Nhà Thờ, Thôn 3, Xã Hòa Lạc, Hà Nội. Email: <a href="mailto:cs@unicoach.vn" style={{ color: 'var(--imperial-gold)', textDecoration: 'none' }}>cs@unicoach.vn</a>.</p>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>1. Thông tin chúng tôi thu thập</h2>
            <p style={{ marginBottom: 10 }}>Khi bạn sử dụng WriteRight, chúng tôi thu thập các thông tin sau:</p>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li><strong style={{ color: 'var(--ivory)' }}>Thông tin tài khoản:</strong> Tên, địa chỉ email và ảnh đại diện từ tài khoản Google của bạn khi bạn đăng nhập bằng Google OAuth.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Nội dung bài luận:</strong> Bài viết IELTS và ảnh bài viết tay bạn nộp để chấm điểm. Nội dung này được gửi đến Claude AI (Anthropic) để xử lý. Nội dung bài viết được lưu cùng kết quả chấm trong tài khoản của bạn để bạn xem lại.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Kết quả chấm bài:</strong> Điểm band, nhận xét và lịch sử chấm bài được lưu trong cơ sở dữ liệu Supabase để hiển thị trong Dashboard của bạn.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Dữ liệu sử dụng:</strong> Số lượt chấm bài trong tuần để kiểm soát giới hạn gói Miễn phí.</li>
            </ul>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>2. Cách chúng tôi sử dụng thông tin</h2>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Cung cấp dịch vụ chấm bài IELTS Writing tự động.</li>
              <li>Hiển thị lịch sử chấm bài và tiến bộ trong Dashboard cá nhân.</li>
              <li>Xác minh tư cách thành viên và quản lý giới hạn lượt chấm theo gói.</li>
              <li>Xử lý thanh toán và kích hoạt gói Scholar / Laureate.</li>
              <li>Gửi email về gói học và việc luyện viết. Email tư vấn sau khi chấm bài chỉ gửi khi bạn đã đồng ý. Khi đó, tên, email và band của bạn được chuyển sang hệ thống học tập UNICOACH LMS để tư vấn.</li>
              <li>Làm bài mẫu cho người học khác: chỉ dùng bài của người đã đồng ý riêng cho việc này, sau khi bỏ thông tin nhận dạng.</li>
              <li>Nghiên cứu khoa học: chỉ dùng bài viết đã ẩn danh của người đã gửi <Link href="/phieu-nghien-cuu" style={{ color: 'var(--imperial-gold)' }}>phiếu đồng ý nghiên cứu</Link>.</li>
            </ul>
            <p style={{ marginTop: 12 }}>Chúng tôi <strong style={{ color: 'var(--ivory)' }}>không</strong> bán thông tin của bạn cho bên thứ ba. Chúng tôi <strong style={{ color: 'var(--ivory)' }}>không</strong> sử dụng bài luận của bạn để huấn luyện AI.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>3. Bên thứ ba</h2>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li><strong style={{ color: 'var(--ivory)' }}>Google OAuth:</strong> Xác thực danh tính. Chúng tôi chỉ nhận email, tên và ảnh đại diện — không nhận quyền truy cập vào tài khoản Google khác của bạn.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Anthropic Claude API:</strong> Xử lý và chấm bài luận. Bài viết và ảnh bài viết tay được gửi tới máy chủ của Anthropic ở nước ngoài. Theo chính sách Anthropic công bố, dữ liệu gửi qua API thường được xóa trong vòng 30 ngày, trừ một số trường hợp như vi phạm quy định sử dụng hoặc luật yêu cầu giữ lâu hơn.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Supabase:</strong> Lưu trữ dữ liệu tài khoản, bài viết và lịch sử chấm bài. Máy chủ đặt tại Singapore.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Vercel:</strong> Chạy trang web và máy chủ xử lý của WriteRight.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>UNICOACH LMS:</strong> Hệ thống học tập của UNICOACH. WriteRight dùng email hoặc mã học viên để kiểm tra bạn có đang học tại UNICOACH không, và gửi kết quả chấm về hồ sơ học tập nếu tài khoản của bạn đã liên kết. Với tài khoản chưa liên kết, LMS chỉ nhận số liệu chấm bài (band, số từ, loại bài), không kèm tên hay email.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>Dịch vụ email:</strong> Chuyển thư từ hộp thư tên miền unicoach.vn tới địa chỉ email của bạn.</li>
              <li><strong style={{ color: 'var(--ivory)' }}>PayOS:</strong> Xử lý thanh toán. Thông tin thẻ không đi qua máy chủ của chúng tôi.</li>
            </ul>
            <p style={{ marginTop: 12 }}>Như vậy, một phần dữ liệu của bạn được lưu và xử lý ngoài Việt Nam. Bạn không nên ghi tên thật, số điện thoại hay địa chỉ vào bài viết.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>4. Bảo mật dữ liệu</h2>
            <p>Dữ liệu của bạn được bảo vệ bằng mã hóa HTTPS trong quá trình truyền tải. Truy cập vào cơ sở dữ liệu được kiểm soát bằng chính sách Row-Level Security (RLS) của Supabase — mỗi người dùng chỉ thấy dữ liệu của chính mình.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>5. Quyền của bạn</h2>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Yêu cầu xóa tài khoản và toàn bộ dữ liệu liên quan.</li>
              <li>Hỏi chúng tôi đang giữ dữ liệu gì về bạn, xin một bản sao và yêu cầu sửa thông tin sai.</li>
              <li>Ngừng nhận email nhắc học và email tư vấn bằng link hủy ở cuối thư.</li>
              <li>Rút lại sự đồng ý tham gia nghiên cứu bất cứ lúc nào tại <Link href="/phieu-nghien-cuu" style={{ color: 'var(--imperial-gold)' }}>phiếu đồng ý nghiên cứu</Link>.</li>
              <li>Rút lại các đồng ý khác bằng cách gửi email cho chúng tôi, không cần xóa tài khoản.</li>
            </ul>
            <p style={{ marginTop: 12 }}>Để thực hiện các quyền trên, liên hệ: <a href="mailto:cs@unicoach.vn" style={{ color: 'var(--imperial-gold)', textDecoration: 'none' }}>cs@unicoach.vn</a></p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>6. Cookie</h2>
            <p>Chúng tôi sử dụng cookie phiên làm việc (session cookie) cần thiết cho đăng nhập và xác thực, và một cookie đo lường nguồn truy cập (<code>wr_ft</code>, 30 ngày) được mô tả ở mục 7. Chúng tôi không sử dụng cookie quảng cáo hay công cụ theo dõi của bên thứ ba.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>7. Đo lường truy cập và nguồn giới thiệu</h2>
            <p style={{ marginBottom: 10 }}>Để biết người học biết đến WriteRight qua kênh nào và cải thiện trải nghiệm, chúng tôi ghi nhận các sự kiện truy cập cơ bản: trang bạn xem (trang chủ, chấm bài, đăng nhập, bảng giá, thi thử), việc bạn bấm nộp bài và việc bạn đăng ký tài khoản.</p>
            <p style={{ marginBottom: 10 }}>Khi bạn đến từ một đường link có thẻ UTM hoặc mã giới thiệu, chúng tôi lưu thông tin nguồn đó cùng một mã ngẫu nhiên trong bộ nhớ trình duyệt và cookie trong 30 ngày. Khi bạn đăng ký tài khoản, nguồn truy cập này được gắn với tài khoản của bạn để chúng tôi biết lượt đăng ký đến từ kênh nào (và, khi chương trình giới thiệu được triển khai, để ghi nhận đúng người giới thiệu).</p>
            <p style={{ marginBottom: 10 }}>Chúng tôi không lưu địa chỉ IP, họ tên hay nội dung bài viết của bạn trong dữ liệu đo lường này, không dùng công cụ phân tích của bên thứ ba cho mục đích này và không bán dữ liệu này.</p>
            <p>Bạn có thể xóa cookie và dữ liệu trang trong trình duyệt bất kỳ lúc nào. Để hỏi hoặc yêu cầu xóa dữ liệu gắn với tài khoản của mình, hãy liên hệ <a href="mailto:cs@unicoach.vn" style={{ color: 'var(--imperial-gold)', textDecoration: 'none' }}>cs@unicoach.vn</a>.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>8. Người học chưa đủ 16 tuổi</h2>
            <p>Phụ huynh hãy đọc trang này cùng con và đồng ý trước khi con đăng ký. Phụ huynh có thể yêu cầu xem, sửa hoặc xóa dữ liệu của con theo cách ở mục 5.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 400, fontSize: 18, color: 'var(--ivory)', marginBottom: 12 }}>9. Liên hệ</h2>
            <p>Mọi câu hỏi về chính sách bảo mật, vui lòng liên hệ:<br />
              <a href="mailto:cs@unicoach.vn" style={{ color: 'var(--imperial-gold)', textDecoration: 'none' }}>cs@unicoach.vn</a>
            </p>
          </section>
        </div>
      </main>

      <footer style={{ background: 'var(--royal-sapphire)', padding: '30px 20px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginBottom: 10 }}>
          <Link href="/privacy" style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: '#9c8657', textDecoration: 'none' }}>Chính sách bảo mật</Link>
          <Link href="/terms" style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: '#9c8657', textDecoration: 'none' }}>Điều khoản dịch vụ</Link>
        </div>
        <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: '#5a4a3a' }}>© 2026 WriteRight · UNICOACH</div>
      </footer>
    </div>
  );
}
