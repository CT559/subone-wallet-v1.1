# SubOne — Ví USDC cho Freelancer Việt Nam

Nhận thanh toán quốc tế bằng USDC trên Arc. Client trả vào escrow thông minh, freelancer nhận tiền khi công việc được duyệt. Phí escrow 0.5%, phí mạng trả bằng USDC, không cần tài khoản ngân hàng nước ngoài.

Ứng dụng đang chạy trên **Arc Testnet** (không có tiền thật).

## Tính năng

- **Hai cách đăng nhập**
  - **Passkey** (Face ID, vân tay hoặc khóa của thiết bị): ví thông minh Circle, không cần cài ví, phí giao dịch được tài trợ trên testnet.
  - **Ví trình duyệt** (MetaMask, Rabby...).
- **Khôi phục ví**: cụm từ khôi phục 12 từ (BIP-39) để vào lại ví khi mất passkey.
- **Nhận USDC**: địa chỉ ví, mã QR, **link thanh toán** gửi cho client (số tiền, nội dung, thời gian tự release).
- **Trang thanh toán cho client** (`/pay`): xem hóa đơn, kết nối ví, khóa USDC vào escrow (Passkey chỉ cần một lần xác nhận).
- **Escrow**: client khóa USDC, freelancer đánh dấu hoàn thành, client release; tự release khi hết hạn; tranh chấp qua arbiter; nếu arbiter vắng mặt, sau 60 ngày ai cũng có thể chia 50/50.
- **Rút tiền chờ xử lý (claim)**: nếu một khoản không chuyển thẳng được tới ví, tiền được giữ để rút sau.
- **Đếm ngược tự release** trên mỗi job, kèm cảnh báo cho client khi sắp hết hạn tranh chấp.
- **Xuất hóa đơn** (in hoặc lưu PDF) cho job đã release.
- **Thông báo thời gian thực** khi client thanh toán, hoàn thành, release, tranh chấp.
- **Gửi USDC**, **lịch sử giao dịch**, giao diện **tiếng Việt / tiếng Anh**, chế độ sáng / tối.
- **Rút VND**: hướng dẫn qua Dragon Lab MIMO (sandbox Đà Nẵng).

## Công nghệ

- React 18, Vite, TypeScript, Tailwind CSS
- wagmi v2, viem, ConnectKit
- Circle Modular Wallets (`@circle-fin/modular-wallets-core`)
- Arc Testnet (chain ID 5042002), USDC là token gas
- Solidity 0.8.28, OpenZeppelin, Foundry

## Chạy trên máy

Yêu cầu: [Bun](https://bun.sh) và Git.

```bash
bun install
cp .env.example .env     # rồi điền VITE_CLIENT_KEY
bun run dev
```

Mở `http://localhost:5173`.

### Biến môi trường

| Tên | Ý nghĩa |
|---|---|
| `VITE_CLIENT_KEY` | Client Key của Circle (bắt đầu bằng `TEST_CLIENT_KEY:`), dùng cho đăng nhập Passkey. Không có key thì ứng dụng vẫn chạy với ví trình duyệt. |
| `VITE_CLIENT_URL` | Tùy chọn. Mặc định `https://modular-sdk.circle.com/v1/rpc/w3s/buidl`, không cần đặt. |

Client Key là khóa công khai chạy trong trình duyệt, nhưng chỉ hoạt động với đúng tên miền bạn đăng ký. Không đưa khóa bí mật (API key, entity secret, private key) vào biến `VITE_`.

### Cấu hình Circle Console (cho Passkey)

1. Vào [console.circle.com](https://console.circle.com), chọn **Testnet**.
2. **Keys → Client Keys**: tạo key, đặt **Allowed Domain** đúng tên miền bạn dùng (ví dụ `localhost`, hoặc `ten-app.vercel.app`, không có `https://`).
3. **Wallets → Modular Wallets → Passkey**: đặt **Domain Name** giống hệt Allowed Domain.
4. Dán key vào `VITE_CLIENT_KEY`.

Mỗi tên miền cần cặp Allowed Domain và Passkey Domain của chính nó. Passkey tạo ở tên miền nào chỉ dùng được ở tên miền đó. Nếu Console chỉ cho một tên miền cho mỗi key, tạo mỗi tên miền một Client Key riêng.

## Đưa lên GitHub và Vercel

1. Tạo repo trên GitHub và đẩy mã nguồn lên (`.env` đã được bỏ qua bởi `.gitignore`, không đẩy khóa lên).
2. Trên [vercel.com](https://vercel.com): **Add New → Project**, chọn repo.
3. Cấu hình build:
   - Framework Preset: **Vite**
   - Build Command: `bun run build`
   - Output Directory: `dist`
4. Trong **Environment Variables** thêm `VITE_CLIENT_KEY` (key tạo cho tên miền Vercel). Sau khi đổi biến, phải **Redeploy**.
5. Thêm tên miền Vercel vào Allowed Domain và Passkey Domain trong Circle Console.
6. File `vercel.json` đã có sẵn để đường dẫn `/pay` mở được khi truy cập thẳng.

## Smart contract

`SubOneEscrow` trên Arc Testnet:

- Địa chỉ: `0x31c7a4623d8011c3ac61173e82dc97fc323c06ad`
- [Xem trên ArcScan](https://explorer.testnet.arc.io/address/0x31c7a4623d8011c3ac61173e82dc97fc323c06ad) (mã nguồn đã được xác minh)
- Phí escrow 0.5% (tối đa 2%), chốt tại thời điểm tạo job. Tự release từ 1 đến 90 ngày (mặc định 30).
- Owner, arbiter và feeRecipient đều là một ví duy nhất trên testnet. Trước mainnet cần chuyển owner sang ví đa chữ ký và tách vai trò.

Kiểm thử contract:

```bash
bun run contracts:build
bun run contracts:test
```

## Lộ trình

Xem [docs/ROADMAP.md](docs/ROADMAP.md).

## Lưu ý pháp lý

Ứng dụng chạy trên **testnet**, không có tiền thật. Chưa có kiểm toán độc lập cho smart contract. Tính năng rút VND qua MIMO chỉ khả dụng trong sandbox Đà Nẵng theo GP 1724/GP-SKHCN (hiệu lực đến 17/12/2028). Đây không phải tư vấn pháp lý hay tài chính.
