/**
 * Recent USDC Transfer history for one address.
 * Primary source: the chain explorer's token-transfer API (one request, no log scanning).
 * Fallback: a bounded eth_getLogs walk behind the chain head, never from block 0.
 */
import { createPublicClient, http, parseAbiItem, type Log } from 'viem'
import { arcTestnet } from 'viem/chains'
import { getChain } from '@/onchain-facts'

const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')

export interface TransferEntry {
  dir: 'in' | 'out'
  from: `0x${string}`
  to: `0x${string}`
  value: bigint
  hash: string
  blockNumber: bigint
}

interface ExplorerItem {
  from?: { hash?: string }
  to?: { hash?: string }
  total?: { value?: string | null }
  transaction_hash?: string
  block_number?: number
}

const chain = getChain(arcTestnet.id)
const rpcUrl = chain?.rpcUrls[0] ?? arcTestnet.rpcUrls.default.http[0]
const client = createPublicClient({ chain: arcTestnet, transport: http(rpcUrl) })

function classify(from: string, to: string, me: string): 'in' | 'out' | null {
  const f = from.toLowerCase()
  const t = to.toLowerCase()
  if (f === t) return null // self-transfer
  if (t === me) return 'in'
  if (f === me) return 'out'
  return null
}

async function fromExplorer(usdc: string, address: string, limit: number): Promise<TransferEntry[]> {
  const base = chain?.explorerBase
  if (!base) throw new Error('no explorer')
  const url = `${base}/api/v2/addresses/${address}/token-transfers?type=ERC-20&token=${usdc}`
  const res = await fetch(url, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`explorer ${res.status}`)
  const json = (await res.json()) as { items?: ExplorerItem[] }
  const me = address.toLowerCase()
  const out: TransferEntry[] = []
  for (const it of json.items ?? []) {
    const from = it.from?.hash
    const to = it.to?.hash
    const value = it.total?.value
    if (!from || !to || !value || !it.transaction_hash) continue
    const dir = classify(from, to, me)
    if (!dir) continue
    out.push({
      dir,
      from: from as `0x${string}`,
      to: to as `0x${string}`,
      value: BigInt(value),
      hash: it.transaction_hash,
      blockNumber: BigInt(it.block_number ?? 0),
    })
    if (out.length >= limit) break
  }
  return out
}

type TransferLog = Log<bigint, number, false, typeof TRANSFER, true>

/** Public RPC caps a getLogs range (measured: 10,000 blocks is the largest accepted). */
const RANGE = 9_000n
const LOOKBACK = 36_000n

async function fromLogs(usdc: `0x${string}`, address: `0x${string}`, limit: number): Promise<TransferEntry[]> {
  const head = await client.getBlockNumber()
  const floor = head > LOOKBACK ? head - LOOKBACK : 0n
  const me = address.toLowerCase()
  const out: TransferEntry[] = []
  const toEntry = (l: TransferLog): TransferEntry | null => {
    const { from, to, value } = l.args
    if (!from || !to || value === undefined) return null
    const dir = classify(from, to, me)
    if (!dir) return null
    return { dir, from, to, value, hash: l.transactionHash ?? '', blockNumber: l.blockNumber ?? 0n }
  }

  for (let to = head; to >= floor && out.length < limit; ) {
    const from = to - RANGE + 1n > floor ? to - RANGE + 1n : floor
    try {
      const sent = await client.getLogs({ address: usdc, event: TRANSFER, args: { from: address }, fromBlock: from, toBlock: to })
      const received = await client.getLogs({ address: usdc, event: TRANSFER, args: { to: address }, fromBlock: from, toBlock: to })
      for (const l of [...sent, ...received]) {
        const e = toEntry(l as TransferLog)
        if (e) out.push(e)
      }
    } catch {
      // A rate-limited chunk is skipped; keep whatever else was found.
    }
    if (from === floor) break
    to = from - 1n
  }
  return out
}

export async function fetchRecentTransfers(
  usdc: `0x${string}`,
  address: `0x${string}`,
  limit = 20,
): Promise<TransferEntry[]> {
  let rows: TransferEntry[]
  try {
    rows = await fromExplorer(usdc, address, limit)
  } catch {
    rows = await fromLogs(usdc, address, limit)
  }
  return rows.sort((a, b) => (a.blockNumber > b.blockNumber ? -1 : 1)).slice(0, limit)
}
