import {
  createUserKeyring,
  createUserKeyringFromIkm,
  getPayAddressFromKeyring,
  isValidPayAddress,
  decodePayAddress,
  toUserKeyringJson,
  fromUserKeyringJson,
  aesEncrypt,
  aesDecrypt,
  selectUTXOs,
  networkAddress,
  type UserKeyring,
  type UserKeyringJson,
} from '@anomaorg/anoma-app-sdk';

export interface BscAssetConfig {
  symbol: 'USDT' | 'USDC' | 'WBNB';
  name: string;
  decimals: number;
  evmAddress: `0x${string}`;
  anomaNetworkAddress: string;
}

export const BSC_SHIELDED_ASSETS: Record<'USDT' | 'USDC' | 'WBNB', BscAssetConfig> = {
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD (BNB Smart Chain)',
    decimals: 18,
    evmAddress: '0x55d398326f99059fF775485246999027B3197955',
    anomaNetworkAddress: networkAddress('56', '0x55d398326f99059fF775485246999027B3197955'),
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin (BNB Smart Chain)',
    decimals: 18,
    evmAddress: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    anomaNetworkAddress: networkAddress('56', '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d'),
  },
  WBNB: {
    symbol: 'WBNB',
    name: 'Wrapped BNB (BNB Smart Chain)',
    decimals: 18,
    evmAddress: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    anomaNetworkAddress: networkAddress('56', '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c'),
  },
};

export interface ShieldedIdentity {
  label: string;
  payAddress: string;
  keyring: UserKeyring;
  keyringJson: UserKeyringJson;
  publicKeys: {
    authorityPublicKey: string;
    discoveryPublicKey: string;
    encryptionPublicKey: string;
    nullifierKeyCommitment: string;
  };
}

function bytesToHex(b: Uint8Array): string {
  return '0x' + Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function createShieldedIdentity(label: string): ShieldedIdentity {
  const keyring = createUserKeyring();
  return hydrateIdentity(label, keyring);
}

export function deriveShieldedIdentityFromPassphrase(label: string, passphrase: string, salt = 'veilpay-bnb-v1'): ShieldedIdentity {
  const raw = new TextEncoder().encode(passphrase);
  const buf = new ArrayBuffer(Math.max(32, raw.byteLength));
  const ikm = new Uint8Array(buf);
  ikm.set(raw);
  const keyring = createUserKeyringFromIkm(ikm, salt);
  return hydrateIdentity(label, keyring);
}

export function restoreShieldedIdentity(label: string, json: UserKeyringJson): ShieldedIdentity {
  const keyring = fromUserKeyringJson(json);
  return hydrateIdentity(label, keyring);
}

function hydrateIdentity(label: string, keyring: UserKeyring): ShieldedIdentity {
  const payAddress = getPayAddressFromKeyring(keyring);
  const decoded = decodePayAddress(payAddress);
  return {
    label,
    payAddress,
    keyring,
    keyringJson: toUserKeyringJson(keyring),
    publicKeys: {
      authorityPublicKey: bytesToHex(decoded.authorityPublicKey),
      discoveryPublicKey: bytesToHex(decoded.discoveryPublicKey),
      encryptionPublicKey: bytesToHex(decoded.encryptionPublicKey),
      nullifierKeyCommitment: bytesToHex(decoded.nullifierKeyCommitment),
    },
  };
}

export interface DecodedAddressReport {
  valid: boolean;
  length: number;
  error?: string;
  keys?: {
    authorityPublicKey: string;
    discoveryPublicKey: string;
    encryptionPublicKey: string;
    nullifierKeyCommitment: string;
  };
}

export function inspectAnomaPayAddress(candidate: string): DecodedAddressReport {
  const trimmed = candidate.trim();
  if (!trimmed) return { valid: false, length: 0, error: 'Empty address' };
  if (!isValidPayAddress(trimmed)) {
    return { valid: false, length: trimmed.length, error: 'Invalid AnomaPay PayAddress checksum or 135-byte payload length' };
  }
  const d = decodePayAddress(trimmed as ReturnType<typeof getPayAddressFromKeyring>);
  return {
    valid: true,
    length: trimmed.length,
    keys: {
      authorityPublicKey: bytesToHex(d.authorityPublicKey),
      discoveryPublicKey: bytesToHex(d.discoveryPublicKey),
      encryptionPublicKey: bytesToHex(d.encryptionPublicKey),
      nullifierKeyCommitment: bytesToHex(d.nullifierKeyCommitment),
    },
  };
}

export interface ShieldedNote {
  id: string;
  quantity: bigint; // integer cents (2 decimals) for crisp UTXO math
  label: string;
}

export interface PayoutRecipient {
  id: string;
  name: string;
  role: 'Contributor' | 'AI Agent' | 'Grant Recipient';
  payAddress: string;
  amountUsd: number;
  memo: string;
}

export interface BatchPayoutPlan {
  ok: boolean;
  error?: string;
  asset: BscAssetConfig;
  gasFeeCents: bigint;
  totalRecipientsCents: bigint;
  totalRequiredCents: bigint;
  consumedNotes: ShieldedNote[];
  consumedTotalCents: bigint;
  changeNoteCents: bigint;
  createdResourcesCount: number;
  encryptedMemos: Record<string, string>;
  anomaIntentPreview: Record<string, unknown>;
}

export async function planShieldedBatchPayout(
  sender: ShieldedIdentity,
  assetSymbol: 'USDT' | 'USDC' | 'WBNB',
  availableNotes: ShieldedNote[],
  recipients: PayoutRecipient[],
  gasFeeUsd = 0.25
): Promise<BatchPayoutPlan> {
  const asset = BSC_SHIELDED_ASSETS[assetSymbol];
  const gasFeeCents = BigInt(Math.round(gasFeeUsd * 100));

  for (const r of recipients) {
    if (!isValidPayAddress(r.payAddress.trim())) {
      return {
        ok: false,
        error: `Recipient "${r.name}" has an invalid AnomaPay PayAddress.`,
        asset,
        gasFeeCents,
        totalRecipientsCents: 0n,
        totalRequiredCents: 0n,
        consumedNotes: [],
        consumedTotalCents: 0n,
        changeNoteCents: 0n,
        createdResourcesCount: 0,
        encryptedMemos: {},
        anomaIntentPreview: {},
      };
    }
    if (r.amountUsd <= 0) {
      return {
        ok: false,
        error: `Recipient "${r.name}" must have a positive payout amount.`,
        asset,
        gasFeeCents,
        totalRecipientsCents: 0n,
        totalRequiredCents: 0n,
        consumedNotes: [],
        consumedTotalCents: 0n,
        changeNoteCents: 0n,
        createdResourcesCount: 0,
        encryptedMemos: {},
        anomaIntentPreview: {},
      };
    }
  }

  const totalRecipientsCents = recipients.reduce((acc, r) => acc + BigInt(Math.round(r.amountUsd * 100)), 0n);
  const totalRequiredCents = totalRecipientsCents + gasFeeCents;
  const totalAvailableCents = availableNotes.reduce((acc, n) => acc + n.quantity, 0n);

  if (totalAvailableCents < totalRequiredCents) {
    return {
      ok: false,
      error: `Insufficient shielded balance: need $${(Number(totalRequiredCents) / 100).toFixed(2)} (incl. gas abstraction fee), have $${(Number(totalAvailableCents) / 100).toFixed(2)}.`,
      asset,
      gasFeeCents,
      totalRecipientsCents,
      totalRequiredCents,
      consumedNotes: [],
      consumedTotalCents: 0n,
      changeNoteCents: 0n,
      createdResourcesCount: 0,
      encryptedMemos: {},
      anomaIntentPreview: {},
    };
  }

  // Real @anomaorg/anoma-app-sdk ARM UTXO coin selection!
  const selected = selectUTXOs(availableNotes, totalRequiredCents) ?? [];
  const consumedTotalCents = selected.reduce((acc, n) => acc + n.quantity, 0n);
  const changeNoteCents = consumedTotalCents - totalRequiredCents;

  // Encrypt each private payroll/agent memo with AES-GCM via SDK
  const encryptedMemos: Record<string, string> = {};
  for (const r of recipients) {
    encryptedMemos[r.id] = await aesEncrypt(sender.keyring.encryptionKeyPair.privateKey, r.memo || `Shielded payout to ${r.name}`);
  }

  const createdResourcesCount = recipients.length + 1 + (changeNoteCents > 0n ? 1 : 0); // recipients + fee + optional change

  const anomaIntentPreview = {
    protocol: 'AnomaPay-ARM-v1',
    chain: 'BNB Smart Chain (56)',
    tokenNetworkAddress: asset.anomaNetworkAddress,
    gasAbstraction: { paidIn: asset.symbol, feeUsd: Number(gasFeeCents) / 100 },
    consumedNullifiers: selected.map((n) => ({ noteId: n.id, quantityCents: n.quantity.toString() })),
    createdShieldedResources: [
      ...recipients.map((r) => ({
        recipientPayAddress: r.payAddress,
        role: r.role,
        amountUsd: r.amountUsd,
        encryptedMemoCiphertext: encryptedMemos[r.id].slice(0, 44) + '...',
      })),
      ...(changeNoteCents > 0n
        ? [{ recipientPayAddress: sender.payAddress, role: 'Sender Change Note', amountUsd: Number(changeNoteCents) / 100 }]
        : []),
    ],
    conservationInvariant: `${Number(consumedTotalCents) / 100} == ${Number(totalRecipientsCents) / 100} + ${Number(gasFeeCents) / 100} (gas) + ${Number(changeNoteCents) / 100} (change)`,
  };

  return {
    ok: true,
    asset,
    gasFeeCents,
    totalRecipientsCents,
    totalRequiredCents,
    consumedNotes: selected,
    consumedTotalCents,
    changeNoteCents,
    createdResourcesCount,
    encryptedMemos,
    anomaIntentPreview,
  };
}

export async function encryptKeyringBackup(identity: ShieldedIdentity, passphrase: string): Promise<string> {
  const key = deriveShieldedIdentityFromPassphrase('backup-key', passphrase, 'veilpay-backup-v1').keyring.encryptionKeyPair.privateKey;
  return aesEncrypt(key, JSON.stringify(identity.keyringJson));
}

export async function decryptKeyringBackup(ciphertextHex: string, passphrase: string): Promise<UserKeyringJson> {
  const key = deriveShieldedIdentityFromPassphrase('backup-key', passphrase, 'veilpay-backup-v1').keyring.encryptionKeyPair.privateKey;
  const plain = await aesDecrypt(key, ciphertextHex);
  return JSON.parse(plain) as UserKeyringJson;
}
