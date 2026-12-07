/**
 * RecoverySheet — turn on wallet recovery: create a 12-word phrase, confirm the user saved it,
 * then register its address onchain. The phrase is shown once and never stored.
 */
import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, KeyRound, CheckCircle2, Copy, Check, AlertTriangle } from 'lucide-react'
import { generateRecoveryPhrase, enableRecovery } from '@/wallet'
import { useActiveWallet } from '@/lib/activeWallet'
import { describeTxError } from '@/lib/txError'
import { useT, useLang } from '@/i18n'

const spectral = 'linear-gradient(90deg,#5fbeff,#af8ff4,#f05c6b,#ffcd83,#7ef1b3)'

type Step = 'intro' | 'show' | 'verify' | 'done'

interface Props {
  open: boolean
  onClose: () => void
  onEnabled: () => void
}

function pickPositions(): number[] {
  const set = new Set<number>()
  const buf = new Uint32Array(8)
  crypto.getRandomValues(buf)
  for (const n of buf) { set.add(n % 12); if (set.size === 3) break }
  for (let i = 0; set.size < 3; i++) set.add(i)
  return [...set].sort((a, b) => a - b)
}

export default function RecoverySheet({ open, onClose, onEnabled }: Props) {
  const t = useT()
  const { lang } = useLang()
  const { passkeyAccount } = useActiveWallet()
  const [step, setStep] = useState<Step>('intro')
  const [phrase, setPhrase] = useState('')
  const [positions, setPositions] = useState<number[]>([0, 1, 2])
  const [answers, setAnswers] = useState<string[]>(['', '', ''])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const words = useMemo(() => (phrase ? phrase.split(' ') : []), [phrase])

  // Wipe everything when the sheet closes.
  useEffect(() => {
    if (open) return
    setStep('intro'); setPhrase(''); setAnswers(['', '', '']); setError(''); setBusy(false); setCopied(false)
  }, [open])

  function generate() {
    setPhrase(generateRecoveryPhrase())
    setPositions(pickPositions())
    setAnswers(['', '', ''])
    setError('')
    setStep('show')
  }

  async function copy() {
    await navigator.clipboard.writeText(phrase)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function confirm() {
    setError('')
    const ok = positions.every((pos, i) => answers[i].trim().toLowerCase() === words[pos])
    if (!ok) { setError(t('recoveryVerifyWrong')); return }
    if (!passkeyAccount) return
    setBusy(true)
    try {
      await enableRecovery(passkeyAccount, phrase)
      setPhrase('')
      setStep('done')
      onEnabled()
    } catch (e) {
      console.error('[SubOne] enable recovery failed:', e instanceof Error ? e.message : 'unknown')
      setError(describeTxError(e, lang))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => { if (!busy) onClose() }} />
          <motion.div
            role="dialog" aria-modal="true" aria-label={t('recoveryTitle')}
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl overflow-hidden"
            style={{ background: 'var(--bg-gradient)', maxHeight: '92dvh', overflowY: 'auto' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            <div className="h-1 w-full" style={{ background: spectral }} />
            <div className="p-5 max-w-md mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>{t('recoveryTitle')}</h2>
                <button onClick={onClose} disabled={busy} aria-label={t('passkeyClose')}
                  className="size-11 flex items-center justify-center rounded-full" style={{ background: 'var(--surface-muted)' }}>
                  <X className="size-4" style={{ color: 'var(--muted)' }} />
                </button>
              </div>

              {step === 'intro' && (
                <div className="space-y-3">
                  <p className="text-sm text-pretty" style={{ color: 'var(--ink-2)' }}>{t('recoveryIntro')}</p>
                  <ul className="space-y-2 text-xs" style={{ color: 'var(--ink-2)' }}>
                    <li className="flex gap-2"><AlertTriangle className="size-4 shrink-0" style={{ color: '#a35f00' }} />{t('recoveryRule1')}</li>
                    <li className="flex gap-2"><AlertTriangle className="size-4 shrink-0" style={{ color: '#a35f00' }} />{t('recoveryRule2')}</li>
                  </ul>
                  <PrimaryButton onClick={generate}><KeyRound className="size-5" />{t('recoveryGenerate')}</PrimaryButton>
                </div>
              )}

              {step === 'show' && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--muted)' }}>{t('recoveryYourPhrase')}</p>
                  <ol className="grid grid-cols-3 gap-2">
                    {words.map((w, i) => (
                      <li key={i} className="rounded-xl px-2.5 py-2 text-sm mono flex gap-1.5"
                        style={{ background: 'var(--surface-strong)', border: '1px solid var(--border)', color: 'var(--ink)' }}>
                        <span className="text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>{i + 1}</span>{w}
                      </li>
                    ))}
                  </ol>
                  <button onClick={() => { void copy() }} className="min-h-11 text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? t('recoveryCopied') : t('recoveryCopy')}
                  </button>
                  <p className="text-xs" style={{ color: '#a35f00' }}>{t('recoveryRule1')}</p>
                  <PrimaryButton onClick={() => setStep('verify')}>{t('recoverySaved')}</PrimaryButton>
                </div>
              )}

              {step === 'verify' && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>{t('recoveryVerifyTitle')}</p>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>{t('recoveryVerifyDesc')}</p>
                  {positions.map((pos, i) => (
                    <label key={pos} className="block">
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>{t('recoveryWordN').replace('{n}', String(pos + 1))}</span>
                      <input value={answers[i]} autoComplete="off" autoCapitalize="none" spellCheck={false}
                        onChange={e => setAnswers(a => a.map((v, j) => (j === i ? e.target.value : v)))}
                        className="mt-1 w-full rounded-2xl px-4 py-3 text-sm outline-none mono"
                        style={{ background: 'var(--surface-strong)', border: '1.5px solid var(--border)', color: 'var(--ink)' }} />
                    </label>
                  ))}
                  {error && <p role="alert" className="rounded-2xl p-3 text-xs" style={{ background: 'rgba(200,60,40,0.08)', color: '#a03020' }}>{error}</p>}
                  <PrimaryButton onClick={() => { void confirm() }} disabled={busy}>
                    {busy ? <Loader2 className="size-5 animate-spin" /> : null}
                    {busy ? t('recoveryRegistering') : t('recoveryConfirmCta')}
                  </PrimaryButton>
                  <button onClick={() => { setStep('show'); setError('') }} disabled={busy} className="w-full min-h-11 text-sm" style={{ color: 'var(--muted)' }}>
                    {t('recoveryBack')}
                  </button>
                </div>
              )}

              {step === 'done' && (
                <div className="text-center space-y-3 py-4">
                  <div className="size-16 rounded-3xl mx-auto flex items-center justify-center" style={{ background: 'rgba(26,128,71,0.10)' }}>
                    <CheckCircle2 className="size-8" style={{ color: 'var(--success)' }} />
                  </div>
                  <h3 className="display text-xl font-bold" style={{ color: 'var(--ink)' }}>{t('recoveryDoneTitle')}</h3>
                  <p className="text-sm text-pretty" style={{ color: 'var(--ink-2)' }}>{t('recoveryDoneDesc')}</p>
                  <PrimaryButton onClick={onClose}>{t('passkeyClose')}</PrimaryButton>
                </div>
              )}
              <div className="h-4" />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="w-full min-h-12 rounded-2xl py-4 font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
      style={{ background: 'var(--accent-gradient)' }}>
      {children}
    </button>
  )
}
