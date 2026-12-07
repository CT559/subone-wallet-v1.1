/**
 * ReceiveSheet — wallet address + shareable escrow payment link with QR. Fully i18n.
 */
import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, QrCode, ExternalLink, Share2 } from 'lucide-react'
import QRCode from 'qrcode'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { buildShareLink } from '@/lib/share'
import {
  buildPayPath, isValidAmount, newInvoiceRef, MAX_NOTE_LENGTH, DEFAULT_RELEASE_DAYS,
} from '@/lib/payLink'
import { useT } from '@/i18n'

const ARC_CHAIN_ID = 5042002
const spectral = 'linear-gradient(90deg,#5fbeff,#af8ff4,#f05c6b,#ffcd83,#7ef1b3)'
const DAY_CHOICES = [7, 14, 30, 60, 90]

interface Props {
  open: boolean
  onClose: () => void
  address: string
  displayName: string
}

export default function ReceiveSheet({ open, onClose, address }: Props) {
  const t = useT()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [days, setDays] = useState(DEFAULT_RELEASE_DAYS)
  const [ref, setRef] = useState(() => newInvoiceRef())
  const [copied, setCopied] = useState<'addr' | 'link' | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [link, setLink] = useState('')

  const amountOk = isValidAmount(amount)
  const explorerUrl = buildAddressExplorerUrl(ARC_CHAIN_ID, address)

  // A fresh invoice reference each time the sheet opens.
  useEffect(() => { if (open) setRef(newInvoiceRef()) }, [open])

  const path = useMemo(() => (amountOk
    ? buildPayPath({ freelancer: address as `0x${string}`, amount, note: note.trim(), days, ref })
    : ''), [amountOk, address, amount, note, days, ref])

  // The share base is async (Studio preview vs deployed): resolve it into state, never inside a click.
  useEffect(() => {
    let cancelled = false
    if (!open || !path) { setLink(''); return }
    void buildShareLink(path).then((url) => { if (!cancelled) setLink(url) }).catch(() => { if (!cancelled) setLink('') })
    return () => { cancelled = true }
  }, [open, path])

  useEffect(() => {
    if (!open || !address) return
    QRCode.toDataURL(link || address, { width: 200, margin: 2, color: { dark: '#0d2d6b', light: '#ffffff' } })
      .then(setQrDataUrl).catch(() => setQrDataUrl(''))
  }, [open, address, link])

  async function copy(text: string, which: 'addr' | 'link') {
    await navigator.clipboard.writeText(text)
    setCopied(which)
    setTimeout(() => setCopied(null), 2000)
  }

  async function share() {
    if (!link) return
    try { await navigator.share({ title: 'SubOne', url: link }) } catch { await copy(link, 'link') }
  }

  const canShare = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} />
          <motion.div
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl overflow-hidden"
            style={{ background: 'var(--bg-gradient)', maxHeight: '92dvh', overflowY: 'auto' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            <div className="h-1 w-full" style={{ background: spectral }} />
            <div className="p-5 max-w-md mx-auto">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>{t('receiveTitle')}</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--subtle)' }}>{t('receiveSubtitle')}</p>
                </div>
                <button onClick={onClose} className="p-2 rounded-full" style={{ background: 'var(--surface-muted)' }}>
                  <X className="size-4" style={{ color: 'var(--muted)' }} />
                </button>
              </div>

              {qrDataUrl && (
                <div className="flex justify-center mb-5">
                  <div className="p-3 rounded-2xl shadow-sm" style={{ background: 'white', border: '1.5px solid var(--border)' }}>
                    <img src={qrDataUrl} alt="QR Code" className="w-44 h-44" />
                  </div>
                </div>
              )}

              <div className="rounded-2xl p-4 mb-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold tracking-wide" style={{ color: 'var(--subtle)', letterSpacing: '0.07em' }}>
                    {t('receiveAddrLabel')}
                  </span>
                  <a href={explorerUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs" style={{ color: 'var(--accent)' }}>
                    ArcScan <ExternalLink className="size-3" />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <span className="mono text-xs flex-1 truncate" style={{ color: 'var(--ink-2)' }}>{address}</span>
                  <button onClick={() => { void copy(address, 'addr') }}
                    className="p-1.5 rounded-lg flex-shrink-0"
                    style={{ background: copied === 'addr' ? 'rgba(26,128,71,0.1)' : 'var(--surface-muted)' }}>
                    {copied === 'addr'
                      ? <Check className="size-3.5" style={{ color: 'var(--success)' }} />
                      : <Copy className="size-3.5" style={{ color: 'var(--muted)' }} />}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl p-4 mb-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold tracking-wide mb-1" style={{ color: 'var(--subtle)', letterSpacing: '0.07em' }}>
                  {t('receiveRequestLabel')}
                </p>
                <p className="text-[11px] mb-3 text-pretty" style={{ color: 'var(--muted)' }}>{t('receiveEscrowHint')}</p>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 rounded-xl px-3 py-2.5"
                    style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
                    <span className="text-sm font-medium" style={{ color: 'var(--subtle)' }}>$</span>
                    <input type="text" inputMode="decimal" placeholder={t('receiveAmountPlaceholder')} value={amount}
                      onChange={e => setAmount(e.target.value.replace(',', '.').trim())}
                      className="flex-1 bg-transparent text-sm outline-none tabular-nums"
                      style={{ color: 'var(--ink)', fontFamily: 'DM Sans' }} />
                    <span className="text-xs font-medium" style={{ color: 'var(--subtle)' }}>USDC</span>
                  </div>
                  <input placeholder={t('receiveNotePlaceholder')} value={note} maxLength={MAX_NOTE_LENGTH}
                    onChange={e => setNote(e.target.value)}
                    className="rounded-xl px-3 py-2.5 text-sm outline-none"
                    style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)', color: 'var(--ink)', fontFamily: 'DM Sans' }} />
                  <p className="text-[10px] ml-1" style={{ color: 'var(--muted)' }}>{t('receivePublicNote')}</p>
                  <p className="text-[11px] font-semibold mt-1" style={{ color: 'var(--muted)' }}>{t('receiveDaysLabel')}</p>
                  <div className="flex gap-2 flex-wrap">
                    {DAY_CHOICES.map(d => (
                      <button key={d} onClick={() => setDays(d)}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold min-h-8"
                        style={days === d ? { background: 'var(--accent)', color: 'white' } : { background: 'var(--surface-muted)', color: 'var(--ink-2)' }}>
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {link && (
                <p className="mono text-[11px] break-all rounded-xl px-3 py-2 mb-3"
                  style={{ background: 'var(--surface-muted)', color: 'var(--ink-2)' }}>{link}</p>
              )}

              <div className="flex gap-2">
                <button onClick={() => void copy(link, 'link')} disabled={!link}
                  className="flex-1 min-h-12 rounded-2xl py-4 flex items-center justify-center gap-2 font-semibold disabled:opacity-40"
                  style={{ background: 'var(--accent-gradient)', color: 'white', fontFamily: 'DM Sans' }}>
                  {copied === 'link'
                    ? <><Check className="size-4" /> {t('receiveCopied')}</>
                    : <><QrCode className="size-4" /> {t('receiveCopyLink')}</>}
                </button>
                {canShare && (
                  <button onClick={() => void share()} disabled={!link} aria-label={t('receiveShare')}
                    className="min-h-12 px-4 rounded-2xl flex items-center justify-center disabled:opacity-40"
                    style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}>
                    <Share2 className="size-4" />
                  </button>
                )}
              </div>
              {path && (
                <a href={path} className="block text-center text-xs font-semibold mt-3 min-h-8 leading-8"
                  style={{ color: 'var(--accent)' }}>
                  {t('receivePreview')}
                </a>
              )}
              {!amountOk && (
                <p className="text-center text-xs mt-2" style={{ color: 'var(--subtle)' }}>{t('receiveNeedAmount')}</p>
              )}
              <div className="h-6" />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
