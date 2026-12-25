# Quick Report: ghi chú làm việc với AI (LAB-2, Product A)

Ngày làm: 25–26/12/2026. Kết quả: prototype 25 màn hình chạy thật trên Vercel, đọc/ghi Supabase thật.

## 1. Công cụ và skill đã dùng

Tôi dùng Claude Code (ứng dụng desktop) với **2 session**, mỗi session một vai:

| Session | Vai trò |
|---|---|
| LAB-2 (Claude Opus 5.6) | Viết code, tạo database, thử, deploy |
| Review LAB-2 prototype | Đọc code và chạy lại test, chỉ báo lỗi, không sửa file |

- **Skill:** `tkm:takumi` (đi từ đọc tài liệu, viết code, viết test đến kiểm tra).
- **Đầu vào:** RFP, bảng phân tích và file Excel của LAB-1 (danh sách màn hình, user story, giả định).
- **Tôi quyết định:** phạm vi 25 màn hình luồng chính, giao diện tiếng Nhật, repo private, chỉ deploy sau khi đã thử ở máy, duyệt bảng vai trò nào xem được màn hình nào.
- **Kiểm tra:** Vitest và PGlite (Postgres chạy trong máy) để thử quy tắc nghiệp vụ; Playwright điều khiển trình duyệt Edge để bấm qua 25 màn hình (script chạy tạm khi kiểm tra, không nằm trong repo).
- **Đưa lên mạng:** Supabase CLI, Vercel CLI, GitHub CLI.

## 2. Chỗ AI sinh sai, cách phát hiện và sửa

| # | AI sinh sai | Cách phát hiện | Cách sửa |
|---|---|---|---|
| 1 | Đăng nhập được nhưng trang chủ và nhiều màn hình khác báo lỗi 503. Code đọc `id` trên đường dẫn, kể cả ở API không có `id`. Lúc đó 32 test vẫn đạt, vì test chỉ kiểm tra database | Chạy thật với Supabase rồi bấm từng màn hình | Sửa hàm dùng chung của API, thêm 3 test cho tầng API |
| 2 | Lệnh đổ lại dữ liệu mẫu sẽ hỏng trên Supabase vì thiếu quyền. Test không thấy vì chạy bằng quyền cao nhất | Session Review đọc code và nghi ngờ; session LAB-2 tái hiện được lỗi | Sửa quyền của hàm; cho test chạy bằng đúng quyền mà app dùng |
| 3 | Hai chức năng "gửi" và "duyệt" yêu cầu chỉnh sửa khóa dữ liệu theo thứ tự ngược nhau. Nếu chạy cùng lúc, Postgres có thể hủy một bên và người dùng nhận thông báo lỗi chung | Session Review đọc code | Cho hai chức năng khóa theo cùng thứ tự. Chưa có test tái hiện lỗi này |
| 4 | Vẫn sửa được kết quả đánh giá của lô thuộc ngày đã khóa | Session LAB-2 tự đọc lại code theo từng quy tắc | Chặn trong database, thêm test |
| 5 | Định viết phần chặn đăng nhập theo cách của Next.js bản cũ (`middleware.ts`) | Đọc tài liệu đi kèm bản Next.js đang cài | Dùng `proxy.ts` theo bản 16 |
| 6 | Lần deploy đầu thất bại vì Vercel không nhận ra đây là app Next.js | Đọc thông báo lỗi khi deploy | Khai báo framework trong `vercel.json` |
| 7 | Tài liệu không nói rằng quyền xem gần như không giới hạn theo vai trò | Session Review so code với tài liệu | Lập bảng quyền xem dựa trên LAB-1, tôi duyệt, rồi giới hạn ở menu, trang và API |
| 8 | Người không phải quản trị sửa một tài khoản không tồn tại thì nhận "không tìm thấy" thay vì bị từ chối quyền, và không có nhật ký | Session Review gọi thử API khi app đang chạy | Kiểm tra quyền trước, thêm test |
| 9 | Session Review đề nghị bỏ ghi nhật ký khi email đăng nhập không tồn tại | Session LAB-2 tra lại RFP: FR-IAM-01 yêu cầu lưu log | Giữ nguyên và ghi lý do |

## 3. Đã kiểm tra gì trên bản đang chạy

- Chưa đăng nhập: trang chuyển về màn hình đăng nhập, API trả lỗi 401.
- 25 màn hình: thao tác được từ nhận lô đến khóa ngày và duyệt chỉnh sửa. Playwright dùng 6 tài khoản (`demo`, `approver`, `admin`, `auditor`, `trade`, `suspended`), chạy ở máy và trên Vercel.
- 4 tài khoản một vai trò còn lại (`intake`, `judge`, `delivery`, `settlement`): session Review thử quyền thao tác ở máy bằng cách gọi API. Trên Vercel mới thử đăng nhập và mở dữ liệu trang chủ.
- Quyền xem: 9 tài khoản, mỗi tài khoản mở đủ 24 đường dẫn, ở máy và trên Vercel. Chỉ mở được đúng màn hình trong bảng.
- 4 yêu cầu cùng lúc chốt một lô: 5 lượt thử, lượt nào cũng chỉ 1 yêu cầu thành công, số còn lại đúng.
- **Chưa kiểm tra:** tải lớn như RFP yêu cầu (600 lô, 1.200 giao dịch/ngày).

## 4. Rút ra

Test đạt chưa có nghĩa là app chạy được: lỗi nặng nhất (số 1) chỉ lộ ra khi mở app với database thật. Nên nối database thật sớm hơn, trước khi viết hết các màn hình.
