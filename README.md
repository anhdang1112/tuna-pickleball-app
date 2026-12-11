# Kitchen King

App web (PWA) cho nhóm chơi pickleball – https://kitchen-king-app.vercel.app (link cũ tuna-pickleball-app.vercel.app vẫn chạy)

Điểm danh, hàng chờ xoay vòng, ghi kết quả, rating Elo,
thống kê (số trận, thắng–thua, % thắng, chuỗi, cặp ăn ý, khắc tinh, đối đầu), chia tiền sân + mã VietQR, huy hiệu, chốt buổi và ảnh tổng kết để gửi nhóm.

Không cần build: HTML + JS thuần.

| File | Nội dung |
|---|---|
| `logic.js` | Toàn bộ luật: Elo, kiểm tra tỉ số, hàng chờ, chia đội, thống kê, chia tiền, link VietQR |
| `config.js` | Địa chỉ + khoá Supabase. Để trống = lưu trong máy |
| `store.js` | Đọc/ghi dữ liệu: localStorage hoặc Supabase (đăng nhập, nhóm, đồng bộ trực tiếp) |
| `sync.js` | Chuyển dữ liệu app ⇄ bảng Supabase, tìm dòng thay đổi |
| `app.js` | Các màn hình |
| `supabase/schema.sql` | Bảng, phân quyền, hàm tạo nhóm / link mời, realtime |
| `supabase/002_session_close.sql` | Chốt buổi: khoá buổi đã chốt ngay trong database |
| `supabase/003_requests_and_delete.sql` | Xin vào nhóm (admin duyệt) và xoá buổi tạo nhầm |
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

- Rating (cố định trong `PB.ELO`, không chỉnh trong app; Settings chỉ hiện cách tính): mọi người bắt đầu 1000.
  Thắng +16, thua −16 cho mỗi người trong đội; 10 trận đầu của mỗi người là ±20. Không tính đối thủ mạnh/yếu,
  không tính cách biệt tỉ số. Rating luôn được tính lại từ đầu theo thứ tự trận, nên sửa/xoá trận cũ vẫn đúng.
- Người mới ẩn khỏi bảng xếp hạng cho đến khi đủ 3 trận (`PB.ELO.hideUntil`).
- Tổng quan: chọn Tháng này / Năm nay / Tất cả, nút ‹ › để xem tháng hoặc năm trước. Với kỳ đã qua, điểm là điểm lúc cuối kỳ;
  ± luôn là số điểm tăng/giảm trong kỳ đang xem (ghi rõ "tháng này", "tháng 11/2026", "năm 2025", "tổng").
- Huy hiệu (12 loại, `PB.BADGES`) tính lại từ lịch sử trận: First Serve, Warmed Up / Grinder / Centurion (10/50/100 trận),
  On Fire / Unstoppable (thắng 3/5 trận liền), Kitchen King (nhất buổi, ≥3 trận), Flawless (thắng hết buổi),
  Donut (11–0), Dynamic Duo, Regular (10 buổi), Elite (rating ≥1200).
- Giao diện bằng tiếng Anh; tiền hiển thị dạng `620,000₫`.
- Chốt buổi: khi đã có trận, có chi phí và mọi người đã trả, admin hoặc người book sân bấm **Chốt buổi**.
  Sau đó danh sách người chơi, trận, chi phí đều khoá (database cũng chặn). Chỉ admin mở lại được.
- Nhiều nhóm: một tài khoản có thể ở nhiều nhóm (mỗi nhóm có thành viên, buổi, rating, tiền riêng). Bấm tên nhóm ở đầu trang
  (hoặc Settings > Groups) để chuyển nhóm hoặc **+ New group** (người tạo là admin). Vào nhóm người khác bằng link mời.
- Link mời không cho vào thẳng: người mở link chọn tên (hoặc tên mới) để **xin vào**; admin duyệt / từ chối ở đầu tab Members
  (tab có chấm đỏ đếm số yêu cầu).
- Thành viên: admin **Delete** được người chưa chơi trận / chưa vào buổi nào; người đã có lịch sử thì **Remove from group**
  (mất quyền vào nhóm, thành inactive, lịch sử trận và tiền giữ nguyên).
- Icon: mỗi người tự chọn icon (emoji) + màu trong form thành viên (hoặc Cá nhân > ⚙ Cài đặt > thẻ hồ sơ);
  lưu ở `members.avatar` dạng `icon|màu`. Chưa chọn thì dùng chữ cái đầu của tên.
  Emoji chia 2 nhóm Ngầu / Dễ thương (`AV_SETS`). Đã thử bộ icon 3D (Fluent) nhưng bỏ vì trông "nhựa";
  lựa chọn lưu trong lúc đó (tên file như `fox`) tự đổi về emoji tương ứng (`AV_3D`).
- Tạo buổi: **+ New session** mở form chọn ngày, sân, người đặt sân và **người chơi** (bấm theo thứ tự đến; có nút
  "Same as last session"). Không còn bước check-in; sửa danh sách ở tab Players của buổi.
  Người mới (khách giao lưu): gõ tên ở ô "New player" trong form hoặc "Someone new?" ở tab Players → thành member mới
  và vào buổi luôn (admin; online chỉ admin được thêm member).
- Khách (guest): nút **+ Guest** khi thêm người mới trong buổi, hoặc tick Guest trong form thành viên (`members.guest`).
  Khách vẫn vào hàng chờ, ghi trận, chia tiền và làm thay đổi rating người khác, nhưng không lên bảng xếp hạng,
  bục top 3, mục nổi bật hay huy hiệu. Bỏ tick là thành người chơi chính thức (giữ nguyên lịch sử).
- 4 tab: Buổi chơi · Tổng quan · Thành viên · **Cá nhân** (icon tab là avatar của người dùng). Cài đặt mở từ nút ⚙ ở
  đầu tab Cá nhân (`ui.tab = 'settings'`, tab Cá nhân vẫn sáng).
- Tab **Cá nhân** (`viewMe`): số liệu riêng của người đang đăng nhập – hạng, điểm, ± trong kỳ, T–B, % thắng, chuỗi;
  ô số liệu theo kỳ; tiền cần trả / người khác nợ (khi đặt sân, bấm để mở buổi); biểu đồ điểm; cặp ăn ý & khắc tinh;
  5 trận gần nhất kèm điểm +/−; huy hiệu. Chỉ hiện số liệu của chính người đăng nhập. Đổi nhóm bằng ô tên nhóm ở đầu mọi tab (nút ⌄ tròn + dòng
  "Chạm để đổi nhóm · n nhóm"); sau khi đổi, app mở lại đúng tab đang xem.
  Bản offline không có tài khoản nên tab này chỉ hiện lời nhắc.
  Tab **Tổng quan** chỉ còn thông tin chung của nhóm. Chọn kỳ (`periodBar`) dùng chung cho hai tab.
- Cài đặt: thẻ hồ sơ (chạm để sửa icon/ngân hàng), một danh sách nút (Cài app, Nhóm, Sao lưu, Đăng xuất; link mời nằm ở tab Thành viên, theo nhóm đang chọn),
  "Cách tính điểm" thu gọn (`<details>`). Đổi tên nhóm: chạm vào tên nhóm ở đầu trang (admin).
- Cài app: dòng "Cài app về máy" trong Cài đặt khi mở bằng trình duyệt. Chrome/Edge/Android dùng `beforeinstallprompt`;
  iPhone/iPad hiện hướng dẫn Chia sẻ > Thêm vào MH chính. Đã cài (chạy standalone) thì nút ẩn.
- Ngôn ngữ: ô chọn có cờ ở góc trên bên phải (Tiếng Việt | English), lưu ở localStorage `kk-lang`; chữ nằm trong `i18n.js`.
  Chữ mới trong app.js phải bọc `t('...')` hoặc ``L`...` `` và thêm bản dịch vào `VI` (test `tests/i18n.test.js` kiểm tra).
- Xoá buổi: cuối trang buổi có **Delete this session**. Admin xoá được mọi buổi chưa chốt (kèm trận, người, chi phí);
  thành viên khác chỉ xoá được buổi trống. Buổi đã chốt phải mở lại trước.
- Ảnh tổng kết: tab Tổng kết > **Ảnh tổng kết để gửi nhóm** > Chia sẻ (điện thoại), Copy ảnh (dán vào Messenger) hoặc Tải ảnh.
- Hàng chờ: ai ít trận nhất trong buổi lên trước, bằng nhau thì ai chờ lâu hơn (giờ đến hoặc giờ kết thúc trận gần nhất).
  4 người được chia đội sao cho chênh rating ít nhất, tránh lặp lại cặp của trận trước.
- Tiền: tổng chi phí ÷ số người có mặt, làm tròn lên 1.000đ. QR chuyển cho người book sân, nội dung `PICK dd-mm Tên`.

## Nối Supabase (dùng chung cả nhóm)

Để trống `config.js` thì app lưu trong máy. Điền vào thì app chuyển sang đăng nhập + dữ liệu chung.

1. Vào supabase.com, đăng ký, bấm **New project** (Region: Singapore). Mật khẩu database tự giữ, app không cần.
2. **SQL Editor** > New query > dán toàn bộ `supabase/schema.sql` > **Run**, rồi làm tiếp như vậy với `supabase/002_session_close.sql` và `supabase/003_requests_and_delete.sql`.
3. **Authentication > URL Configuration**: Site URL `http://localhost:8790`; Redirect URLs thêm `http://localhost:8790/**`
   (sau khi deploy thêm cả link Vercel).
4. **Project Settings > API**: copy *Project URL* và khoá *anon / publishable* vào `config.js`.
   Không dùng khoá *service_role / secret*.
5. Mở app, đăng nhập bằng email (link gửi về hộp thư), bấm **Tạo nhóm**. Người tạo là admin.
6. Tab Thành viên > **Copy link mời** > gửi Zalo. Người được mời đăng nhập, chọn tên mình, admin duyệt là vào.

Đăng nhập Google (tuỳ chọn): Authentication > Sign In / Providers > Google, cần Client ID/Secret tạo ở Google Cloud Console.
Gói free gửi được vài email đăng nhập mỗi giờ; nhóm đông nên bật Google.

Phân quyền (database tự chặn, app ẩn nút tương ứng):
- Thành viên: xem tất cả, tạo buổi + chọn người chơi, ghi/sửa trận, đánh dấu đã trả, sửa tên + ngân hàng của mình.
- Admin: thêm thành viên, đặt trình độ, cấp quyền admin, xoá trận, mở lại buổi đã chốt.
- Chi phí buổi chơi, chốt buổi: admin hoặc người book sân buổi đó.

## Deploy

Push lên `main` là Vercel tự deploy. Supabase > Authentication > URL Configuration cần có link Vercel và `http://localhost:8790/**`.
