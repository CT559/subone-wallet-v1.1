/**
 * ClaimBanner — shows USDC that the escrow could not deliver directly
 * (for example a recipient that was temporarily blocked) and lets the owner pull it.
 */
import { useReadContract } from 'wagmi'
import { encodeFunctionData } from 'viem'
import { AlertTriangle, Loader2, HandCoins } from 'lucide-react'
import { toast } from 'sonner'
import { SUBONE_ESCROW } from '@/contracts'
import { formatUsdc } from '@/onchain-money'
import { useT } from '@/i18n'
import { useSendCalls } from '@/hooks/useSendCalls'

const ARC_CHAIN_ID = 5042002

export default function ClaimBanner({ address }: { address: `0x${string}` }) {
  const t = useT()
  const { send, phase, error } = useSendCalls()

  const { data: owed, refetch } = useReadContract({
    address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'claimable',
    args: [address], chainId: ARC_CHAIN_ID,
  })

  const busy = phase !== 'idle'
  if ((!owed || owed === 0n) && !busy) return null
  const amount = owed ? formatUsdc(owed) : ''

  async function onClaim() {
    const result = await send([{
      to: SUBONE_ESCROW.address,
      data: encodeFunctionData({ abi: SUBONE_ESCROW.abi, functionName: 'claim' }),
    }])
    if (!result) return
    toast.success(t('claimSuccess').replace('{amount}', amount))
    void refetch()
  }

  return (
    <div className="rounded-2xl p-4 mb-3" style={{ background: 'rgba(255,149,0,0.10)', border: '1px solid rgba(255,149,0,0.30)' }}>
      <div className="flex items-start gap-3">
        <HandCoins className="size-5 mt-0.5 shrink-0" style={{ color: '#a35f00' }} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>{t('claimTitle')}</p>
          <p className="text-xs mt-0.5 text-pretty" style={{ color: 'var(--ink-2)' }}>{t('claimDesc')}</p>
        </div>
      </div>
      {error && (
        <p className="flex items-start gap-1.5 text-xs mt-3" style={{ color: '#a03020' }}>
          <AlertTriangle className="size-3.5 mt-0.5 shrink-0" /> {error}
        </p>
      )}
      <button onClick={() => { void onClaim() }} disabled={busy}
        className="w-full min-h-11 mt-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
        style={{ background: 'var(--accent)' }}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {phase === 'signing' ? t('claimPending') : phase === 'confirming' ? t('claimConfirming') : t('claimButton').replace('{amount}', amount)}
      </button>
    </div>
  )
}
