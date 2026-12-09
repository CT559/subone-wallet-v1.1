/**
 * Invoice export: a printable invoice built from a finished escrow job.
 * Every value is escaped before it is written into the print window, because the job
 * description is public onchain data that anyone can set. The print document also carries a
 * Content-Security-Policy that blocks scripts, as a second line of defence.
 */
import { useState } from 'react'
import { FileText, X, Printer } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useT } from '@/i18n'

const ARC_CHAIN_ID = 5042002
const spectral = 'linear-gradient(90deg, #5fbeff, #af8ff4, #f05c6b, #ffcd83, #7ef1b3)'

export interface InvoiceData {
  invoiceNumber: string
  date: string
  freelancer: string
  client: string
  description: string
  grossUsdc: string
  feeUsdc: string
  netUsdc: string
  feePercent: string
  contract: string
}

interface Props {
  open: boolean
  onClose: () => void
  invoice: InvoiceData | null
}

interface Labels {
  title: string; number: string; date: string; from: string; to: string; service: string
  gross: string; fee: string; net: string; contract: string; notice: string
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildInvoiceHtml(inv: InvoiceData, l: Labels): string {
  const row = (label: string, value: string, strong = false) =>
    `<tr><td class="k">${esc(label)}</td><td class="v${strong ? ' strong' : ''}">${esc(value)}</td></tr>`
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${esc(l.title)} ${esc(inv.invoiceNumber)}</title>
<style>
  body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#122d45;margin:40px auto;max-width:640px;padding:0 20px}
  h1{font-size:26px;margin:0 0 4px} .sub{color:#5b6b7b;font-size:13px;margin-bottom:28px}
  table{width:100%;border-collapse:collapse} td{padding:10px 0;border-bottom:1px solid #e3e9ef;font-size:14px;vertical-align:top}
  .k{color:#5b6b7b;width:38%} .v{word-break:break-all} .strong{font-weight:700;font-size:16px}
  .notice{margin-top:28px;font-size:11px;line-height:1.6;color:#5b6b7b}
</style></head><body>
<h1>${esc(l.title)}</h1>
<div class="sub">SubOne · Arc Testnet</div>
<table>
${row(l.number, inv.invoiceNumber)}
${row(l.date, inv.date)}
${row(l.from, inv.freelancer)}
${row(l.to, inv.client)}
${row(l.service, inv.description)}
${row(l.gross, `${inv.grossUsdc} USDC`)}
${row(l.fee, `${inv.feeUsdc} USDC`)}
${row(l.net, `${inv.netUsdc} USDC`, true)}
${row(l.contract, inv.contract)}
</table>
<p class="notice">${esc(l.notice)}</p>
</body></html>`
}

export default function InvoiceExport({ open, onClose, invoice }: Props) {
  const t = useT()
  const [generating, setGenerating] = useState(false)

  const labels: Labels = {
    title: t('invoiceTitle'), number: t('invoiceNumber'), date: t('invoiceDate'),
    from: t('invoiceFrom'), to: t('invoiceTo'), service: t('invoiceService'),
    gross: t('invoiceGross'), fee: t('invoiceFee').replace('{p}', invoice?.feePercent ?? ''),
    net: t('invoiceNet'), contract: t('invoiceContract'), notice: t('invoiceNotice'),
  }

  function handlePrint() {
    if (!invoice) return
    setGenerating(true)
    const win = window.open('', '_blank')
    if (!win) {
      toast.error(t('invoiceBlocked'))
      setGenerating(false)
      return
    }
    win.document.write(buildInvoiceHtml({ ...invoice, description: invoice.description || t('invoiceNoService') }, labels))
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
      setGenerating(false)
    }, 400)
  }

  return (
    <AnimatePresence>
      {open && invoice && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" />
          <motion.section
            className="relative w-full max-w-md overflow-hidden rounded-t-3xl"
            style={{ background: 'var(--surface-strong)', maxHeight: '88dvh', overflowY: 'auto' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 400, damping: 40 }}
            onClick={(e) => e.stopPropagation()}>
            <div className="h-1 sticky top-0" style={{ background: spectral }} />
            <div className="px-5 pb-8 pt-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>{t('invoiceExport')}</h2>
                <button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:opacity-60 transition-opacity min-h-11 min-w-11 flex items-center justify-center">
                  <X className="size-4" style={{ color: 'var(--subtle)' }} />
                </button>
              </div>

              <div className="rounded-2xl p-4 mb-4 space-y-2.5" style={{ background: 'var(--surface-muted)' }}>
                <Line label={labels.number} value={invoice.invoiceNumber} mono />
                <Line label={labels.date} value={invoice.date} />
                <Line label={labels.from} value={invoice.freelancer} mono wrap />
                <Line label={labels.to} value={invoice.client} mono wrap />
                <Line label={labels.service} value={invoice.description || t('invoiceNoService')} wrap />
                <div className="h-px" style={{ background: 'var(--border)' }} />
                <Line label={labels.gross} value={`${invoice.grossUsdc} USDC`} />
                <Line label={labels.fee} value={`${invoice.feeUsdc} USDC`} />
                <Line label={labels.net} value={`${invoice.netUsdc} USDC`} strong />
                <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, invoice.contract)} target="_blank" rel="noopener noreferrer"
                  className="block text-[11px] mono truncate" style={{ color: 'var(--accent-hover)' }}>
                  {labels.contract}: {invoice.contract}
                </a>
              </div>

              <div className="rounded-xl px-3 py-2.5 mb-5 flex items-start gap-2" style={{ background: 'var(--surface-muted)' }}>
                <FileText className="size-3.5 mt-0.5 shrink-0" style={{ color: 'var(--muted)' }} />
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>{labels.notice}</p>
              </div>

              <button onClick={handlePrint} disabled={generating}
                className="w-full min-h-12 rounded-2xl py-3.5 text-sm font-semibold text-white disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: 'var(--accent-gradient)' }}>
                <Printer className="size-4" />
                {t('invoicePrint')}
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Line({ label, value, mono, wrap, strong }: { label: string; value: string; mono?: boolean; wrap?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0" style={{ color: 'var(--subtle)' }}>{label}</span>
      <span className={`${mono ? 'mono' : ''} ${wrap ? 'break-all' : ''} text-right ${strong ? 'font-bold text-sm' : 'font-medium'}`}
        style={{ color: 'var(--ink)' }}>{value}</span>
    </div>
  )
}
