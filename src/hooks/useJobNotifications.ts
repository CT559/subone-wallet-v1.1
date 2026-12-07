/**
 * Live escrow notifications for the signed-in wallet.
 *
 * Subscribes to the SubOneEscrow contract's events over Arc's WebSocket RPC. If the socket
 * cannot be opened (or drops), it falls back to polling the HTTP RPC. Every event that involves
 * this wallet shows a toast and refreshes the cached reads (balance, job list, history).
 */
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createPublicClient, http, parseEventLogs, webSocket, type Log } from 'viem'
import { arcTestnet } from 'viem/chains'
import { toast } from 'sonner'
import { SUBONE_ESCROW } from '@/contracts'
import { getChain } from '@/onchain-facts'
import { formatUsdc } from '@/onchain-money'
import { useT, type TKeys } from '@/i18n'

export type LiveStatus = 'off' | 'connecting' | 'live' | 'polling'

const POLL_MS = 4000
const rpcHttp = getChain(arcTestnet.id)?.rpcUrls[0] ?? arcTestnet.rpcUrls.default.http[0]
const rpcWs = rpcHttp.replace(/^http/, 'ws')

type AnyLog = Log & { eventName?: string; args?: Record<string, unknown> }

const same = (a: unknown, b: string) => typeof a === 'string' && a.toLowerCase() === b.toLowerCase()
const fill = (s: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v), s)

export function useJobNotifications(address: `0x${string}` | undefined): LiveStatus {
  const t = useT()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<LiveStatus>('off')
  // `t` is a new function every render; keep the latest in a ref so the subscription is not recreated.
  const tRef = useRef(t)
  useEffect(() => { tRef.current = t })

  useEffect(() => {
    if (!address) return
    const me = address
    const ctl: { cancelled: boolean; stop?: () => void } = { cancelled: false }
    const seen = new Set<string>()
    const readClient = createPublicClient({ chain: arcTestnet, transport: http(rpcHttp) })

    const say = (key: TKeys, vars: Record<string, string>) => toast(fill(tRef.current(key), vars))

    async function handle(log: AnyLog) {
      const id = `${log.transactionHash ?? ''}-${String(log.logIndex ?? '')}`
      if (seen.has(id)) return
      seen.add(id)

      const args = log.args ?? {}
      const jobId = typeof args.jobId === 'bigint' ? args.jobId : undefined
      if (jobId === undefined) return
      const n = String(jobId)
      let involved = false

      switch (log.eventName) {
        case 'JobCreated':
          if (same(args.freelancer, me) && typeof args.amount === 'bigint') {
            involved = true
            say('notifPaid', { amount: formatUsdc(args.amount), n })
          } else if (same(args.client, me)) {
            involved = true
          }
          break
        case 'JobReleased':
          if (same(args.freelancer, me) && typeof args.netAmount === 'bigint') {
            involved = true
            say('notifReleased', { amount: formatUsdc(args.netAmount), n })
          }
          break
        case 'JobRefunded':
          if (same(args.client, me) && typeof args.amount === 'bigint') {
            involved = true
            say('notifRefunded', { amount: formatUsdc(args.amount), n })
          }
          break
        case 'JobCompleted':
        case 'DisputeOpened':
        case 'DisputeResolved': {
          // These events do not carry the parties, so look the job up.
          const job = await readClient.readContract({
            address: SUBONE_ESCROW.address, abi: SUBONE_ESCROW.abi, functionName: 'getJob', args: [jobId],
          })
          const isClient = same(job.client, me)
          const isFreelancer = same(job.freelancer, me)
          if (!isClient && !isFreelancer) break
          involved = true
          if (log.eventName === 'JobCompleted' && isClient) say('notifComplete', { n })
          if (log.eventName === 'DisputeOpened' && !same(args.opener, me)) say('notifDispute', { n })
          if (log.eventName === 'DisputeResolved') say('notifResolved', { n })
          break
        }
        default:
          break
      }
      if (involved && !ctl.cancelled) void queryClient.invalidateQueries()
    }

    // The RPC rejects getLogs filters that OR many event topics, so subscribe by address only
    // and decode the events here.
    const onLogs = (raw: Log[]) => {
      const decoded = parseEventLogs({ abi: SUBONE_ESCROW.abi, logs: raw }) as AnyLog[]
      for (const l of decoded) void handle(l)
    }

    function startPolling() {
      if (ctl.cancelled) return
      ctl.stop?.()
      const cursor: { last?: bigint } = {}
      const tick = async () => {
        try {
          const head = await readClient.getBlockNumber()
          if (cursor.last === undefined) { cursor.last = head; return }
          if (head <= cursor.last) return
          const from = cursor.last + 1n
          const to = head - from > 1999n ? from + 1999n : head
          const raw = await readClient.getLogs({ address: SUBONE_ESCROW.address, fromBlock: from, toBlock: to })
          cursor.last = to
          if (!ctl.cancelled) onLogs(raw)
        } catch {
          // RPC busy: try again on the next tick.
        }
      }
      void tick()
      const timer = setInterval(() => { void tick() }, POLL_MS)
      ctl.stop = () => clearInterval(timer)
      setStatus('polling')
    }

    async function startSocket() {
      setStatus('connecting')
      try {
        const wsClient = createPublicClient({
          chain: arcTestnet,
          transport: webSocket(rpcWs, { retryCount: 1, timeout: 8000 }),
        })
        const rpc = await wsClient.transport.getRpcClient()
        if (ctl.cancelled) { void rpc.close(); return }
        const unwatch = wsClient.watchEvent({
          address: SUBONE_ESCROW.address,
          poll: false,
          onLogs,
          onError: () => { startPolling() },
        })
        ctl.stop = () => { unwatch(); void rpc.close() }
        setStatus('live')
      } catch {
        startPolling()
      }
    }

    void startSocket()
    return () => {
      ctl.cancelled = true
      ctl.stop?.()
      setStatus('off')
    }
  }, [address, queryClient])

  return status
}
