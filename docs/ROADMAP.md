# SubOne — Lộ trình

## Đã hoàn thành (testnet)

- Đăng nhập Passkey (ví thông minh Circle, phí được tài trợ) và ví trình duyệt
- Cụm từ khôi phục 12 từ cho ví Passkey
- Link thanh toán và trang thanh toán cho client
- Escrow: tạo job, hoàn thành, release, tự release, tranh chấp, hoàn tiền, giải quyết tranh chấp quá hạn 60 ngày
- Rút tiền chờ xử lý (claim) khi một khoản không chuyển thẳng được
- Thông báo thời gian thực qua WebSocket của Arc (client thanh toán, hoàn thành, release, tranh chấp), tự chuyển sang hỏi định kỳ khi không có WebSocket
- Lịch sử giao dịch, tiếng Việt / tiếng Anh, chế độ sáng / tối
- Đếm ngược tự release và cảnh báo cho client; xuất hóa đơn cho job đã release
- Trang thanh toán hiển thị địa chỉ đầy đủ và yêu cầu client xác nhận đã đối chiếu
- Mã nguồn hợp đồng đã xác minh trên ArcScan
- Giảm kích thước tải đầu (tách mã theo trang), header bảo mật, CI GitHub (lint, build, test hợp đồng)
- 91 test Foundry cho contract, rà soát nội bộ và phân tích tĩnh

## Trước khi lên mainnet (bắt buộc)

- [ ] Kiểm toán độc lập cho `SubOneEscrow`
- [ ] Chuyển owner sang ví đa chữ ký (ví dụ 2/3), tách riêng arbiter và feeRecipient
- [ ] Client Key mainnet (`LIVE_CLIENT_KEY:`) và chính sách Gas Station trên Circle Console
- [ ] Đổi kết nối Circle sang đường dẫn mainnet (`/arc`) và contract mainnet; deploy contract từ ví của bạn
- [ ] Thử nghiệm nội bộ với số tiền nhỏ, có hạn mức tối đa cho mỗi job
- [ ] Rà soát pháp lý (giấy phép, KYC/AML, thuế) cho thị trường mục tiêu
- [ ] Giám sát giao dịch và cảnh báo (indexer, thông báo khi có tranh chấp)

## Tiếp theo

- Rút VND một chạm qua API MIMO (hiện chỉ có hướng dẫn)
- Thông báo khi ứng dụng đang đóng (email hoặc đẩy)
- Nạp USDC từ chain khác vào Arc ngay trên trang thanh toán (CCTP), mua USDC bằng thẻ (Onramp)
- Hóa đơn PDF có chữ ký số, xuất báo cáo thuế
- Gỡ passkey cũ khỏi ví khi nghi ngờ bị lộ
- Ứng dụng di động (PWA hoặc bọc bằng Capacitor)
- Escrow đa tiền tệ (EURC), hội đồng trọng tài, điểm uy tín
- Kiểm thử tự động giao diện (Playwright) cho luồng thanh toán
