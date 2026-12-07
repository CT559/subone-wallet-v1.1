/**
 * PasskeySheet — create a wallet with a passkey (Face ID / fingerprint), sign back in,
 * or recover a wallet with the 12-word recovery phrase.
 */
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Fingerprint, Loader2, ShieldAlert } from 'lucide-react'
import {
  registerPasskey, loginPasskey, recoverWithPhrase, isValidRecoveryPhrase, isPasskeyConfigured,
} from '@/wallet'
import { useActiveWallet } from '@/lib/activeWallet'
import { describeTxError } from '@/lib/txError'
import { useT, useLang } from '@/i18n'

const spectral = 'linear-gradient(90deg,#5fbeff,#af8ff4,#f05c6b,#ffcd83,#7ef1b3)'

type Mode = 'login' | 'register' | 'recover'

interface Props {
  open: boolean
  onClose: () => void
  /** Which form to show first. */
  initialMode?: 'login' | 'register'
}

export default function PasskeySheet({ open, onClose, initialMode = 'login' }: Props) {
  const t = useT()
  const { lang } = useLang()
  const { signInPasskey } = useActiveWallet()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [username, setUsername] = useState('')
  const [phrase, setPhrase] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) { setMode(initialMode); setError('') }
    else setPhrase('') // never keep a recovery phrase around once the sheet is closed
  }, [open, initialMode])

  async function submit() {
    setError('')
    const name = username.trim()
    if (mode === 'register' && !name) { setError(t('passkeyNameRequired')); return }
    if (mode === 'recover' && !isValidRecoveryPhrase(phrase)) { setError(t('recoverPhraseInvalid')); return }
    setLoading(true)
    try {
      if (mode === 'register') {
        const account = await registerPasskey(name)
        localStorage.setItem('subone_display_name', name)
        signInPasskey(account)
      } else if (mode === 'recover') {
        const account = await recoverWithPhrase(phrase, name)
        if (name) localStorage.setItem('subone_display_name', name)
        setPhrase('')
        signInPasskey(account)
      } else {
        signInPasskey(await loginPasskey())
      }
      onClose()
    } catch (e) {
      console.error('[SubOne] passkey error:', e instanceof Error ? e.message : 'unknown')
      setError(describeTxError(e, lang))
    } finally {
      setLoading(false)
    }
  }

  const registering = mode === 'register'
  const recovering = mode === 'recover'
  const cta = recovering
    ? (loading ? t('recoverRunning') : t('recoverCta'))
    : registering
      ? (loading ? t('passkeyRegistering') : t('passkeyCreate'))
      : (loading ? t('passkeyAuthenticating') : t('passkeyLogin'))

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => { if (!loading) onClose() }} />
          <motion.div
            role="dialog" aria-modal="true" aria-label={t('passkeyTitle')}
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl overflow-hidden"
            style={{ background: 'var(--bg-gradient)', maxHeight: '92dvh', overflowY: 'auto' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            <div className="h-1 w-full" style={{ background: spectral }} />
            <div className="p-5 max-w-md mx-auto">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>{t('passkeyTitle')}</h2>
                  <p className="text-xs mt-1 text-pretty" style={{ color: 'var(--subtle)' }}>
                    {recovering ? t('recoverNote') : t('passkeyDesc')}
                  </p>
                </div>
                <button onClick={onClose} disabled={loading} aria-label={t('passkeyClose')}
                  className="size-11 flex items-center justify-center rounded-full shrink-0" style={{ background: 'var(--surface-muted)' }}>
                  <X className="size-4" style={{ color: 'var(--muted)' }} />
                </button>
              </div>

              {!isPasskeyConfigured ? (
                <p className="rounded-2xl p-4 text-sm" style={{ background: 'rgba(255,149,0,0.10)', color: '#7a4d00' }}>
                  {t('passkeyNeedKey')}
                </p>
              ) : (
                <div className="space-y-3">
                  {recovering && (
                    <label className="block">
                      <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--muted)' }}>{t('recoverPhraseLabel')}</span>
                      <textarea value={phrase} onChange={e => setPhrase(e.target.value)} rows={3}
                        autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus
                        className="mt-1.5 w-full rounded-2xl px-4 py-3.5 text-sm outline-none mono"
                        style={{ background: 'var(--surface-strong)', border: '1.5px solid var(--border)', color: 'var(--ink)' }} />
                    </label>
                  )}
                  {(registering || recovering) && (
                    <label className="block">
                      <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--muted)' }}>{t('passkeyNameLabel')}</span>
                      <input value={username} onChange={e => setUsername(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && !recovering) void submit() }}
                        placeholder={t('passkeyNamePlaceholder')} autoFocus={registering} maxLength={40}
                        className="mt-1.5 w-full rounded-2xl px-4 py-3.5 text-sm outline-none"
                        style={{ background: 'var(--surface-strong)', border: '1.5px solid var(--border)', color: 'var(--ink)' }} />
                    </label>
                  )}

                  {error && (
                    <p role="alert" className="rounded-2xl p-3 text-xs leading-relaxed" style={{ background: 'rgba(200,60,40,0.08)', color: '#a03020' }}>
                      {error}
                    </p>
                  )}

                  <button onClick={() => { void submit() }} disabled={loading}
                    className="w-full min-h-12 rounded-2xl py-4 font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
                    style={{ background: 'var(--accent-gradient)' }}>
                    {loading ? <Loader2 className="size-5 animate-spin" /> : <Fingerprint className="size-5" />}
                    {cta}
                  </button>

                  <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }} disabled={loading}
                    className="w-full min-h-11 text-sm font-medium" style={{ color: 'var(--accent)' }}>
                    {mode === 'login' ? t('passkeyNew') : mode === 'register' ? t('passkeyHaveWallet') : t('recoveryBack')}
                  </button>
                  {mode === 'login' && (
                    <button onClick={() => { setMode('recover'); setError('') }} disabled={loading}
                      className="w-full min-h-11 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      {t('recoverLink')}
                    </button>
                  )}

                  <div className="flex items-start gap-2.5 rounded-2xl p-3" style={{ background: 'var(--surface-muted)' }}>
                    <ShieldAlert className="size-4 mt-0.5 shrink-0" style={{ color: 'var(--muted)' }} />
                    <p className="text-[11px] leading-relaxed text-pretty" style={{ color: 'var(--ink-2)' }}>{t('passkeyWarn')}</p>
                  </div>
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
