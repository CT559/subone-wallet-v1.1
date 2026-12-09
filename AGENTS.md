# SubOne

> Built with Arc Studio - money-powered apps in minutes

This is the **project memory** - what Arc Studio remembers about building this app. It helps future agents (or humans) understand and extend the project.

---

## What This App Does

SubOne is a USDC wallet and escrow for Vietnamese freelancers receiving international payments on Arc. Passkey wallet (Circle Modular Wallets), receive/send USDC, escrow jobs (client locks USDC, freelancer marks complete, client releases or auto-release after timeout, arbiter resolves disputes), 0.5% fee, VND off-ramp guide. UI is Vietnamese-first (`src/i18n.tsx`).

## Deployed Contracts

| Contract | Chain | Address |
|---|---|---|
| SubOneEscrow | Arc Testnet | `0x31c7a4623d8011c3ac61173e82dc97fc323c06ad` |

- owner, arbiter and feeRecipient are all the project owner's wallet `0xf956269c831ce50E01cE45C4a1175E709D8CE097` (testnet only).
- Before mainnet: move owner to a multisig (Ownable2Step), use separate arbiter and feeRecipient addresses, get an independent audit.
- Retired deployment (platform wallet was owner/arbiter): `0x2fcb5f8c35bd16cb26c151f2ede8020683d5f3f5`.
- ABI is inlined in `src/contracts.ts`; regenerate it from `contracts/out/SubOneEscrow.sol/SubOneEscrow.json` after any contract change.

## Sign-in and sending transactions

- `src/lib/activeWallet.tsx` (`useActiveWallet`) says who is signed in: `kind` is `'passkey'` or `'eoa'`, plus `address`. Read data with that address.
- Every write goes through `src/hooks/useSendCalls.ts` (`send(calls)`). Browser wallet: one transaction per call, auto-switches to Arc. Passkey: all calls in one sponsored user operation (approve + createJob is one biometric prompt). Never call wagmi `useWriteContract` directly for app actions.
- `src/components/AuthButtons.tsx` + `PasskeySheet.tsx` are the sign-in UI (landing page and `/pay`).
- Circle Console: Client Key Allowed Domain and Passkey Domain must both equal the exact hostname the app is served from. A passkey only works on the domain it was created on. The Studio preview hostname and the Vercel hostname are different domains.
- The passkey credential (id and public key only) is kept in `localStorage`; the private key never leaves the device.

## Live notifications

- `src/hooks/useJobNotifications.ts` (used by `WalletHome`) subscribes to the escrow contract over Arc's WebSocket RPC and falls back to HTTP polling. It shows a toast and invalidates cached reads when an event involves the signed-in wallet.
- The public RPC rejects `getLogs` filters that OR many event topics and does not support `eth_newFilter`. Subscribe or poll by contract address only and decode with `parseEventLogs`; keep `getLogs` ranges small.

## Payment links

- Freelancer creates a link in the Receive sheet: `/pay?f=<freelancer>&a=<usdc>&n=<note>&e=<days>&r=<ref>` (built with `buildShareLink`, params in `src/lib/payLink.ts`).
- `src/components/PayPage.tsx` is the client's page: reviews the invoice, approves USDC only if needed, then calls `createJob` once (`src/hooks/useEscrowPayment.ts`). `r` is padded to the on-chain `paymentRef`, so an already-paid link is detected from the freelancer's jobs.
- `vercel.json` rewrites unknown paths to `index.html` so `/pay` works on a first load.
- USDC history comes from the explorer API with a bounded `getLogs` fallback (`src/lib/usdcTransfers.ts`); the public RPC rejects ranges of 10,000+ blocks.

## Env

- `VITE_CLIENT_KEY`, `VITE_CLIENT_URL`: Circle Modular Wallets client key and endpoint (public client key from the Circle Console).

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit
- Contracts: Solidity 0.8.28 + Foundry. Sources in `contracts/`, unit tests in `contracts/test/*.t.sol`. Build with `bun run contracts:build` (`forge build`), test with `bun run contracts:test` (`forge test`).
- Wallets: two sign-in options. Circle passkey smart account (`src/wallet.ts`, gasless via Gas Station) and browser wallets (wagmi injected).
- Chain: Arc Testnet (Chain ID: 5042002, imported from `viem/chains`)
- Token: USDC (6 decimals) (Address: 0x3600000000000000000000000000000000000000, Chain: Arc Testnet)
- Toasts: Sonner

## Key Files

- `src/App.tsx` - Main application logic
- `src/components/` - UI components
- `src/config.ts` - wagmi config (chains, connectors, transports)

## Share links

- Starter apps already ship `getShareBase`, `buildShareLink` and `installShareSync` in `src/lib/share.ts`; import them instead of rewriting them.
- Keep shareable state in the URL path or query, not in the `#fragment`.
- Never put a secret (private key, claim secret, seed phrase, session token, API key) in the URL path or query, encoded or not: every in-app path and query is mirrored to the visitor's studio.arc.io address bar and browser history and reaches servers. A bearer claim secret goes only in the `#fragment` appended to the share link (`` `${await buildShareLink('/claim')}#${secret}` ``) and is read from `location.hash` on load. A link to the app's own share URL shown inside the app must be copy-only or open in a new tab with `target="_blank" rel="noopener noreferrer"`.
- Build every link a user copies or sends with `buildShareLink()` from `src/lib/share.ts`.
- Keep the `installShareSync()` call in `src/main.tsx` when editing it; it keeps the Studio address bar in step with in-app navigation.
- Navigate inside the app with relative links.

## To Run

```bash
bun install
bun run dev
```

## Cập nhật 09/12/2026
- Tách mã: `src/lib/passkeyStore.ts` (nhẹ, không import SDK Circle) và `src/wallet.ts` (nặng, nạp động). Các sheet nạp khi mở lần đầu (`useEverOpen`).
- Hợp đồng `0x31c7…06ad` đã xác minh trên explorer (blockscout, solc 0.8.28, optimizer 200, cancun).
- `InvoiceExport` escape mọi trường và có CSP, vì mô tả job là dữ liệu công khai onchain.
- CI: `.github/workflows/ci.yml`. Headers bảo mật: `vercel.json`. CSP đầy đủ chưa bật (cần thử Report-Only với ConnectKit trước).
