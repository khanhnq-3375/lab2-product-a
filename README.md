# LAB-2 – Prototype Product A (chợ bán buôn thủy sản 桜水産市場)

Prototype chạy thật cho luồng chính: nhận lô → đánh giá → chốt 相対取引 hoặc ghi kết quả せり → giao hàng → đối chiếu → khóa ngày → chỉnh sửa có duyệt.

- **Link app:** https://lab2-product-a-sepia.vercel.app
- **Source code (GitHub):** https://github.com/khanhnq-3375/lab2-product-a (repo private, cần được mời mới xem được)
- **Project Supabase:** https://supabase.com/dashboard/project/zuwojnufsowemddlcvwl (tên `lab2-product-a`)
- **Công nghệ:** Next.js, Supabase (Postgres + Auth), Vercel
- **Danh sách màn hình, phần mock, phần để ngoài:** [docs/DANH-SACH-MAN-HINH.md](docs/DANH-SACH-MAN-HINH.md)
- **Quick Report:** [docs/QUICK-REPORT.md](docs/QUICK-REPORT.md)

Mọi dữ liệu trong app là dữ liệu giả.

## Tài khoản demo

Mật khẩu chung: `Lab2-C-rHQ2k2QCSJ` (dùng được tới hết LAB-6)

| Email | Dùng để thử |
|---|---|
| `demo@example.com` | Mọi thao tác hằng ngày: nhận lô, đánh giá, giao dịch, giao hàng, khóa ngày. **Nên bắt đầu bằng tài khoản này**. Không xem được chi tiết người tham gia, tài khoản và nhật ký; dùng `admin@` hoặc `auditor@` |
| `approver@example.com` | Duyệt yêu cầu chỉnh sửa, xác nhận ngoại lệ giao hàng |
| `admin@example.com` | Tài khoản, phân quyền, người tham gia, 許可/承認 |
| `auditor@example.com` | Xem nhật ký thao tác |
| `intake@`, `judge@`, `trade@`, `delivery@`, `settlement@example.com` | Mỗi tài khoản chỉ có một vai trò, để thử phân quyền |
| `suspended@example.com` | Tài khoản đang bị dừng, đăng nhập sẽ bị từ chối |

Mỗi vai trò chỉ thấy màn hình của mình; bảng đầy đủ ở [mục 5 của danh sách màn hình](docs/DANH-SACH-MAN-HINH.md).

Nhập sai mật khẩu 5 lần thì tài khoản đó bị khóa 10 phút.

## Lỗi kết nối database

Supabase bản miễn phí tự tạm dừng project khi lâu không dùng. Nếu app báo 「データベースに接続できないか、処理に失敗しました」, mở project trên Supabase, bấm **Resume project**, chờ vài phút rồi tải lại trang.

## Chạy ở máy

Cần Node.js 22 trở lên.

1. `npm install`
2. Chép `.env.example` thành `.env.local` và điền khóa lấy ở Supabase → Project Settings → API Keys.
3. `npm run dev`, rồi mở http://localhost:3000

Dựng database mới từ đầu:

1. `npx supabase link --project-ref <mã project>` rồi `npx supabase db push --remote` để tạo bảng.
2. `npm run db:seed -- --reset` để đổ dữ liệu mẫu. **Lệnh này xóa toàn bộ dữ liệu nghiệp vụ đang có** rồi đổ lại; cũng dùng khi muốn đưa demo về trạng thái ban đầu.

Kiểm tra: `npm test` (quy tắc nghiệp vụ), `npm run typecheck`, `npm run lint`.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/app/(app)` | Các màn hình |
| `src/app/api` | API route, nơi duy nhất gọi Supabase |
| `src/proxy.ts` | Chặn người chưa đăng nhập |
| `src/lib/screen-access.ts` | Bảng vai trò nào xem được màn hình nào |
| `supabase/migrations` | Bảng và hàm nghiệp vụ trong database |
| `scripts` | Dữ liệu mẫu |

Trình duyệt không gọi thẳng database. Quyền và quy tắc được kiểm tra lại trong hàm của database, nên gọi thẳng API cũng không vượt qua được.
