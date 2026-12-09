/**
 * useSendCalls — send one or more contract calls with whichever wallet is signed in.
 *  - Browser wallet: one transaction per call, in order (switches to Arc if needed).
 *  - Passkey smart account: all calls in ONE sponsored user operation (one biometric prompt).
 * Resolves to the last transaction hash and its logs, or null after setting `error`.
 */
import { useCallback, useState } from 'react'
import { useAccount, useConfig, useSwitchChain } from 'wagmi'
import { sendTransaction, waitForTransactionReceipt } from 'wagmi/actions'
import { useActiveWallet } from '@/lib/activeWallet'
import { useLang } from '@/i18n'
import { describeTxError } from '@/lib/txError'
import type { CallsResult, TxCall } from '@/wallet'

const ARC_CHAIN_ID = 5042002

export type SendPhase = 'idle' | 'signing' | 'confirming'

export function useSendCalls() {
  const wallet = useActiveWallet()
  const config = useConfig()
  const { chainId } = useAccount()
  const { switchChainAsync } = useSwitchChain()
  const { lang } = useLang()
  const [phase, setPhase] = useState<SendPhase>('idle')
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')

  const { kind, passkeyAccount } = wallet

  const send = useCallback(async (calls: TxCall[]): Promise<CallsResult | null> => {
    setError('')
    setStep(0)
    try {
      if (kind === 'passkey' && passkeyAccount) {
        setPhase('signing')
        const { sendUserOperationCalls } = await import('@/wallet')
        return await sendUserOperationCalls(passkeyAccount, calls, () => setPhase('confirming'))
      }
      if (kind === 'eoa') {
        if (chainId !== ARC_CHAIN_ID) await switchChainAsync({ chainId: ARC_CHAIN_ID })
        let last: CallsResult | null = null
        for (let i = 0; i < calls.length; i++) {
          const call = calls[i]
          setStep(i)
          setPhase('signing')
          const hash = await sendTransaction(config, {
            to: call.to, data: call.data, value: call.value, chainId: ARC_CHAIN_ID,
          })
          setPhase('confirming')
          const receipt = await waitForTransactionReceipt(config, { hash, chainId: ARC_CHAIN_ID })
          if (receipt.status !== 'success') throw new Error('Transaction reverted')
          last = { txHash: hash, logs: receipt.logs }
        }
        return last
      }
      throw new Error('No wallet connected')
    } catch (e) {
      setError(describeTxError(e, lang))
      return null
    } finally {
      setPhase('idle')
    }
  }, [kind, passkeyAccount, chainId, config, switchChainAsync, lang])

  const reset = useCallback(() => {
    setError('')
    setPhase('idle')
    setStep(0)
  }, [])

  return { send, phase, step, error, reset, kind, busy: phase !== 'idle' }
}
