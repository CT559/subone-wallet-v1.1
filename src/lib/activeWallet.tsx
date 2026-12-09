/**
 * ActiveWallet — one place that says who is signed in: a browser wallet (wagmi)
 * or a Circle passkey smart account. Reads use `address`; writes go through useSendCalls.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAccount, useDisconnect } from 'wagmi'
import type { SmartAccount } from 'viem/account-abstraction'
import { clearCredential, loadCredential } from '@/lib/passkeyStore'

export type WalletKind = 'eoa' | 'passkey'

interface ActiveWalletValue {
  /** False until a saved passkey session and any wagmi reconnect have settled. */
  ready: boolean
  address?: `0x${string}`
  kind?: WalletKind
  passkeyAccount?: SmartAccount
  signInPasskey: (account: SmartAccount) => void
  disconnect: () => void
}

const ActiveWalletCtx = createContext<ActiveWalletValue>({
  ready: false,
  signInPasskey: () => {},
  disconnect: () => {},
})

export function ActiveWalletProvider({ children }: { children: ReactNode }) {
  const { address: eoaAddress, isConnected, status } = useAccount()
  const { disconnect: disconnectEoa } = useDisconnect()
  const [passkeyAccount, setPasskeyAccount] = useState<SmartAccount | null>(null)
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    let cancelled = false
    void (loadCredential() ? import('@/wallet').then((m) => m.restoreSession()) : Promise.resolve(null)).then((account) => {
      if (cancelled) return
      setPasskeyAccount(account)
      setRestoring(false)
    })
    return () => { cancelled = true }
  }, [])

  const signInPasskey = useCallback((account: SmartAccount) => setPasskeyAccount(account), [])
  const disconnect = useCallback(() => {
    clearCredential()
    setPasskeyAccount(null)
    disconnectEoa()
  }, [disconnectEoa])

  const value = useMemo<ActiveWalletValue>(() => {
    const ready = !restoring && status !== 'reconnecting'
    if (passkeyAccount) {
      return { ready, kind: 'passkey', address: passkeyAccount.address, passkeyAccount, signInPasskey, disconnect }
    }
    if (isConnected && eoaAddress) {
      return { ready, kind: 'eoa', address: eoaAddress, signInPasskey, disconnect }
    }
    return { ready, signInPasskey, disconnect }
  }, [restoring, status, passkeyAccount, isConnected, eoaAddress, signInPasskey, disconnect])

  return <ActiveWalletCtx.Provider value={value}>{children}</ActiveWalletCtx.Provider>
}

export function useActiveWallet() {
  return useContext(ActiveWalletCtx)
}
