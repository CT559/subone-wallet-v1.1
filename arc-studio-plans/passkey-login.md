## Implementation Plan: SubOne Passkey Login (Circle Smart Account)

### Summary
Thêm đăng nhập bằng Passkey (Face ID, vân tay) cạnh nút kết nối ví trình duyệt. Người dùng không cần cài ví. Mọi thao tác gồm gửi USDC, thanh toán qua link, release, tranh chấp và claim đều chạy qua ví thông minh Circle trên Arc Testnet, phí gas do Circle Gas Station tài trợ.

### Điểm cần biết trước khi làm
- Đã có sẵn, chưa nối: `src/wallet.ts` (đăng ký, đăng nhập, khôi phục phiên, gửi USDC) và `OnboardSheet.tsx`. Hiện không có màn hình nào gọi chúng.
- Lỗi cần sửa: `wallet.ts` tạo kết nối Circle thiếu đoạn `/arcTestnet` ở cuối địa chỉ.
- Mọi thao tác ghi hiện dùng ví trình duyệt (wagmi): tạo job, release, dispute, claim, link thanh toán, gửi USDC. Ví passkey không đi qua đường này, nên phải gom về một lớp gửi giao dịch chung.
- Ví passkey có địa chỉ riêng, khác ví `0xf956…E097` đang làm owner. Không ảnh hưởng quản trị contract, nhưng ví mới cần USDC testnet.
- Rủi ro mất ví: mất thiết bị mà không có đồng bộ passkey thì mất quyền truy cập. Khôi phục bằng cụm từ BIP-39 để sau, có cảnh báo trong giao diện.

### Architecture
- Blockchain: Arc Testnet (5042002). Ví thông minh Circle (ERC-4337). Giao dịch là user operation với `paymaster: true` (Gas Station). Tài khoản triển khai ở giao dịch đầu tiên.
- Contract: giữ nguyên `SubOneEscrow` đã deploy.
- Lớp ký chung (mới): ngữ cảnh `ActiveWallet` cho biết đang dùng ví trình duyệt hay passkey. Cung cấp `address`, `kind`, `sendCalls(calls)` (trả `txHash` và log), `disconnect()`. Ví trình duyệt gửi tuần tự bằng wagmi. Passkey gộp nhiều lệnh vào một user operation (approve + createJob một lần xác nhận).
- Frontend: các luồng ghi chuyển sang `sendCalls`. Phần đọc giữ nguyên, đổi nguồn địa chỉ sang `ActiveWallet`.
- Wallet: Passkey và ví trình duyệt cùng tồn tại; nút Passkey ở trên; ghi nhớ ví đăng nhập lần cuối.
- Phiên: thông tin passkey (id và khóa công khai, không có khóa bí mật) lưu `localStorage`. Khóa riêng nằm trong thiết bị, mỗi lần ký cần sinh trắc.

### Files to Create/Modify
1. `src/wallet.ts`: sửa kết nối thêm `/arcTestnet`; thêm gửi nhiều lệnh trả `txHash` và log.
2. `src/lib/activeWallet.tsx` (mới): ngữ cảnh `ActiveWallet`, `useActiveWallet()`, khôi phục phiên, đăng xuất cả hai kiểu.
3. `src/hooks/useSendCalls.ts` (mới): gửi lệnh theo kiểu ví, trạng thái chờ ký/xác nhận/lỗi, đọc log `JobCreated`.
4. `src/components/PasskeySheet.tsx` (mới, thay `OnboardSheet.tsx`): đăng ký và đăng nhập, thông báo rõ khi domain passkey sai.
5. `src/App.tsx`: màn hình đăng nhập có nút Passkey và nút kết nối ví; `/pay` dùng ví đang hoạt động.
6. `src/components/WalletHome.tsx`: địa chỉ từ `ActiveWallet`, hiển thị loại ví, đăng xuất đúng kiểu.
7. `src/components/SendSheet.tsx`: gửi qua `sendCalls`; passkey hiển thị "Miễn phí (Circle tài trợ gas)".
8. `src/hooks/useEscrowPayment.ts`: dùng `sendCalls`; passkey gộp approve + createJob, đọc `jobId`.
9. `src/components/CreateJobSheet.tsx`, `JobDetailSheet.tsx`, `ClaimBanner.tsx`, `PayPage.tsx`, `EscrowDashboard.tsx`: bỏ `useAccount`/`useWriteContract`, dùng `useActiveWallet`/`sendCalls`.
10. `src/lib/txError.ts`: thêm `NotAllowedError`, `SecurityError`, `InvalidStateError`, mã Circle `155xxx`, `AA21/23/25/33`.
11. `src/i18n.tsx`: nhãn vi/en cho đăng ký, đăng nhập, cảnh báo mất thiết bị, loại ví.
12. `AGENTS.md`, `README.md`: hai kiểu đăng nhập, cấu hình domain passkey.
13. Xóa `OnboardSheet.tsx` sau khi `PasskeySheet.tsx` thay thế.

### Build Sequence
1. Sửa `wallet.ts` (`/arcTestnet`, gửi nhiều lệnh). Lint và typecheck.
2. Tạo `ActiveWallet` và `useSendCalls`; ghép vào app mà chưa đổi hành vi ví trình duyệt.
3. Chuyển từng luồng sang `sendCalls`: gửi USDC, link thanh toán (`createJob`), tạo job thủ công, release/dispute/markComplete, claim. Sau mỗi luồng, ví trình duyệt phải chạy như cũ.
4. Làm `PasskeySheet`, màn hình đăng nhập, khôi phục phiên, đăng xuất.
5. Mở rộng thông báo lỗi và i18n; cập nhật tài liệu.
6. Lint, typecheck, build; deploy lại nếu muốn.

### Circle Console (bạn làm)
- Preview Arc Studio: Allowed Domain và Passkey Domain Name là `i2bgqqa06gnymz8vx2jqm.preview.studio.arc.io` (đã đặt, giữ nguyên).
- Bản Vercel: thêm domain Vercel vào cả hai chỗ, hoặc tạo Client Key riêng nếu Console chỉ cho một domain mỗi key, và đặt vào biến môi trường của Vercel.
- Passkey tạo ở domain nào chỉ dùng ở domain đó.

### Done When
- [ ] Màn hình đăng nhập có nút Passkey và nút ví trình duyệt.
- [ ] Đăng ký Passkey tạo ví, hiển thị địa chỉ và số dư USDC.
- [ ] Tải lại trang giữ phiên; đăng xuất xóa phiên.
- [ ] Gửi USDC bằng passkey: một lần xác nhận sinh trắc, không tốn gas.
- [ ] Link `/pay` bằng passkey: một lần xác nhận (approve + createJob), có `jobId` và link giao dịch.
- [ ] Release, dispute, markComplete, claim chạy được bằng passkey.
- [ ] Ví trình duyệt vẫn chạy như cũ.
- [ ] Hủy passkey, domain sai, chưa có USDC đều có thông báo dễ hiểu.
- [ ] Lint, typecheck sạch; build thành công.

Hạn chế kiểm tra: không thử được hộp thoại sinh trắc trong sandbox; việc chạy thật bằng Face ID/vân tay do người dùng kiểm tra trên trình duyệt.
