/**
 * EscrowSteps — real-time progress for approve + createJob, driven by wallet and chain state.
 */
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useT } from '@/i18n'
import type { useEscrowPayment } from '@/hooks/useEscrowPayment'

export default function EscrowSteps({ pay, amount }: { pay: ReturnType<typeof useEscrowPayment>; amount: string }) {
  const t = useT()
  const hint = pay.signing ? t('payWalletPrompt') : pay.confirming ? t('payConfirming') : ''

  return (
    <div className="rounded-3xl p-4 space-y-2" style={{ background: 'var(--surface-strong)', border: '1px solid var(--border)' }}>
      {pay.batched ? (
        <StepRow done={false} active label={t('payStepBatched')} hint={hint} />
      ) : (
        <>
          {pay.skippedApprove
            ? <p className="text-[11px] px-2" style={{ color: 'var(--muted)' }}>{t('payStepApproveDone')}</p>
            : (
              <StepRow done={pay.phase !== 'approving'} active={pay.phase === 'approving'}
                label={`${t('payStepApprove')} (${amount} USDC)`} hint={hint} />
            )}
          <StepRow done={false} active={pay.phase === 'creating'} label={t('payStepCreate')} hint={hint} />
        </>
      )}
    </div>
  )
}

function StepRow({ done, active, label, hint }: { done: boolean; active: boolean; label: string; hint: string }) {
  return (
    <div className="flex items-start gap-3 p-2">
      <div className="mt-0.5">
        {done ? <CheckCircle2 className="size-5" style={{ color: 'var(--success)' }} />
          : active ? <Loader2 className="size-5 animate-spin" style={{ color: 'var(--accent)' }} />
            : <div className="size-5 rounded-full border-2" style={{ borderColor: 'var(--border)' }} />}
      </div>
      <div>
        <p className="text-sm font-semibold" style={{ color: active || done ? 'var(--ink)' : 'var(--muted)' }}>{label}</p>
        {active && hint && <p className="text-[11px] font-medium" style={{ color: 'var(--accent-hover)' }}>{hint}</p>}
      </div>
    </div>
  )
}
