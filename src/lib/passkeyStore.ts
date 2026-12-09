/**
 * Lightweight passkey session helpers (no wallet SDK imports) so the heavy Circle SDK
 * can be loaded on demand. The credential holds the passkey id and PUBLIC key only;
 * the private key never leaves the device and every signature needs a biometric prompt.
 */
import type { P256Credential } from 'viem/account-abstraction'

const CRED_KEY = 'subone_passkey_credential'
export const RECOVERY_FLAG = 'subone_recovery_enabled'

const clientKey = (import.meta.env.VITE_CLIENT_KEY as string | undefined) ?? ''
// The Circle Modular Wallets endpoint is a fixed public URL; the env var only overrides it.
export const DEFAULT_CLIENT_URL = 'https://modular-sdk.circle.com/v1/rpc/w3s/buidl'
export const CLIENT_KEY = clientKey
export const CLIENT_URL = (import.meta.env.VITE_CLIENT_URL as string | undefined) || DEFAULT_CLIENT_URL
export const isPasskeyConfigured = CLIENT_KEY.length > 0 && CLIENT_URL.length > 0

export function saveCredential(cred: P256Credential) {
  localStorage.setItem(CRED_KEY, JSON.stringify(cred))
}

export function loadCredential(): P256Credential | null {
  try {
    const raw = localStorage.getItem(CRED_KEY)
    return raw ? (JSON.parse(raw) as P256Credential) : null
  } catch {
    return null
  }
}

export function clearCredential() {
  localStorage.removeItem(CRED_KEY)
}

export function isRecoveryEnabled(address: string): boolean {
  return localStorage.getItem(`${RECOVERY_FLAG}:${address.toLowerCase()}`) === '1'
}
