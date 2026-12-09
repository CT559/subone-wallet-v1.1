# SubOne v1.1: kết quả chạy thử và đề xuất

Ngày xem xét: 09/12/2026. Repo: `CT559/subone-wallet-v1.1` (nhánh `main`, commit `ba74f65`). Bản chạy: https://subone-wallet-v11.vercel.app/

## 1. Đã kiểm tra được

| Hạng mục | Kết quả |
|---|---|
| Mã nguồn trên GitHub so với bản làm việc | Giống nhau (`src/`, hợp đồng, 91 bài kiểm thử Foundry). Repo chưa có `docs/Arc-Technologies-Used.md` và `docs/SubOne-Live-Presentation.md` |
| Trang chủ trên Vercel | Mở được (200) |
| Đường dẫn thanh toán `/pay?...` mở thẳng | Mở được (200), cấu hình `vercel.json` hoạt động |
| Client Key Passkey trong bản build | Có (đăng nhập Passkey đã được cấu hình) |
| File logo trên Vercel | Hợp lệ (PNG 1254x1254) nhưng nặng 968 KB |
| Hợp đồng `SubOneEscrow` trên explorer | **Chưa xác minh mã nguồn** |
| Bản build | Thành công. Gói JavaScript chính 2,2 MB (702 KB sau nén) |

**Chưa kiểm tra được:** đăng nhập Passkey, ký giao dịch và thanh toán thật trên bản Vercel. Các thao tác này cần trình duyệt và sinh trắc học. Bạn đã tạo ví Passkey thành công ở đó, nên bước còn lại là chạy trọn kịch bản demo.

## 2. Về logo bị trống

Ô logo trước tên "Nguyễn Đình Minh" hiển thị nền trắng vì ảnh 968 KB tải chưa xong, hoặc tải lỗi. Khi lỗi, mã cũ ẩn ảnh đi và để lại ô trắng. File ảnh hiện tại trên Vercel hợp lệ.

**Đã sửa trong bản làm việc** (cần đẩy lên GitHub để Vercel cập nhật):
- Ảnh logo giảm từ 968 KB xuống 43 KB. Biểu tượng riêng cho tiêu đề ví dài 13 KB, cắt từ logo gốc.
- Nếu ảnh chưa tải, ô hiển thị chữ "S1" trên nền gradient thay vì ô trắng.
- Thêm favicon, màu thanh trình duyệt trên điện thoại, mô tả trang và tiêu đề khi chia sẻ link.
- Bản logo gốc 1254x1254 được giữ ở `docs/assets/`.

## 3. Đề xuất, theo thứ tự ưu tiên

### Trước buổi trình bày

1. **Giảm kích thước trang.** Gói JavaScript 2,2 MB làm lần tải đầu trên điện thoại chậm. Cách làm: tải trễ các phần ít dùng (cửa sổ kết nối ví, QR, đăng ký Passkey, khôi phục) và tách thư viện thành các gói riêng. Mục tiêu dưới khoảng 1 MB cho màn hình đầu tiên.
2. **Xác minh mã nguồn hợp đồng trên explorer của Arc.** Người xem bấm vào link hợp đồng sẽ thấy "chưa xác minh", làm giảm độ tin cậy. Xác minh cho phép mọi người đọc đúng mã đã chạy.
3. **Dọn mã chết hoặc nối nó vào ứng dụng.** `InvoiceExport` (xuất hóa đơn), `ProfileSheet` và `HistoryList` có trong mã nhưng chưa được dùng. Xuất hóa đơn là tính năng hấp dẫn khi trình diễn, nên nối nó vào job đã hoàn tất sẽ hợp lý hơn xóa.
4. **Chạy demo hai lần trên Vercel bằng ví mới**, có sẵn USDC trong ví client, và chuẩn bị một đoạn video quay sẵn phòng khi mạng hoặc Passkey gặp sự cố.
5. **Cân nhắc có đẩy tài liệu trình bày lên repo công khai hay không.** `docs/SubOne-Live-Presentation.md` chứa các điểm yếu và câu trả lời chuẩn bị, nên nếu repo công khai thì giữ file đó riêng tư.

### Sản phẩm

6. **Chống lừa đảo qua link thanh toán.** Trang `/pay` nên hiển thị địa chỉ đầy đủ của người nhận và cho client xác nhận đã đối chiếu với freelancer. Về sau dùng hóa đơn có chữ ký hoặc danh sách địa chỉ đã xác minh.
7. **Đếm ngược thời gian tự release trên thẻ job**, và nhắc client trước khi hết hạn. Đây là rủi ro lớn nhất với client: để quá hạn mà không mở tranh chấp thì tiền tự về freelancer.
8. **Hướng dẫn cho client mới**: "bạn cần USDC trên Arc Testnet" kèm nút nạp. Về sau là CCTP hoặc mua bằng thẻ.
9. **Hóa đơn PDF** và thông báo qua email khi ứng dụng đóng.
10. **Rút VND một chạm** qua đối tác, khi đã có thỏa thuận.

### Kỹ thuật và bảo mật

11. **Thêm CI trên GitHub** (lint, kiểm tra kiểu, build, kiểm thử hợp đồng) để mỗi lần đẩy mã đều được kiểm tra.
12. **Kiểm thử đầu cuối bằng Playwright.** Trình duyệt Chromium có "authenticator ảo" cho WebAuthn, nên có thể kiểm thử luồng đăng ký, đăng nhập và thanh toán Passkey tự động mà không cần sinh trắc thật.
13. **Header bảo mật** trong `vercel.json`: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` cho Passkey, rồi từng bước thêm Content-Security-Policy.
14. **Nhà cung cấp RPC riêng cho môi trường thật.** RPC công khai của Arc giới hạn tốc độ và phạm vi truy vấn, nên người dùng đông sẽ gặp lỗi.
15. **Giám sát lỗi** (ví dụ Sentry) và thống kê ẩn danh, để biết bước nào người dùng bỏ ngang.
16. **Chuyển thông tin phiên Passkey khỏi `localStorage`** sang cookie httpOnly khi có máy chủ (bắt buộc cân nhắc trước mainnet).
17. **Dọn phụ thuộc không dùng** trong `package.json`: `@circle-fin/adapter-viem-v2`, `@circle-fin/app-kit`, `@circle-fin/user-controlled-wallets`, `@circle-fin/w3s-pw-web-sdk`, `clsx`, `tailwind-merge` hiện không có mã nào trong `src/` gọi tới. Gỡ chúng giảm thời gian cài và bề mặt rủi ro chuỗi cung ứng.

### Hợp đồng (trước mainnet)

18. Kiểm toán độc lập, ví đa chữ ký cho owner, tách trọng tài và ví nhận phí.
19. Hạn mức tối đa cho mỗi job và cơ chế tạm dừng khẩn cấp trong giai đoạn đầu của mainnet.
20. Cơ chế đặt cọc hoặc phạt khi mở tranh chấp sai mục đích.

### Trải nghiệm điện thoại

21. Thêm manifest ứng dụng web (PWA) để "Thêm vào màn hình chính", kiểm tra vùng an toàn trên iPhone, và thử Passkey trên Safari iOS và Chrome Android thật.
22. Kiểm tra chế độ tối ở mọi màn hình và độ tương phản chữ trên nền kính mờ.

## 4. Thứ tự đề xuất nếu còn vài ngày

1. Đẩy bản sửa logo lên GitHub, chờ Vercel build lại, kiểm tra lại logo.
2. Giảm kích thước trang (mục 1) và xác minh hợp đồng (mục 2).
3. Nối xuất hóa đơn vào job hoàn tất (mục 3), thêm đếm ngược tự release (mục 7).
4. Thêm CI và Playwright (mục 11, 12).
5. Chạy demo hai lần, quay video dự phòng (mục 4).
