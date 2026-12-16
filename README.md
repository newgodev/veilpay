# VeilPay — Shielded Multi-Receiver Payroll, AI Agent Payouts & 4-Key Studio for AnomaPay

> **Built for the BNB Chain Privacy Hackathon — AnomaPay Track (`Onchain Privacy Made Easy`, $10,000)**  
> **Live Interactive Studio:** https://newgodev.github.io/veilpay/

## Making AnomaPay Effortless for Real Users & AI Agents

Public ERC-20 payroll and contributor payouts on BNB Smart Chain leak every employee's salary, DAO runway, and AI agent operating budgets permanently on BscScan. **VeilPay** wraps the real **`@anomaorg/anoma-app-sdk` (`v2.0.1`)** into an intuitive, zero-setup web studio that makes AnomaPay's shielded pool immediately understandable and usable:

1. **Shielded Multi-Receiver Payroll & AI Agent Payout Planner (`BSC 56`):**
   - Validates every 184-character Base58 AnomaPay `PayAddress` live via `isValidPayAddress()` and `decodePayAddress()`.
   - Uses real Anoma Resource Machine (ARM) coin selection (`selectUTXOs()`) over shielded notes, prioritizing exact zero-change selections and computing gas abstraction fees directly in `USDT` / `USDC` / `WBNB` (`56:0x55d3...`).
   - Encrypts private payout memos with AES-GCM (`aesEncrypt()`) and exports a clean AnomaPay multi-receiver intent payload.
2. **Interactive 4-Key Onboarding & Keystore Backup (`AnomaPay 4-Key Vault`):**
   - Generates real 4-key AnomaPay identities (`createUserKeyring`, `createUserKeyringFromIkm`): `Authority`, `Nullifier (cnk)`, `Encryption`, and `Discovery` keys.
   - Demystifies what users safely share (`PayAddress`) vs what stays local, with verified AES-GCM encrypted backup & lossless recovery (`encryptKeyringBackup` / `decryptKeyringBackup`).
3. **Private Payment Request Links:** Generates shareable shielded invoice links for freelancers, DAOs, and autonomous agents.

## Quick Start & Tests

```bash
npm install
npm test        # 6/6 Vitest unit tests exercising real @anomaorg/anoma-app-sdk v2.0.1
npm run dev     # Launch interactive studio locally
npm run build   # Strict TypeScript + Vite production bundle
```
