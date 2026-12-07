/**
 * Circle Modular Wallet (passkey smart account) on Arc Testnet.
 * Clients are created lazily so the app still loads when no Client Key is configured.
 */
import {
  WebAuthnMode,
  recoveryActions,
  toCircleSmartAccount,
  toModularTransport,
  toPasskeyTransport,
  toWebAuthnCredential,
} from '@circle-fin/modular-wallets-core'
import { createPublicClient, type Log } from 'viem'
import { english, generateMnemonic, mnemonicToAccount } from 'viem/accounts'
import { validateMnemonic } from 'bip39'
import { arcTestnet } from 'viem/chains'
import { createBundlerClient, toWebAuthnAccount } from 'viem/account-abstraction'
import type { P256Credential, SmartAccount } from 'viem/account-abstraction'

const CRED_KEY = 'subone_passkey_credential'

const clientKey = (import.meta.env.VITE_CLIENT_KEY as string | undefined) ?? ''
// The Circle Modular Wallets endpoint is a fixed public URL; the env var only overrides it.
const DEFAULT_CLIENT_URL = 'https://modular-sdk.circle.com/v1/rpc/w3s/buidl'
const clientUrl = (import.meta.env.VITE_CLIENT_URL as string | undefined) || DEFAULT_CLIENT_URL

export const isPasskeyConfigured = clientKey.length > 0 && clientUrl.length > 0

export interface TxCall {
  to: `0x${string}`
  data: `0x${string}`
  value?: bigint
}

export interface CallsResult {
  txHash: `0x${string}`
  logs: Log[]
}

function clients() {
  if (!isPasskeyConfigured) throw new Error('PASSKEY_NOT_CONFIGURED')
  const modularTransport = toModularTransport(`${clientUrl}/arcTestnet`, clientKey)
  return {
    passkeyTransport: toPasskeyTransport(clientUrl, clientKey),
    publicClient: createPublicClient({ chain: arcTestnet, transport: modularTransport }),
    bundlerClient: createBundlerClient({ chain: arcTestnet, transport: modularTransport }),
  }
}

let cached: ReturnType<typeof clients> | null = null
function getClients() {
  cached ??= clients()
  return cached
}

// ── Credential persistence ────────────────────────────────────────────────────
// The credential holds the passkey id and PUBLIC key only. The private key never
// leaves the device and every signature needs a biometric prompt.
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

/**
 * Circle usernames must be 5-50 chars of letters, digits and _@.:+- only.
 * Display names like "Trần Văn B" are turned into an ASCII id; the UI keeps the real name.
 */
export function toCircleUsername(displayName: string): string {
  const ascii = displayName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\s+/g, '_')
    .replace(/[^A-Za-z0-9_@.:+-]/g, '')
    .slice(0, 30)
  const base = ascii.length > 0 ? ascii : 'subone'
  // Unique suffix so Circle's global username registry never collides (5-50 chars total).
  return `${base}_${Date.now().toString(36)}`
}

// ── Register (new user) ───────────────────────────────────────────────────────
export async function registerPasskey(username: string): Promise<SmartAccount> {
  const { passkeyTransport, publicClient } = getClients()
  const uniqueUsername = toCircleUsername(username.trim())
  const credential = await toWebAuthnCredential({
    transport: passkeyTransport,
    mode: WebAuthnMode.Register,
    username: uniqueUsername,
  })
  saveCredential(credential)
  return toCircleSmartAccount({
    client: publicClient,
    owner: toWebAuthnAccount({ credential }),
    name: username,
  })
}

// ── Login (returning user) ────────────────────────────────────────────────────
export async function loginPasskey(): Promise<SmartAccount> {
  const { passkeyTransport, publicClient } = getClients()
  const credential = await toWebAuthnCredential({
    transport: passkeyTransport,
    mode: WebAuthnMode.Login,
  })
  saveCredential(credential)
  return toCircleSmartAccount({
    client: publicClient,
    owner: toWebAuthnAccount({ credential }),
  })
}

// ── Restore session from saved credential ────────────────────────────────────
export async function restoreSession(): Promise<SmartAccount | null> {
  const credential = loadCredential()
  if (!credential || !isPasskeyConfigured) return null
  try {
    return await toCircleSmartAccount({
      client: getClients().publicClient,
      owner: toWebAuthnAccount({ credential }),
    })
  } catch {
    return null
  }
}

// ── Send calls as one sponsored user operation ───────────────────────────────
export async function sendUserOperationCalls(
  account: SmartAccount,
  calls: TxCall[],
  onPhase?: (phase: 'confirming') => void,
): Promise<CallsResult> {
  const { bundlerClient } = getClients()
  const userOpHash = await bundlerClient.sendUserOperation({
    account,
    calls: calls.map((c) => ({ to: c.to, data: c.data, value: c.value ?? 0n })),
    paymaster: true,
  })
  onPhase?.('confirming')
  const { receipt, success } = await bundlerClient.waitForUserOperationReceipt({ hash: userOpHash })
  if (!success) throw new Error('User operation reverted')
  return { txHash: receipt.transactionHash, logs: receipt.logs }
}

// ── Recovery phrase (BIP-39) ─────────────────────────────────────────────────
// The phrase is shown once and never stored by the app. Only the recovery ADDRESS derived
// from it is registered onchain; a flag in localStorage remembers that this was done.
const RECOVERY_FLAG = 'subone_recovery_enabled'

export function normalizePhrase(phrase: string): string {
  return phrase.trim().toLowerCase().split(/\s+/).join(' ')
}

export function generateRecoveryPhrase(): string {
  return generateMnemonic(english)
}

export function isValidRecoveryPhrase(phrase: string): boolean {
  return validateMnemonic(normalizePhrase(phrase))
}

export function isRecoveryEnabled(address: string): boolean {
  return localStorage.getItem(`${RECOVERY_FLAG}:${address.toLowerCase()}`) === '1'
}

async function waitForOp(hash: `0x${string}`) {
  const { success } = await getClients().bundlerClient.waitForUserOperationReceipt({ hash })
  if (!success) throw new Error('User operation reverted')
}

/** Registers the address derived from `phrase` as the account's recovery key (sponsored). */
export async function enableRecovery(account: SmartAccount, phrase: string): Promise<void> {
  if (!isValidRecoveryPhrase(phrase)) throw new Error('Invalid recovery phrase')
  const { bundlerClient } = getClients()
  const hash = await bundlerClient.extend(recoveryActions).registerRecoveryAddress({
    account,
    recoveryAddress: mnemonicToAccount(normalizePhrase(phrase)).address,
    paymaster: true,
  })
  await waitForOp(hash)
  localStorage.setItem(`${RECOVERY_FLAG}:${account.address.toLowerCase()}`, '1')
}

/** Adds a NEW passkey to the account using the recovery phrase. The old passkey is not removed. */
export async function recoverWithPhrase(phrase: string, displayName: string): Promise<SmartAccount> {
  const normalized = normalizePhrase(phrase)
  if (!validateMnemonic(normalized)) throw new Error('Invalid recovery phrase')
  const { passkeyTransport, publicClient, bundlerClient } = getClients()

  const newCredential = await toWebAuthnCredential({
    transport: passkeyTransport,
    mode: WebAuthnMode.Register,
    username: toCircleUsername(`${displayName.trim() || 'user'}-recovered`),
  })
  const recoveryOwner = await toCircleSmartAccount({ client: publicClient, owner: mnemonicToAccount(normalized) })
  const hash = await bundlerClient.extend(recoveryActions).executeRecovery({
    account: recoveryOwner,
    credential: newCredential,
    paymaster: true,
  })
  await waitForOp(hash)

  saveCredential(newCredential)
  return toCircleSmartAccount({ client: publicClient, owner: toWebAuthnAccount({ credential: newCredential }) })
}
