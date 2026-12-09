/**
 * AuthButtons — the two ways in: Passkey (Face ID / fingerprint) or a browser wallet.
 */
import { Suspense, lazy, useState } from 'react'
import { ConnectKitButton } from 'connectkit'
import { Fingerprint, Wallet } from 'lucide-react'
import { useEverOpen } from '@/hooks/useEverOpen'

const PasskeySheet = lazy(() => import('./PasskeySheet'))
import { loadCredential } from '@/lib/passkeyStore'
import { useT } from '@/i18n'

export default function AuthButtons({ connectLabel }: { connectLabel?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const everOpen = useEverOpen(open)

  return (
    <div className="flex flex-col gap-3">
      <button onClick={() => setOpen(true)}
        className="w-full min-h-12 py-4 rounded-2xl font-semibold text-white flex items-center justify-center gap-2 shadow-lg"
        style={{ background: 'var(--accent-gradient)', fontFamily: 'DM Sans', boxShadow: '0 4px 20px rgba(26,58,143,0.35)' }}>
        <Fingerprint className="size-5" />
        {t('passkeyLogin')}
      </button>

      <p className="text-center text-xs" style={{ color: 'var(--subtle)' }}>{t('passkeyOrWallet')}</p>

      <ConnectKitButton.Custom>
        {({ show }) => (
          <button onClick={show}
            className="w-full min-h-12 py-3.5 rounded-2xl font-semibold flex items-center justify-center gap-2"
            style={{ background: 'var(--surface-strong)', color: 'var(--ink)', border: '1.5px solid var(--border)', fontFamily: 'DM Sans' }}>
            <Wallet className="size-5" />
            {connectLabel ?? t('connectWallet')}
          </button>
        )}
      </ConnectKitButton.Custom>

      <Suspense fallback={null}>
        {everOpen && <PasskeySheet open={open} onClose={() => setOpen(false)} initialMode={loadCredential() ? 'login' : 'register'} />}
      </Suspense>
    </div>
  )
}
