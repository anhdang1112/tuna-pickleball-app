# Pickleball nhóm

App web (PWA) cho nhóm chơi pickleball: điểm danh, hàng chờ xoay vòng, ghi kết quả, rating Elo,
thống kê (số trận, thắng–thua, % thắng, chuỗi, cặp ăn ý, khắc tinh, đối đầu), chia tiền sân + mã VietQR.

Không cần build: HTML + JS thuần.

| File | Nội dung |
|---|---|
| `logic.js` | Toàn bộ luật: Elo, kiểm tra tỉ số, hàng chờ, chia đội, thống kê, chia tiền, link VietQR |
| `config.js` | Địa chỉ + khoá Supabase. Để trống = lưu trong máy |
| `store.js` | Đọc/ghi dữ liệu: localStorage hoặc Supabase (đăng nhập, nhóm, đồng bộ trực tiếp) |
| `sync.js` | Chuyển dữ liệu app ⇄ bảng Supabase, tìm dòng thay đổi |
| `app.js` | Các màn hình |
| `supabase/schema.sql` | Bảng, phân quyền, hàm tạo nhóm / link mời, realtime |
| `tests/` | Test cho `logic.js` và `sync.js` |

## Chạy thử trên máy

```
python -m http.server 8790
```
rồi mở http://localhost:8790

## Test

```
node --test tests/logic.test.js tests/sync.test.js
```

## Cách tính

- Elo: bắt đầu 900 / 1000 / 1100 theo trình (Yếu / Trung bình / Khá). Rating đội = trung bình 2 người.
  K = 32, 10 trận đầu K = 40. Thắng đậm được nhân thêm tới ×1.5 (11–2), sát nút ×1 (11–9), không nhập tỉ số ×1.
  Rating luôn được tính lại từ đầu theo thứ tự trận, nên sửa/xoá trận cũ vẫn đúng.
- Người mới ẩn khỏi bảng xếp hạng cho đến khi đủ 5 trận.
- Hàng chờ: ai ít trận nhất trong buổi lên trước, bằng nhau thì ai chờ lâu hơn (giờ đến hoặc giờ kết thúc trận gần nhất).
  4 người được chia đội sao cho chênh rating ít nhất, tránh lặp lại cặp của trận trước.
- Tiền: tổng chi phí ÷ số người có mặt, làm tròn lên 1.000đ. QR chuyển cho người book sân, nội dung `PICK dd-mm Tên`.

## Nối Supabase (dùng chung cả nhóm)

Để trống `config.js` thì app lưu trong máy. Điền vào thì app chuyển sang đăng nhập + dữ liệu chung.

1. Vào supabase.com, đăng ký, bấm **New project** (Region: Singapore). Mật khẩu database tự giữ, app không cần.
2. **SQL Editor** > New query > dán toàn bộ `supabase/schema.sql` > **Run**.
3. **Authentication > URL Configuration**: Site URL `http://localhost:8790`; Redirect URLs thêm `http://localhost:8790/**`
   (sau khi deploy thêm cả link Vercel).
4. **Project Settings > API**: copy *Project URL* và khoá *anon / publishable* vào `config.js`.
   Không dùng khoá *service_role / secret*.
5. Mở app, đăng nhập bằng email (link gửi về hộp thư), bấm **Tạo nhóm**. Người tạo là admin.
6. Tab Thành viên > **Copy link mời** > gửi Zalo. Người được mời đăng nhập rồi chọn tên mình.

Đăng nhập Google (tuỳ chọn): Authentication > Sign In / Providers > Google, cần Client ID/Secret tạo ở Google Cloud Console.
Gói free gửi được vài email đăng nhập mỗi giờ; nhóm đông nên bật Google.

Phân quyền (database tự chặn, app ẩn nút tương ứng):
- Thành viên: xem tất cả, điểm danh, ghi/sửa trận, đánh dấu đã trả, sửa tên + ngân hàng của mình.
- Admin: thêm thành viên, đặt trình độ, cấp quyền admin, xoá trận, đổi cách tính Elo.
- Chi phí buổi chơi: admin hoặc người book sân buổi đó.

## Việc tiếp theo

1. Đưa code lên GitHub, deploy Vercel.
2. Thêm: bảng điểm trực tiếp, huy hiệu, ảnh kết quả để chia sẻ, King of the court.
