/**
 * SubOne — App root.
 * Landing: logo + features + ConnectKit button + lang/theme controls.
 * After connect: WalletHome.
 */
import { Suspense, lazy } from 'react'
import { Zap, DollarSign, Shield } from 'lucide-react'
import WalletHome from './components/WalletHome'
import TopBar from './components/TopBar'
import AuthButtons from './components/AuthButtons'
import { useActiveWallet } from './lib/activeWallet'
import { useT } from './i18n'
import { LOGO_FULL } from './assets/logoFull'

const PayPage = lazy(() => import('./components/PayPage'))

const spectral = 'linear-gradient(90deg,#5fbeff,#af8ff4,#f05c6b,#ffcd83,#7ef1b3)'

function Landing() {
  const t = useT()

  const features = [
    { icon: <Zap className="size-4" />, text: t('feat1') },
    { icon: <DollarSign className="size-4" />, text: t('feat2') },
    { icon: <Shield className="size-4" />, text: t('feat3') },
  ]

  return (
    <div className="relative min-h-dvh flex flex-col items-center justify-between px-4 py-10"
      style={{ background: 'var(--bg-gradient)' }}>

      <TopBar />

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm w-full gap-8">
        <div className="flex flex-col items-center gap-3">
          {/* Logo — lớn, nổi bật */}
          <div className="w-36 h-36 rounded-3xl overflow-hidden shadow-2xl flex items-center justify-center"
            style={{ background: 'var(--accent-gradient)', padding: '2px' }}>
            <div className="w-full h-full rounded-3xl overflow-hidden flex items-center justify-center bg-white">
              <img
                src={LOGO_FULL}
                alt="SubOne"
                className="w-full h-full object-contain"
                onError={e => {
                  const el = e.currentTarget
                  el.style.display = 'none'
                  const fallback = el.nextElementSibling as HTMLElement | null
                  if (fallback) fallback.style.display = 'flex'
                }}
              />
              <span className="hidden text-white font-bold text-3xl w-full h-full items-center justify-center"
                style={{ fontFamily: 'Space Grotesk', background: 'var(--accent-gradient)', display: 'none' }}>
                S1
              </span>
            </div>
          </div>
          <div>
            <h1 className="display text-3xl font-bold tracking-tight" style={{ color: 'var(--ink)', letterSpacing: '-0.03em' }}>
              SubOne
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              {t('tagline')}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 w-full">
          {features.map(({ icon, text }) => (
            <div key={text}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-left"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ color: 'var(--accent)' }}>{icon}</span>
              <span className="text-sm" style={{ color: 'var(--ink-2)' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Connect area */}
      <div className="w-full max-w-sm flex flex-col gap-3">
        <div className="h-0.5 rounded-full mb-1" style={{ background: spectral }} />

        <AuthButtons />

        <p className="text-center text-xs" style={{ color: 'var(--subtle)' }}>
          {t('walletSupport')}
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const { address, ready } = useActiveWallet()
  if (window.location.pathname.replace(/\/+$/, '') === '/pay') return <Suspense fallback={null}><PayPage /></Suspense>
  if (!ready) return <div className="min-h-dvh" style={{ background: 'var(--bg-gradient)' }} />
  if (!address) return <Landing />
  return <WalletHome address={address} />
}
