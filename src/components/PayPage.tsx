/**
 * PayPage — what a client sees when they open a freelancer's payment link (/pay?...).
 * Reviews the invoice, connects a wallet and locks USDC in the SubOne escrow contract.
 */
import { useMemo, useState } from 'react'
import { useReadContract, useReadContracts } from 'wagmi'
import { erc20Abi } from 'viem'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, ShieldCheck, Clock } from 'lucide-react'
import { TokenUSDC } from '@web3icons/react'
import TopBar from './TopBar'
import AuthButtons from './AuthButtons'
import EscrowSteps from './EscrowSteps'
import { useActiveWallet } from '@/lib/activeWallet'
import { SUBONE_ESCROW } from '@/contracts'
import { getUsdc, buildTxExplorerUrl, buildAddressExplorerUrl } from '@/onchain-facts'
import { parseUsdc, formatUsdc } from '@/onchain-money'
import { useT } from '@/i18n'
import { parsePayParams, refToBytes32, type PayRequest } from '@/lib/payLink'
import { useEscrowPayment } from '@/hooks/useEscrowPayment'

const ARC_CHAIN_ID = 5042002
const spectral = 'linear-gradient(90deg,#5fbeff,#af8ff4,#f05c6b,#ffcd83,#7ef1b3)'
const fill = (s: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v), s)

export default function PayPage() {
  const t = useT()
  const parsed = useMemo(() => parsePayParams(window.location.search), [])

  return (
    <div className="relative min-h-dvh px-4 py-14" style={{ background: 'var(--bg-gradient)' }}>
      <TopBar />
      <div className="max-w-md mx-auto">
        <div className="h-1 rounded-full mb-6" style={{ background: spectral }} />
        {parsed.ok ? <Invoice request={parsed.request} /> : (
          <div className="rounded-3xl p-6 text-center" style={{ background: 'var(--surface-strong)', border: '1px solid var(--border)' }}>
            <AlertTriangle className="size-8 mx-auto mb-3" style={{ color: '#a03020' }} />
            <p className="text-sm" style={{ color: 'var(--ink-2)' }}>{t('payInvalid')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function Invoice({ request }: { request: PayRequest }) {
  const t = useT()
  const { address, ready } = useActiveWallet()
  const isConnected = !!address
  const pay = useEscrowPayment()
  const usdc = getUsdc(ARC_CHAIN_ID)
  const amountRaw = parseUsdc(request.amount)
  const paymentRef = refToBytes32(request.ref)

  const { data: feeBps } = useReadContract({
    address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'feeBps', chainId: ARC_CHAIN_ID,
  })
  const { data: balanceRaw } = useReadContract({
    address: usdc?.address as `0x${string}`, abi: erc20Abi, functionName: 'balanceOf',
    args: address ? [address] : undefined, chainId: ARC_CHAIN_ID,
    query: { enabled: !!address && !!usdc },
  })

  // Has this exact invoice already been paid? Look through the freelancer's recent jobs.
  const { data: jobIds } = useReadContract({
    address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJobsByFreelancer',
    args: [request.freelancer], chainId: ARC_CHAIN_ID,
  })
  const recent = (jobIds ?? []).slice(-40)
  const { data: jobs } = useReadContracts({
    contracts: recent.map((id) => ({
      address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJob' as const, args: [id] as const, chainId: ARC_CHAIN_ID,
    })),
    query: { enabled: recent.length > 0 },
  })
  const paidJob = jobs?.map((j) => j.result).find((j) => j && j.paymentRef === paymentRef)

  const bps = feeBps ?? 50n
  const fee = (amountRaw * bps) / 10_000n
  const net = amountRaw - fee
  const [verified, setVerified] = useState(false)
  const isSelf = !!address && address.toLowerCase() === request.freelancer.toLowerCase()
  const insufficient = balanceRaw !== undefined && balanceRaw < amountRaw
  const busy = pay.phase === 'approving' || pay.phase === 'creating'

  const onPay = () => {
    void pay.start({
      freelancer: request.freelancer, amountRaw, description: request.note, paymentRef, days: request.days,
    })
  }

  if (pay.phase === 'done') {
    const url = pay.createTxHash ? buildTxExplorerUrl(ARC_CHAIN_ID, pay.createTxHash) : ''
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl p-6 text-center" style={{ background: 'var(--surface-strong)', border: '1px solid var(--border)' }}>
        <div className="size-16 rounded-3xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'rgba(26,128,71,0.10)' }}>
          <CheckCircle2 className="size-8" style={{ color: 'var(--success)' }} />
        </div>
        <h1 className="display text-xl font-bold mb-1" style={{ color: 'var(--ink)' }}>{t('paySuccessTitle')}</h1>
        <p className="text-sm mb-5 text-pretty" style={{ color: 'var(--ink-2)' }}>{t('paySuccessDesc')}</p>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold mb-5" style={{ color: 'var(--accent)' }}>
            {t('payViewTx')} <ExternalLink className="size-3.5" />
          </a>
        )}
        <a href="/" className="block w-full rounded-2xl py-4 text-sm font-semibold text-white"
          style={{ background: 'var(--accent-gradient)' }}>{t('payOpenWallet')}</a>
      </motion.div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      <div className="rounded-3xl p-6 text-white relative overflow-hidden" style={{ background: 'var(--accent-gradient)' }}>
        <p className="text-xs font-semibold tracking-widest uppercase opacity-80">{t('payTitle')}</p>
        <div className="flex items-baseline gap-2 mt-3">
          <span className="display text-5xl font-bold tabular-nums" style={{ letterSpacing: '-0.03em' }}>{request.amount}</span>
          <span className="text-sm font-medium opacity-90">USDC</span>
        </div>
        <p className="text-xs mt-3 opacity-80">Arc Testnet</p>
      </div>

      <div className="rounded-3xl p-5 space-y-3" style={{ background: 'var(--surface-strong)', border: '1px solid var(--border)' }}>
        <Row label={t('payFrom')} value={
          <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, request.freelancer)} target="_blank" rel="noopener noreferrer"
            className="mono text-[11px] text-right break-all underline decoration-dotted" style={{ color: 'var(--ink)' }}>
            {request.freelancer}
          </a>} />
        <Row label={t('payNoteLabel')} value={<span className="text-sm text-right text-pretty">{request.note || t('payNoNote')}</span>} />
        <div className="h-px" style={{ background: 'var(--border)' }} />
        <Row label={t('payAmountLabel')} value={<span className="tabular-nums font-semibold">{request.amount} USDC</span>} />
        <Row label={fill(t('payFeeLabel'), { p: (Number(bps) / 100).toString() })} value={<span className="tabular-nums">{formatUsdc(fee)} USDC</span>} muted />
        <Row label={t('payNetLabel')} value={<span className="tabular-nums font-bold">{formatUsdc(net)} USDC</span>} />
        <div className="flex items-start gap-2.5 rounded-2xl p-3" style={{ background: 'var(--surface-muted)' }}>
          <ShieldCheck className="size-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <p className="text-xs text-pretty" style={{ color: 'var(--ink-2)' }}>{fill(t('payHoldInfo'), { n: String(request.days) })}</p>
        </div>
        <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
          <Clock className="size-3.5" /> {fill(t('payAutoRelease'), { n: String(request.days) })}
        </p>
      </div>

      {busy && <EscrowSteps pay={pay} amount={request.amount} />}

      {pay.errorText && (
        <div className="rounded-2xl p-4 space-y-3" style={{ background: 'rgba(200,60,40,0.08)' }}>
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="size-4 mt-0.5 shrink-0" style={{ color: '#a03020' }} />
            <p className="text-xs leading-relaxed" style={{ color: '#a03020' }}>{pay.errorText}</p>
          </div>
          <button onClick={pay.reset} className="w-full rounded-xl py-2.5 text-xs font-semibold text-white" style={{ background: 'var(--accent)' }}>
            {t('createJobRetry')}
          </button>
        </div>
      )}

      {paidJob ? (
        <Notice tone="ok">{fill(t('payAlreadyPaid'), { n: paidJob.jobId.toString() })}</Notice>
      ) : isSelf ? (
        <Notice>{t('paySelf')}</Notice>
      ) : !ready ? null : !isConnected ? (
        <AuthButtons connectLabel={t('payConnect')} />
      ) : (
        <>
          {balanceRaw !== undefined && (
            <p className="text-xs text-center tabular-nums" style={{ color: 'var(--muted)' }}>
              {t('payYourBalance')}: {formatUsdc(balanceRaw)} USDC
            </p>
          )}
          {insufficient && <Notice>{t('payInsufficient')}</Notice>}
          <label className="flex items-start gap-2.5 rounded-2xl p-3 cursor-pointer" style={{ background: 'var(--surface-muted)' }}>
            <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
            <span className="text-xs text-pretty" style={{ color: 'var(--ink-2)' }}>{t('payVerify')}</span>
          </label>
          <button onClick={onPay} disabled={busy || insufficient || !verified || !!pay.errorText}
            className="w-full min-h-12 rounded-2xl py-4 font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-40"
            style={{ background: 'var(--accent-gradient)' }}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <TokenUSDC variant="branded" size={18} />}
            {fill(t('payCta'), { amount: request.amount })}
          </button>
        </>
      )}
    </motion.div>
  )
}

function Row({ label, value, muted }: { label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-xs shrink-0" style={{ color: muted ? 'var(--muted)' : 'var(--ink-2)' }}>{label}</span>
      <span style={{ color: muted ? 'var(--muted)' : 'var(--ink)' }}>{value}</span>
    </div>
  )
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: 'ok' }) {
  return (
    <div className="rounded-2xl p-4 text-sm text-center text-pretty"
      style={tone === 'ok'
        ? { background: 'rgba(26,128,71,0.10)', color: '#1a6040' }
        : { background: 'rgba(255,149,0,0.10)', color: '#7a4d00' }}>
      {children}
    </div>
  )
}
