/**
 * Turns wallet / RPC / contract errors into short, actionable messages (vi + en).
 */
import type { Lang } from '@/i18n'

interface Msg { vi: string; en: string }

const RULES: Array<[RegExp, Msg]> = [
  [/username is invalid/i, {
    vi: 'Tên đăng ký không hợp lệ. Hãy thử một tên khác (5 đến 30 ký tự).',
    en: 'The name is not valid. Try a different name (5 to 30 characters).',
  }],
  [/PASSKEY_NOT_CONFIGURED/, {
    vi: 'Đăng nhập Passkey chưa được cấu hình (thiếu Client Key). Hãy dùng ví trình duyệt hoặc thêm VITE_CLIENT_KEY.',
    en: 'Passkey sign-in is not configured (missing Client Key). Use a browser wallet or add VITE_CLIENT_KEY.',
  }],
  [/NotAllowedError|notallowed|timed out or was not allowed|passkey.*cancel/i, {
    vi: 'Bạn đã hủy hoặc hết thời gian xác thực Passkey. Hãy thử lại.',
    en: 'Passkey verification was cancelled or timed out. Please try again.',
  }],
  [/SecurityError/, {
    vi: 'Passkey không dùng được ở tên miền này. Tên miền hiện tại phải trùng với Passkey Domain và Allowed Domain trên Circle Console.',
    en: 'Passkeys are not allowed on this domain. The current domain must match the Passkey Domain and Allowed Domain in Circle Console.',
  }],
  [/InvalidStateError/, {
    vi: 'Passkey này đã được đăng ký trên thiết bị. Hãy chọn Đăng nhập thay vì Tạo ví.',
    en: 'This passkey is already registered on this device. Choose Sign in instead of Create wallet.',
  }],
  [/AA33|paymaster/i, {
    vi: 'Dịch vụ tài trợ phí gas tạm thời không khả dụng. Hãy thử lại sau ít phút.',
    en: 'Gas sponsorship is temporarily unavailable. Please try again in a few minutes.',
  }],
  [/AA21|AA23|AA25/, {
    vi: 'Ví thông minh chưa gửi được giao dịch (chữ ký hoặc nonce). Hãy thử lại.',
    en: 'The smart wallet could not submit the transaction (signature or nonce). Please try again.',
  }],
  [/Invalid credentials|\b401\b|rp_getRegistrationOptions/i, {
    vi: 'Circle từ chối Client Key. Kiểm tra Allowed Domain của key có đúng tên miền đang dùng không.',
    en: 'Circle rejected the Client Key. Check that the key\'s Allowed Domain matches the domain in use.',
  }],
  [/user rejected|user denied|rejected the request|action_rejected|denied transaction/i, {
    vi: 'Bạn đã hủy yêu cầu trong ví.',
    en: 'You cancelled the request in your wallet.',
  }],
  [/requested resource not available|-32002|already pending|already processing|resource unavailable/i, {
    vi: 'Ví đang có một yêu cầu chờ xử lý nên không hiện thêm cửa sổ ký. Hãy mở tiện ích ví, xác nhận hoặc từ chối yêu cầu đang chờ, rồi bấm thử lại. Nếu không thấy gì, tải lại trang và kết nối ví lại.',
    en: 'Your wallet already has a pending request, so it will not open another signing window. Open the wallet extension, approve or reject the pending request, then try again. If you see nothing, reload the page and reconnect your wallet.',
  }],
  [/chain mismatch|chainmismatch|does not match the target chain|unrecognized chain|wallet_switchethereumchain|wallet_addethereumchain/i, {
    vi: 'Ví chưa ở mạng Arc Testnet. Hãy chấp nhận chuyển mạng (hoặc thêm mạng Arc Testnet) trong ví rồi thử lại.',
    en: 'Your wallet is not on Arc Testnet. Approve the network switch (or add Arc Testnet) in your wallet, then try again.',
  }],
  [/insufficient funds|exceeds balance|insufficient balance|transfer amount exceeds/i, {
    vi: 'Số dư USDC không đủ (kể cả phí gas).',
    en: 'Not enough USDC (including gas).',
  }],
  [/insufficient allowance|erc20insufficientallowance/i, {
    vi: 'Chưa cấp quyền (approve) đủ USDC cho contract.',
    en: 'USDC allowance for the contract is too low.',
  }],
  [/reverted/i, {
    vi: 'Giao dịch bị chain từ chối (revert). Kiểm tra số dư USDC, quyền approve và thông tin job, rồi thử lại.',
    en: 'The transaction reverted onchain. Check your USDC balance, allowance and job details, then try again.',
  }],
  [/SelfPayment/, { vi: 'Không thể tạo job với chính địa chỉ ví của bạn.', en: 'You cannot create a job paying your own address.' }],
  [/InvalidAutoReleaseDays/, { vi: 'Thời gian tự release phải từ 1 đến 90 ngày.', en: 'Auto-release must be between 1 and 90 days.' }],
  [/DescriptionTooLong/, { vi: 'Mô tả quá dài (tối đa 200 ký tự).', en: 'Description is too long (max 200 characters).' }],
  [/ZeroAmount/, { vi: 'Số tiền phải lớn hơn 0.', en: 'Amount must be greater than 0.' }],
  [/ZeroAddress/, { vi: 'Địa chỉ không hợp lệ.', en: 'Invalid address.' }],
  [/DisputeWindowClosed/, { vi: 'Cửa sổ tranh chấp đã đóng (đã qua thời gian auto-release).', en: 'Dispute window closed (auto-release time has passed).' }],
  [/AutoReleaseNotReady/, { vi: 'Chưa đến thời gian auto-release.', en: 'Auto-release time has not arrived yet.' }],
  [/NotClient/, { vi: 'Chỉ client của job này mới thực hiện được thao tác này.', en: 'Only this job\'s client can do this.' }],
  [/NotFreelancer/, { vi: 'Chỉ freelancer của job này mới thực hiện được thao tác này.', en: 'Only this job\'s freelancer can do this.' }],
  [/InvalidStatus/, { vi: 'Trạng thái job hiện tại không cho phép thao tác này.', en: 'The job\'s current status does not allow this action.' }],
]

export function describeTxError(err: unknown, lang: Lang): string {
  const parts: string[] = []
  let cur: unknown = err
  for (let i = 0; i < 5 && cur; i++) {
    if (cur instanceof Error) {
      parts.push(cur.message)
      const code = (cur as { code?: unknown }).code
      if (typeof code === 'string' || typeof code === 'number') parts.push(String(code))
      cur = (cur as { cause?: unknown }).cause
    } else {
      if (typeof cur === 'string') parts.push(cur)
      break
    }
  }
  const text = parts.join(' | ')
  for (const [re, msg] of RULES) {
    if (re.test(text)) return msg[lang]
  }
  return lang === 'vi'
    ? 'Giao dịch thất bại. Vui lòng thử lại.'
    : 'Transaction failed. Please try again.'
}
