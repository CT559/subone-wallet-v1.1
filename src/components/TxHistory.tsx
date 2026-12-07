/**
 * TxHistory — on-chain USDC Transfer history. Fully i18n.
 */
import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from 'lucide-react'
import { getUsdc, buildTxExplorerUrl } from '@/onchain-facts'
import { Amount, usdcDecimalsFor } from '@/onchain-money'
import { fetchRecentTransfers } from '@/lib/usdcTransfers'
import { useT } from '@/i18n'

interface TxEntry { hash: string; from: string; to: string; value: string; dir: 'in' | 'out' }
interface Props { address: `0x${string}`; chainId: number }

export default function TxHistory({ address, chainId }: Props) {
  const t = useT()
  const [txList, setTxList] = useState<TxEntry[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const usdcToken = getUsdc(chainId)
    if (!usdcToken) return
    let cancelled = false
    async function load() {
      setState('loading')
      try {
        const rows = await fetchRecentTransfers(usdcToken!.address as `0x${string}`, address)
        if (cancelled) return
        setTxList(rows.map((r) => ({
          hash: r.hash,
          from: r.from,
          to: r.to,
          value: Amount.fromRaw(r.value, usdcDecimalsFor(chainId)).toFixed(2),
          dir: r.dir,
        })))
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [address, chainId, attempt])

  if (state === 'loading' && txList.length === 0) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => <div key={i} className="rounded-2xl animate-pulse" style={{ background: 'var(--surface-muted)', height: 64 }} />)}
      </div>
    )
  }

  if (state === 'error' && txList.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-sm mb-3" style={{ color: 'var(--muted)' }}>{t('txLoadError')}</p>
        <button onClick={() => setAttempt((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-4 min-h-10 rounded-xl text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>
          <RefreshCw className="size-4" /> {t('escrowRetry')}
        </button>
      </div>
    )
  }

  if (txList.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center"
          style={{ background: 'var(--surface-muted)' }}>
          <ArrowDownLeft className="size-5" style={{ color: 'var(--subtle)' }} />
        </div>
        <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t('noTx')}</p>
        <p className="text-xs mt-1" style={{ color: 'var(--subtle)' }}>{t('noTxHint')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {txList.map(tx => (
        <a key={`${tx.hash}-${tx.dir}`}
          href={buildTxExplorerUrl(chainId, tx.hash)}
          target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-2xl px-4 py-3.5 no-underline block"
          style={{ background: 'var(--surface)', border: '1.5px solid var(--border)' }}>
          <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: tx.dir === 'in' ? 'rgba(0,180,148,0.12)' : 'rgba(186,43,76,0.1)' }}>
            {tx.dir === 'in'
              ? <ArrowDownLeft className="size-4" style={{ color: 'var(--success)' }} />
              : <ArrowUpRight  className="size-4" style={{ color: 'var(--danger)' }} />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
              {tx.dir === 'in' ? t('txIn') : t('txOut')}
            </p>
            <p className="mono text-xs truncate" style={{ color: 'var(--subtle)' }}>
              {tx.dir === 'in'
                ? `${tx.from.slice(0, 6)}…${tx.from.slice(-4)}`
                : `${tx.to.slice(0, 6)}…${tx.to.slice(-4)}`}
            </p>
          </div>
          <span className="tabular-nums text-sm font-bold"
            style={{ color: tx.dir === 'in' ? 'var(--success)' : 'var(--danger)' }}>
            {tx.dir === 'in' ? '+' : '-'}{tx.value} USDC
          </span>
        </a>
      ))}
    </div>
  )
}
