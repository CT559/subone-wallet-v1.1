/**
 * Approve (only when needed) + createJob with whichever wallet is signed in.
 * Browser wallet: approve then createJob as two transactions. Passkey: one sponsored
 * user operation holding both calls (one biometric prompt).
 */
import { useCallback, useState } from 'react'
import { useConfig } from 'wagmi'
import { readContract } from 'wagmi/actions'
import { encodeFunctionData, erc20Abi, parseEventLogs } from 'viem'
import { getUsdc } from '@/onchain-facts'
import { SUBONE_ESCROW } from '@/contracts'
import { useActiveWallet } from '@/lib/activeWallet'
import { useLang } from '@/i18n'
import { describeTxError } from '@/lib/txError'
import { useSendCalls } from '@/hooks/useSendCalls'
import type { TxCall } from '@/wallet'

const ARC_CHAIN_ID = 5042002

export type EscrowPhase = 'idle' | 'approving' | 'creating' | 'done'

export interface EscrowPaymentParams {
  freelancer: `0x${string}`
  amountRaw: bigint
  description: string
  paymentRef: `0x${string}`
  days: number
}

export function useEscrowPayment() {
  const config = useConfig()
  const { lang } = useLang()
  const { address, kind } = useActiveWallet()
  const { send, phase: sendPhase, step, error, reset: resetSend } = useSendCalls()

  const [starting, setStarting] = useState(false)
  const [withApprove, setWithApprove] = useState(false)
  const [prepError, setPrepError] = useState('')
  const [result, setResult] = useState<{ txHash: `0x${string}`; jobId?: bigint } | null>(null)

  const start = useCallback(async (p: EscrowPaymentParams) => {
    const usdc = getUsdc(ARC_CHAIN_ID)
    if (!address || !usdc) return
    setPrepError('')
    setStarting(true)
    try {
      const usdcAddress = usdc.address as `0x${string}`
      const allowance = await readContract(config, {
        address: usdcAddress,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [address, SUBONE_ESCROW.address],
        chainId: ARC_CHAIN_ID,
      })
      const needApprove = allowance < p.amountRaw
      setWithApprove(needApprove)

      const createCall: TxCall = {
        to: SUBONE_ESCROW.address,
        data: encodeFunctionData({
          abi: SUBONE_ESCROW.abi,
          functionName: 'createJob',
          args: [p.freelancer, p.amountRaw, p.description, p.paymentRef, BigInt(p.days)],
        }),
      }
      const calls: TxCall[] = needApprove
        ? [{
            to: usdcAddress,
            data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SUBONE_ESCROW.address, p.amountRaw] }),
          }, createCall]
        : [createCall]

      const sent = await send(calls)
      if (!sent) return
      const logs = parseEventLogs({ abi: SUBONE_ESCROW.abi, eventName: 'JobCreated', logs: sent.logs })
      setResult({ txHash: sent.txHash, jobId: logs[0]?.args.jobId })
    } catch (e) {
      setPrepError(describeTxError(e, lang))
    } finally {
      setStarting(false)
    }
  }, [address, config, lang, send])

  const reset = useCallback(() => {
    resetSend()
    setResult(null)
    setPrepError('')
    setStarting(false)
  }, [resetSend])

  const batched = kind === 'passkey' && withApprove
  const busy = starting || sendPhase !== 'idle'
  const phase: EscrowPhase = result
    ? 'done'
    : busy
      ? (withApprove && !batched && step === 0 ? 'approving' : 'creating')
      : 'idle'

  return {
    phase,
    start,
    reset,
    errorText: prepError || error,
    skippedApprove: !withApprove && (busy || !!result),
    batched,
    signing: sendPhase === 'signing',
    confirming: sendPhase === 'confirming',
    createTxHash: result?.txHash,
    jobId: result?.jobId,
  }
}
