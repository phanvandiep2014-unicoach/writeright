// Chấm xong rồi làm gì tiếp: một lỗi đi qua bốn việc. Bản đầy đủ ở unicoach.vn/hanh-trinh (repo unicoach-bms).
const VIEC = [
  ['Viết', 'WriteRight chỉ lỗi. Bạn chọn đúng một lỗi lặp lại nhiều nhất.'],
  ['Học', 'Mở một bài ngắn trong UNICOACH LMS về đúng phần đó.'],
  ['Nói', 'Đọc to câu đã sửa trên Precisely, nghe xem miệng có còn nuốt chữ không.'],
  ['Viết lại', 'Nộp lại đoạn cũ, đặt hai bản cạnh nhau.'],
];

export default function MotLoi() {
  return (
    <section className="ml">
      <div className="ml-w">
        <h2>Chấm xong, sửa một lỗi trước đã.</h2>
        <p className="ml-d">Một bài có thể bị gạch chín chỗ. Nhiều khi chín chỗ ấy cùng một gốc, và một tuần đủ để bắt đầu sửa nó.</p>
        <ol>{VIEC.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
        <a className="kinh-toi kinh-nut" href="https://unicoach.vn/hanh-trinh?utm_source=writeright&utm_medium=home&utm_campaign=hanh_trinh_2027">Xem bảy ngày của Tí</a>
      </div>
    </section>
  );
}
