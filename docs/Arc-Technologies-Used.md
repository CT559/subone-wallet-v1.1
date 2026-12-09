# SubOne dùng những công nghệ nào của Arc

Tài liệu này giúp bạn nói chính xác khi trình bày: cái gì **đã dùng thật**, nằm ở đâu trong mã, và cái gì **chưa dùng**. Các tuyên bố về tốc độ, phí và tính năng của Arc là theo công bố của Arc và Circle, hãy đối chiếu lại với tài liệu hiện hành tại docs.arc.io trước khi trình chiếu.

## 1. Đã dùng

| # | Công nghệ | Arc cung cấp gì | SubOne dùng ở đâu | Câu nên nói |
|---|---|---|---|---|
| 1 | **Arc Testnet (EVM)** | Blockchain của Circle, tương thích EVM, chain ID `5042002` | Hợp đồng `SubOneEscrow` viết bằng Solidity, kiểm thử bằng Foundry, thư viện OpenZeppelin, chạy nguyên bản trên Arc. Giao diện dùng wagmi và viem với cấu hình chain `arcTestnet` (`src/config.ts`, `src/wallet.ts`) | "Chúng tôi dùng đúng bộ công cụ Ethereum quen thuộc, chỉ đổi cấu hình chain." |
| 2 | **USDC là token gas gốc** | Phí giao dịch trả bằng USDC, không cần ETH hay token gas khác | Người dùng chỉ cần USDC. Giao diện ghi "Phí mạng (trả bằng USDC)" ở màn hình Gửi. Không có bước "hãy mua token gas" nào trong luồng | "Freelancer nhận USDC xong là gửi, approve, thanh toán được ngay." |
| 3 | **USDC predeploy, giao diện ERC-20** | USDC có địa chỉ cố định `0x3600…0000`, 6 chữ số thập phân khi dùng như ERC-20 | Hợp đồng escrow khai báo cố định địa chỉ này để giữ và chia tiền (approve rồi chuyển vào). Giao diện đọc số dư, chuyển tiền và hiển thị theo dạng ERC-20 (`getUsdc`, `formatUsdc`) | "Mọi con số hiển thị đều là USDC, một số dư duy nhất." |
| 4 | **Một tài sản, hai cách nhìn** (6 và 18 chữ số thập phân) | Số dư USDC gốc (gas) dùng 18 chữ số, dạng ERC-20 dùng 6 | SubOne chỉ hiển thị dạng ERC-20 và không cộng hai dạng với nhau, nên không bị đếm trùng. Chuyển đổi qua các hàm chuẩn trong `src/onchain-money.ts` | Dùng khi bị hỏi về "lỗi nhân 10^12". |
| 5 | **Phí ổn định, dễ dự đoán** | Phí tính bằng USDC nên không biến động theo giá token gas | Màn hình Gửi hiển thị "Rất thấp". Khi thử trên testnet, ví Rabby báo phí mỗi giao dịch cỡ vài phần trăm cent đến khoảng 0.02 USDC | "Phí mạng rất nhỏ và tính bằng USDC." Không nêu một con số cố định. |
| 6 | **Chốt giao dịch dưới 1 giây (theo Arc)** | Finality rất nhanh | Giao diện chờ biên nhận giao dịch rồi cập nhật số dư, danh sách job và lịch sử | "Theo công bố của Arc, giao dịch được chốt dưới một giây." Chưa đo toàn luồng, và luồng Passkey có thêm thời gian xử lý của dịch vụ ví nên đừng nói "cả luồng dưới 1 giây". |
| 7 | **RPC công khai của Arc** | Điểm kết nối `rpc.testnet.arc.io` | Đọc số dư, danh sách job, theo dõi block để làm mới số dư (`src/config.ts`, `src/lib/usdcTransfers.ts`). Địa chỉ RPC lấy từ cấu hình chuẩn, không gõ tay | Dùng khi bị hỏi "đọc dữ liệu từ đâu". |
| 8 | **Block explorer của Arc (Blockscout)** | Trang xem giao dịch và API | Mọi giao dịch và địa chỉ có link tới `explorer.testnet.arc.io`. Lịch sử giao dịch lấy từ API của explorer vì RPC công khai giới hạn phạm vi truy vấn log | "Mọi giao dịch kiểm chứng được công khai." |
| 9 | **Ví Passkey của Circle chạy trên Arc** | Circle Modular Wallets hỗ trợ Arc: ví thông minh ERC-4337, đăng nhập bằng Face ID hoặc vân tay | `src/wallet.ts` tạo ví thông minh qua đường dẫn `/arcTestnet`. Một lần ký có thể gộp nhiều lệnh (approve và tạo job) | "Không cần cài ví, không cần nhớ cụm từ khôi phục khi dùng hằng ngày." |
| 10 | **Circle Gas Station (phí được tài trợ)** | Bên thứ ba trả phí gas thay người dùng | Mọi giao dịch Passkey gửi với `paymaster: true`, nên người dùng không tốn gas trên testnet | "Người dùng mới không cần có sẵn số dư để trả phí." Nói rõ đây là testnet. Mainnet cần chính sách tài trợ và chi phí là của dự án. |
| 11 | **Faucet USDC testnet của Circle** | Nạp USDC thử nghiệm | Dùng nút "Get test USDC" của Arc Studio để nạp vào ví thử | Chỉ dùng khi chuẩn bị demo. |
| 12 | **Circle Smart Contract Platform** | Triển khai hợp đồng | Hợp đồng `SubOneEscrow` được deploy lên Arc Testnet qua nền tảng này | Dùng khi bị hỏi "triển khai thế nào". |
| 13 | **WebSocket của Arc** | Kênh `wss://rpc.testnet.arc.io` đẩy sự kiện ngay khi có block mới | Ứng dụng đăng ký nhận sự kiện của hợp đồng escrow qua WebSocket (`src/hooks/useJobNotifications.ts`). Khi client khóa tiền, freelancer nhận thông báo ngay và danh sách job, số dư tự cập nhật. Thẻ số dư hiện chấm **Trực tiếp**. Nếu không kết nối được WebSocket, ứng dụng tự chuyển sang hỏi RPC định kỳ (4 giây) và hiện **Cập nhật định kỳ**. Khi đo thử, kết nối mở trong khoảng 0.1 giây và Arc phát block mới khoảng nửa giây một lần | "Bạn không cần tải lại trang: Arc đẩy sự kiện về ứng dụng ngay khi có." |

## 2. Chưa dùng (nói thẳng nếu bị hỏi)

| Công nghệ | Vì sao chưa dùng | Dùng vào lúc nào |
|---|---|---|
| **CCTP** (domain 26 của Arc) | MVP chỉ cần USDC đã có sẵn trên Arc | Giúp client có USDC trên chain khác (Ethereum, Base...) chuyển sang Arc ngay trong trang thanh toán |
| **Gateway** (số dư USDC hợp nhất nhiều chain) | Chưa cần | Nếu freelancer muốn nhận từ nhiều chain mà không phải bridge thủ công |
| **EURC** | Chỉ hỗ trợ USDC | Escrow đa tiền tệ trong lộ trình dài hạn |
| **Arc mainnet** (chain ID `5042`) | Chưa kiểm toán, chưa có chính sách tài trợ phí, chưa có ví đa chữ ký | Sau khi hoàn tất danh sách trong `docs/ROADMAP.md` |
| **Circle Onramp** (mua USDC bằng thẻ hoặc chuyển khoản) | Chưa tích hợp | Giải quyết rào cản "client chưa có USDC" |

## 3. Cách nói gọn trong 20 giây

> "SubOne dùng Arc ở sáu điểm: (1) hợp đồng escrow EVM chạy nguyên bản, (2) USDC là token gas nên người dùng chỉ cần một loại tiền, (3) USDC dùng như ERC-20 nên mọi số tiền đều là USDC, (4) chốt giao dịch rất nhanh theo công bố của Arc, và (5) Circle chạy ví Passkey cùng dịch vụ tài trợ phí ngay trên Arc, và (6) kênh WebSocket của Arc để thông báo thời gian thực. Phần bridge giữa các chain và EURC nằm ở lộ trình."

## 4. Câu hỏi hay gặp

**Vì sao Arc mà không phải chain khác?** Vì ba thứ cùng lúc: USDC là token gas (không cần mua token thứ hai), phí tính bằng USDC (dễ dự đoán), và Circle cung cấp sẵn ví Passkey cùng dịch vụ tài trợ phí cho Arc. Trên chain khác, SubOne vẫn chạy được về mặt kỹ thuật nhưng mất phần lớn lợi thế về trải nghiệm.

**Arc có khác Ethereum về lập trình không?** Không đáng kể: Solidity, Foundry, viem, wagmi đều dùng nguyên bản. Khác biệt đáng chú ý nhất là số dư USDC có hai cách nhìn (6 và 18 chữ số thập phân), SubOne chỉ dùng cách nhìn ERC-20.

**Phí gas thực tế là bao nhiêu?** Trên testnet, các giao dịch thử có phí rất nhỏ (cỡ vài phần trăm cent đến khoảng 0.02 USDC). Phí mainnet có thể khác, đừng cam kết con số.

**SubOne có phụ thuộc Circle không?** Có, ở lớp ví Passkey và tài trợ phí. Ví trình duyệt (MetaMask, Rabby) không phụ thuộc lớp này.
