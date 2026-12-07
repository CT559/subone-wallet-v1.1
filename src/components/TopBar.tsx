import { Sun, Moon, Languages } from 'lucide-react'
import { useLang, useTheme, type Lang } from '@/i18n'

export default function TopBar() {
  const { lang, setLang } = useLang()
  const { dark, toggle } = useTheme()

  return (
    <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
      {/* Language toggle */}
      <div className="flex items-center gap-1 rounded-full px-1 py-1"
        style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
        <Languages className="size-3.5 mx-1" style={{ color: 'var(--subtle)' }} />
        {(['vi', 'en'] as Lang[]).map(l => (
          <button key={l}
            onClick={() => setLang(l)}
            className="px-2.5 py-1 rounded-full text-xs font-semibold transition-all"
            style={{
              background: lang === l ? 'var(--accent)' : 'transparent',
              color: lang === l ? 'white' : 'var(--subtle)',
            }}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      {/* Dark/Light toggle */}
      <button
        onClick={toggle}
        className="p-2 rounded-full transition-all"
        style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
        {dark
          ? <Sun className="size-4" style={{ color: 'var(--subtle)' }} />
          : <Moon className="size-4" style={{ color: 'var(--subtle)' }} />}
      </button>
    </div>
  )
}
