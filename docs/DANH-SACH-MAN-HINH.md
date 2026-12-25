# Danh sách màn hình bản chốt – LAB-2, Product A

LAB-1 có 46 màn hình. LAB-2 dựng **25 màn hình** của luồng chính và để lại 21 màn hình.

## 1. Màn hình đã dựng

"Thật" nghĩa là đọc/ghi Supabase qua API route.

| Mã | Màn hình | Đường dẫn | User story | Mức độ |
|---|---|---|---|---|
| SCR-01 | Đăng nhập | `/login` | US-01 (chưa có MFA) | Thật |
| SCR-03 | Danh sách tài khoản | `/accounts` | – | Thật |
| SCR-04 | Chi tiết tài khoản, phân quyền | `/accounts/[id]` | – | Thật |
| SCR-05 | Trang chủ, tình hình trong ngày | `/` | US-11 | Thật |
| SCR-06 | Danh sách người tham gia | `/participants` | US-02 | Thật |
| SCR-07 | Chi tiết, sửa người tham gia | `/participants/[id]`, `/participants/new` | US-02 | Thật |
| SCR-08 | Tư cách tham gia (許可/承認/登録) | `/participants/[id]/qualification` | US-02 | Thật |
| SCR-09 | Sắp hết hạn, đã hết hạn | `/participants/expiring` | – | Thật |
| SCR-10 | Danh sách lô | `/lots` | – | Thật |
| SCR-11 | Tiếp nhận lô | `/lots/new` | US-04 | Thật, chứng từ mock |
| SCR-12 | Nhập kết quả đánh giá | `/lots/[id]/evaluation` | US-05 | Thật |
| SCR-13 | Chi tiết và lịch sử lô | `/lots/[id]` | US-06 | Thật |
| SCR-16 | Danh sách giao dịch | `/trades` | US-10 | Thật |
| SCR-17 | Đăng ký, chốt 相対取引 | `/trades/new` | US-03, US-07 | Thật |
| SCR-18 | Chi tiết, truy vết giao dịch | `/trades/[id]` | US-10 | Thật |
| SCR-19 | Hủy giao dịch | Hộp thoại trong SCR-18 | US-08 | Thật |
| SCR-20 | Nhập, chốt kết quả せり | `/seri/new` | US-03, US-09 | Thật |
| SCR-22 | Danh sách giao hàng | `/deliveries` | US-11 | Thật |
| SCR-23 | Ghi giao hàng nhiều lần | `/deliveries/[id]` | US-11, US-12 | Thật |
| SCR-25 | Bảng đối chiếu ngày | `/settlement` | US-13 | Thật |
| SCR-26 | Khóa ngày nghiệp vụ | `/settlement/close` | US-14 | Thật |
| SCR-31 | Danh sách yêu cầu chỉnh sửa | `/corrections` | US-15 | Thật |
| SCR-32 | Tạo yêu cầu chỉnh sửa | `/corrections/new` | US-15 | Thật, chứng từ mock |
| SCR-33 | Duyệt, xem chênh lệch | `/corrections/[id]` | US-15 | Thật |
| SCR-45 | Tìm nhật ký thao tác | `/audit` | US-21 | Thật |

## 2. Phần đang mock

| Phần | Prototype đang làm | Nếu làm thật thì cần |
|---|---|---|
| Dữ liệu | Người tham gia, lô, giao dịch đều là dữ liệu giả, đổ bằng script | Dữ liệu chuyển đổi từ khách. 7 file CSV mẫu của RFP (phụ lục C.1) chưa nhận được |
| Chứng từ, ảnh đính kèm | Chỉ lưu số chứng từ dạng chữ | Kho lưu file (ví dụ Supabase Storage), giới hạn loại/dung lượng file, thời hạn lưu 7 năm/3 năm |
| Ngày nghiệp vụ | Là ngày lưu trong database, bắt đầu 2026-12-25, chỉ sang ngày mới khi bấm khóa ngày. Nhờ vậy demo không hết hạn theo thời gian | Gắn với giờ JST và lịch chợ (SCR-29) |
| Lịch chợ | Tạo sẵn các ngày, bỏ Chủ nhật. RFP chỉ ghi 6 ngày/tuần, không nói nghỉ thứ mấy | Lịch nghỉ do khách cung cấp |
| Danh mục mặt hàng | 8 mặt hàng đổ sẵn, không có màn hình sửa | SCR-15 và danh mục của khách |
| Tạo tài khoản mới | Tài khoản tạo bằng script; app chỉ đổi vai trò, dừng, mở lại | Màn hình mời người dùng và email kích hoạt |

## 3. Quy tắc theo giả định của LAB-1

RFP chưa chốt các điểm này. Prototype làm theo cột giả định trong file Excel LAB-1; khách trả lời khác thì phải sửa.

| Điểm | Prototype làm theo | Mã giả định |
|---|---|---|
| Ai chốt giao dịch | Người phụ trách giao dịch chốt trong một thao tác | QA-03 |
| Duyệt chỉnh sửa | Một cấp; người gửi không tự duyệt; không có chức năng mở khóa ngày | QA-04 |
| Giao nhiều lần | Không giới hạn số lần; phần chưa giao hiện là số còn lại; vẫn khóa ngày được | QA-05 |
| Đơn vị | Một lô một đơn vị, sai số cho phép = 0 | QA-12 |
| Hiệu lực của 卸売業者 và 買出人 | Xét thời hạn đăng ký và trạng thái tạm dừng | QB-02 |
| Ngôn ngữ | Chỉ tiếng Nhật | QB-07 |

## 4. Giới hạn riêng của prototype

RFP và LAB-1 chưa quy định đủ các điểm này, nên tôi chọn cách đơn giản để demo chạy được. Điểm nào có nguồn một phần thì ghi mã nguồn ngay trong dòng. Cần hỏi khách nếu làm thật.

- Số lượng và đơn giá chỉ nhận số nguyên, vì chưa có quy tắc làm tròn tiền giao dịch.
- Giao dịch đã có bản ghi giao hàng thì không hủy trực tiếp được, phải gửi yêu cầu chỉnh sửa.
- Không duyệt được chỉnh sửa làm số lượng thấp hơn số đã giao, vì luồng trả hàng chưa được mô tả.
- Bản ghi chênh lệch tính vào ngày nghiệp vụ đang mở lúc duyệt.
- Lô phải có kết quả đánh giá thì mới giao dịch được (theo thứ tự ở hình 11 của RFP). Trạng thái 公開 trong hình này chưa làm.
- Khóa đăng nhập: sai 5 lần thì khóa 10 phút.
- **Quyền xem:** giới hạn theo bảng ở mục 5. RFP không có bảng quyền xem, LAB-1 chỉ ghi "người dùng chính" của từng màn hình, nên đây là giả định cần khách xác nhận.
- **Mã vai trò:** các mã `ROLE-*` lấy từ RFP 02-03. RFP và LAB-1 có nhắc 承認者 (FR-CORR-02) và 内部監査 (FR-AUDIT-02) nhưng không đặt mã, nên prototype tự đặt là `APPROVER` và `AUDITOR`. Không có `ROLE-RULE-ADMIN` vì phần quy tắc/tỷ lệ để ngoài phạm vi.
- **Nhật ký đăng nhập sai** ghi cả email không tồn tại, vì FR-IAM-01 yêu cầu lưu log khi từ chối người dùng không hợp lệ. Chưa có giới hạn số lần gọi theo địa chỉ mạng; làm thật thì cần thêm.
- **Hiệu năng:** đủ cho dữ liệu demo, chưa tối ưu và chưa thử với tải của RFP (600 lô, 1.200 giao dịch/ngày).

## 5. Ai xem được màn hình nào

- **●**: LAB-1 ghi là "người dùng chính" (sheet `4_Screen`)
- **＋**: prototype thêm, LAB-1 không ghi
- Ô trống: không xem được. Màn hình bị ẩn khỏi menu; mở thẳng đường dẫn hoặc gọi thẳng API đều bị từ chối

| Màn hình | Nhận lô | Đánh giá | Giao dịch | Giao hàng | Đối chiếu | Người duyệt | Kiểm toán | Quản trị |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| SCR-05 | ● | ● | ● | ● | ● | ● | ● | ● |
| SCR-10 | ● | ● | ● | | | | | |
| SCR-11 | ● | | | | | | | |
| SCR-12 | | ● | | | | | | |
| SCR-13 | ● | ＋ | ● | | | | | |
| SCR-16 | | | ● | | ● | | ＋ | |
| SCR-18 | | | ● | | ● | | ● | |
| SCR-17, 19, 20 | | | ● | | | | | |
| SCR-22, 23 | | | | ● | | ＋ | | |
| SCR-25, 26 | | | | | ● | | | |
| SCR-31 | | | ● | | ● | ● | | |
| SCR-32 | | | ● | | ● | | | |
| SCR-33 | | | ＋ | | ＋ | ● | | |
| SCR-06, 09 | | | ● | | | | | ● |
| SCR-07, 08 | | | | | | | | ● |
| SCR-03, 04 | | | | | | | | ● |
| SCR-45 | | | | | | | ● | ● |

Lý do thêm các ô ＋:

- SCR-13: nút nhập đánh giá nằm ở màn hình này.
- SCR-16: kiểm toán cần chỗ tìm giao dịch để mở SCR-18.
- SCR-22, 23: người duyệt xác nhận ngoại lệ giao hàng tại đây (QA-05).
- SCR-33: người gửi cần xem kết quả và bổ sung khi bị yêu cầu thêm thông tin.

Chi tiết lô (SCR-13): người nhận lô và người đánh giá thấy mã, loại, số lượng, trạng thái của các giao dịch trong lô, nhưng không thấy người mua và số tiền.

Trang chủ (SCR-05): ai cũng thấy số đếm. Số tiền chỉ hiện với giao dịch và đối chiếu. Bảng chi tiết chỉ hiện với vai trò mở được màn hình tương ứng.

## 6. Để ngoài phạm vi (21 màn hình)

| Mã | Màn hình | Vì sao để lại |
|---|---|---|
| SCR-02 | MFA | Người chấm cần vào ngay bằng tài khoản demo. Làm thật: bật MFA của Supabase Auth |
| SCR-14, SCR-15 | Điều chỉnh thông tin lô, danh mục mặt hàng | Hỗ trợ, không nằm trên luồng chính |
| SCR-21 | Lịch sử せり | Đã xem được trong SCR-18 và SCR-45 |
| SCR-24, SCR-27, SCR-28 | Ngoại lệ, tranh chấp | SCR-23 có bản rút gọn: ghi ngoại lệ và người duyệt xác nhận. Quy trình xử lý tranh chấp để lại |
| SCR-29 | Lịch chợ | Dùng lịch đổ sẵn |
| SCR-30, SCR-34, SCR-35 | Thanh toán và 完納奨励金 | Chưa có tỷ lệ, ngưỡng, cách tính hạn trả (QA-06); tự đặt số sẽ gây hiểu nhầm |
| SCR-36, SCR-37, SCR-38 | Phiên bản quy tắc, tỷ lệ | Chỉ có ý nghĩa khi đã có 完納奨励金 |
| SCR-39, SCR-40, SCR-41 | Báo cáo, in, xuất dữ liệu kế toán | Đầu ra lấy từ dữ liệu của SCR-25; cách kết nối kế toán chưa chốt (QA-08) |
| SCR-42, SCR-43, SCR-44 | Thông báo | Cần dịch vụ gửi email. Trang chủ đã hiện việc tồn đọng |
| SCR-46 | Mất mạng, đồng bộ lại | Cần thiết kế riêng cho lưu tạm và xử lý xung đột |
