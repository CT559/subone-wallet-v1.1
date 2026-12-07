/**
 * Payment-request links. A freelancer shares /pay?f=<address>&a=<usdc>&n=<note>&e=<days>&r=<ref>.
 * The link only carries public invoice details, never a secret. The client reviews
 * everything on the pay page and the escrow contract enforces the rest.
 */
import { isAddress, pad } from 'viem'

export const MAX_NOTE_LENGTH = 200
export const MIN_RELEASE_DAYS = 1
export const MAX_RELEASE_DAYS = 90
export const DEFAULT_RELEASE_DAYS = 30
export const MAX_INVOICE_USDC = 1_000_000

export interface PayRequest {
  freelancer: `0x${string}`
  /** Decimal USDC string, at most 6 decimals. */
  amount: string
  note: string
  days: number
  /** 32 hex chars identifying this invoice; padded to bytes32 for the contract. */
  ref: string
}

export type PayParse =
  | { ok: true; request: PayRequest }
  | { ok: false; reason: 'address' | 'amount' | 'ref' }

const AMOUNT_RE = /^\d+(\.\d{1,6})?$/
const REF_RE = /^[0-9a-f]{32}$/

export function isValidAmount(value: string): boolean {
  if (!AMOUNT_RE.test(value)) return false
  const n = Number(value)
  return n > 0 && n <= MAX_INVOICE_USDC
}

export function newInvoiceRef(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function refToBytes32(ref: string): `0x${string}` {
  return pad(`0x${ref}`, { size: 32 })
}

export function clampDays(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_RELEASE_DAYS
  return Math.min(MAX_RELEASE_DAYS, Math.max(MIN_RELEASE_DAYS, Math.round(value)))
}

export function buildPayPath(req: PayRequest): string {
  const q = new URLSearchParams()
  q.set('f', req.freelancer)
  q.set('a', req.amount)
  if (req.note) q.set('n', req.note.slice(0, MAX_NOTE_LENGTH))
  q.set('e', String(clampDays(req.days)))
  q.set('r', req.ref)
  return `/pay?${q.toString()}`
}

export function parsePayParams(search: string): PayParse {
  const q = new URLSearchParams(search)
  const freelancer = q.get('f') ?? ''
  if (!isAddress(freelancer, { strict: false })) return { ok: false, reason: 'address' }
  const amount = q.get('a') ?? ''
  if (!isValidAmount(amount)) return { ok: false, reason: 'amount' }
  const ref = (q.get('r') ?? '').toLowerCase()
  if (!REF_RE.test(ref)) return { ok: false, reason: 'ref' }
  return {
    ok: true,
    request: {
      freelancer: freelancer,
      amount,
      note: (q.get('n') ?? '').slice(0, MAX_NOTE_LENGTH),
      days: clampDays(Number(q.get('e') ?? DEFAULT_RELEASE_DAYS)),
      ref,
    },
  }
}
