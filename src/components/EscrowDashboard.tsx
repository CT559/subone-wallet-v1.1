/**
 * EscrowDashboard — jobs escrow của freelancer và client.
 * Job data is fetched in one batched read (not one request per card) to stay within RPC rate limits.
 */
import { useState } from 'react'
import { useReadContract, useReadContracts } from 'wagmi'
import { erc20Abi } from 'viem'
import { motion } from 'framer-motion'
import { Plus, RefreshCw, ArrowUpRight, ArrowDownLeft, Clock } from 'lucide-react'
import { getUsdc } from '@/onchain-facts'
import { Amount, usdcDecimalsFor } from '@/onchain-money'
import { SUBONE_ESCROW, JOB_STATUS_LABEL, JOB_STATUS_COLOR, JOB_STATUS_TEXT } from '@/contracts'
import { useT, useLang, type TKeys } from '@/i18n'
import { useNowSec } from '@/hooks/useNowSec'
import { formatTimeLeft, urgencyOf } from '@/lib/timeLeft'
import CreateJobSheet from './CreateJobSheet'
import JobDetailSheet from './JobDetailSheet'
import ClaimBanner from './ClaimBanner'

const ARC_CHAIN_ID = 5042002
const MAX_JOBS_SHOWN = 50

function formatAddr(addr: string) { return `${addr.slice(0, 6)}…${addr.slice(-4)}` }
function formatAmount(raw: bigint) { return Amount.fromRaw(raw, usdcDecimalsFor(ARC_CHAIN_ID)).toFixed(2) }

interface Props { address: string }

export default function EscrowDashboard({ address }: Props) {
  const t = useT()
  const now = useNowSec()
  const [tab, setTab] = useState<'freelancer' | 'client'>('freelancer')
  const [showCreate, setShowCreate] = useState(false)
  const [selectedJobId, setSelectedJobId] = useState<bigint | null>(null)
  const me = address as `0x${string}`

  const usdcFact = getUsdc(ARC_CHAIN_ID)!

  const { data: usdcBalance, refetch: refetchBalance } = useReadContract({
    address: usdcFact.address as `0x${string}`, abi: erc20Abi, functionName: 'balanceOf',
    args: [me], chainId: ARC_CHAIN_ID,
  })
  const { data: freelancerJobIds, refetch: refetchFreelancer, isLoading: loadingF } = useReadContract({
    address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJobsByFreelancer',
    args: [me], chainId: ARC_CHAIN_ID,
  })
  const { data: clientJobIds, refetch: refetchClient, isLoading: loadingC } = useReadContract({
    address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJobsByClient',
    args: [me], chainId: ARC_CHAIN_ID,
  })

  const ids = ((tab === 'freelancer' ? freelancerJobIds : clientJobIds) ?? []).slice(-MAX_JOBS_SHOWN).reverse()
  const { data: jobResults, refetch: refetchJobs, isLoading: loadingJobs, isError: jobsError } = useReadContracts({
    contracts: ids.map((id) => ({
      address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJob' as const,
      args: [id] as const, chainId: ARC_CHAIN_ID,
    })),
    query: { enabled: ids.length > 0 },
  })

  function refresh() {
    void refetchBalance()
    void refetchFreelancer()
    void refetchClient()
    void refetchJobs()
  }

  const balanceFormatted = usdcBalance !== undefined
    ? Amount.fromRaw(usdcBalance, usdcDecimalsFor(ARC_CHAIN_ID)).toFixed(2)
    : '—'
  const listLoading = (tab === 'freelancer' ? loadingF : loadingC) || (ids.length > 0 && loadingJobs)

  return (
    <div>
      <ClaimBanner address={me} />

      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--subtle)', letterSpacing: '0.07em' }}>ESCROW USDC</p>
          <p className="tabular-nums text-sm font-bold" style={{ color: 'var(--ink)' }}>
            {balanceFormatted} <span className="text-xs font-medium" style={{ color: 'var(--subtle)' }}>{t('escrowAvailable')}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={refresh} aria-label={t('escrowRetry')} className="size-11 flex items-center justify-center rounded-xl"
            style={{ background: 'var(--surface-muted)' }}>
            <RefreshCw className="size-4" style={{ color: 'var(--muted)' }} />
          </button>
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3 min-h-11 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'var(--accent)' }}>
            <Plus className="size-4" />
            {t('escrowCreateJob')}
          </button>
        </div>
      </div>

      <div className="flex gap-1 p-1 rounded-xl mb-3" style={{ background: 'var(--surface-muted)' }}>
        {(['freelancer', 'client'] as const).map((tabKey) => (
          <button key={tabKey} onClick={() => setTab(tabKey)}
            className="flex-1 min-h-10 rounded-lg text-xs font-semibold transition-all"
            style={{
              background: tab === tabKey ? 'var(--surface-strong)' : 'transparent',
              color: tab === tabKey ? 'var(--ink)' : 'var(--muted)',
              boxShadow: tab === tabKey ? '0 1px 4px rgba(18,45,69,0.08)' : 'none',
            }}>
            {tabKey === 'freelancer' ? t('escrowTabReceive') : t('escrowTabPay')}
          </button>
        ))}
      </div>

      {listLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => <div key={i} className="rounded-2xl animate-pulse" style={{ background: 'var(--surface-muted)', height: 88 }} />)}
        </div>
      ) : jobsError ? (
        <div className="text-center py-8">
          <p className="text-sm mb-3" style={{ color: 'var(--muted)' }}>{t('escrowLoadError')}</p>
          <button onClick={refresh} className="px-4 min-h-10 rounded-xl text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>
            {t('escrowRetry')}
          </button>
        </div>
      ) : ids.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
            {tab === 'freelancer' ? t('escrowEmptyFreelancer') : t('escrowEmptyClient')}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--subtle)' }}>
            {tab === 'freelancer' ? t('escrowEmptyHintFreelancer') : t('escrowEmptyHintClient')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {ids.map((jobId, i) => {
            const job = jobResults?.[i]?.result
            return job
              ? <JobCard key={String(jobId)} job={job} tab={tab} now={now} onSelect={() => setSelectedJobId(jobId)} />
              : <div key={String(jobId)} className="rounded-2xl animate-pulse" style={{ background: 'var(--surface-muted)', height: 88 }} />
          })}
        </div>
      )}

      <CreateJobSheet
        open={showCreate}
        onClose={() => setShowCreate(false)}
        address={address}
        onSuccess={() => { setShowCreate(false); refresh() }}
      />
      {selectedJobId !== null && (
        <JobDetailSheet
          open={selectedJobId !== null}
          onClose={() => setSelectedJobId(null)}
          jobId={selectedJobId}
          viewerAddress={address}
          onAction={() => { setSelectedJobId(null); refresh() }}
        />
      )}
    </div>
  )
}

interface JobData {
  jobId: bigint; client: string; freelancer: string
  amount: bigint; autoReleaseAt: bigint
  status: number; description: string
}

function JobCard({ job, tab, now, onSelect }: { job: JobData; tab: 'freelancer' | 'client'; now: number; onSelect: () => void }) {
  const t = useT()
  const statusKey = JOB_STATUS_LABEL[job.status]
  const counterparty = tab === 'freelancer' ? job.client : job.freelancer
  const isAutoReleaseReady = now >= Number(job.autoReleaseAt)
  const { lang } = useLang()
  const secondsLeft = Number(job.autoReleaseAt) - now
  const urgency = urgencyOf(secondsLeft)

  return (
    <motion.button
      onClick={onSelect}
      className="w-full rounded-2xl px-4 py-3.5 text-left transition-shadow hover:shadow-md"
      style={{
        background: 'var(--surface)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1.5px solid var(--border)',
        boxShadow: '0 2px 8px rgba(18,45,69,0.05)',
      }}
      whileTap={{ scale: 0.98 }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--ink)' }}>
            {job.description || `Job #${String(job.jobId)}`}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[11px] mono" style={{ color: 'var(--muted)' }}>{formatAddr(counterparty)}</span>
            {isAutoReleaseReady && job.status <= 2 && (
              <span className="flex items-center gap-0.5 text-[10px]" style={{ color: '#c47c00' }}>
                <Clock className="size-2.5" /> {t('escrowAutoReleaseReady')}
              </span>
            )}
            {!isAutoReleaseReady && job.status >= 1 && job.status <= 2 && (
              <span className="flex items-center gap-0.5 text-[10px] font-semibold"
                style={{ color: urgency === 'urgent' ? '#a03020' : urgency === 'soon' ? '#c47c00' : 'var(--subtle)' }}>
                <Clock className="size-2.5" /> {t('escrowTimeLeft').replace('{time}', formatTimeLeft(secondsLeft, lang))}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className="tabular-nums text-sm font-bold" style={{ color: 'var(--ink)' }}>
            {formatAmount(job.amount)} <span className="text-xs font-medium" style={{ color: 'var(--subtle)' }}>USDC</span>
          </span>
          <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ background: JOB_STATUS_COLOR[statusKey], color: JOB_STATUS_TEXT[statusKey] }}>
            {t(`status${statusKey}` as TKeys)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--subtle)' }}>
          {tab === 'freelancer' ? <ArrowDownLeft className="size-3" /> : <ArrowUpRight className="size-3" />}
          {tab === 'freelancer' ? t('escrowDirIn') : t('escrowDirOut')}
        </div>
        <span className="text-[11px]" style={{ color: 'var(--subtle)' }}>Job #{String(job.jobId)}</span>
      </div>
    </motion.button>
  )
}
