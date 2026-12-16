import { describe, it, expect } from 'vitest';
import {
  BSC_SHIELDED_ASSETS,
  createShieldedIdentity,
  decryptKeyringBackup,
  deriveShieldedIdentityFromPassphrase,
  encryptKeyringBackup,
  inspectAnomaPayAddress,
  planShieldedBatchPayout,
  restoreShieldedIdentity,
  type ShieldedNote,
} from '../src/lib/anomaEngine';

describe('VeilPay — Real @anomaorg/anoma-app-sdk v2.0.1 Integration', () => {
  it('generates valid 184-char AnomaPay PayAddress and lossless 4-key serialization', () => {
    const id = createShieldedIdentity('Treasury');
    expect(id.payAddress.length).toBeGreaterThan(170);
    const check = inspectAnomaPayAddress(id.payAddress);
    expect(check.valid).toBe(true);
    expect(check.keys?.authorityPublicKey).toBe(id.publicKeys.authorityPublicKey);

    const restored = restoreShieldedIdentity('Restored', id.keyringJson);
    expect(restored.payAddress).toBe(id.payAddress);
  });

  it('derives deterministic 4-key identities from IKM passphrase and rejects corrupted addresses', () => {
    const a = deriveShieldedIdentityFromPassphrase('A', 'deterministic-seed-xyz');
    const b = deriveShieldedIdentityFromPassphrase('B', 'deterministic-seed-xyz');
    expect(a.payAddress).toBe(b.payAddress);

    const bad = inspectAnomaPayAddress(a.payAddress.slice(0, -4) + 'XXXX');
    expect(bad.valid).toBe(false);
  });

  it('encrypts and decrypts 4-key vault backups losslessly via AES-GCM', async () => {
    const id = createShieldedIdentity('BackupTest');
    const cipher = await encryptKeyringBackup(id, 'my-secret-pass');
    const recovered = await decryptKeyringBackup(cipher, 'my-secret-pass');
    expect(recovered.nullifierKeyPair.nk).toBe(id.keyringJson.nullifierKeyPair.nk);
    expect(recovered.authorityKeyPair.publicKey).toBe(id.keyringJson.authorityKeyPair.publicKey);
  });

  it('plans shielded multi-receiver BSC USDT payroll using SDK selectUTXOs with exact conservation', async () => {
    const sender = deriveShieldedIdentityFromPassphrase('DAO', 'dao-seed');
    const r1 = createShieldedIdentity('Alice');
    const r2 = createShieldedIdentity('Agent');
    const notes: ShieldedNote[] = [
      { id: 'n1', quantity: 500000n, label: '$5000' },
      { id: 'n2', quantity: 100000n, label: '$1000' },
      { id: 'n3', quantity: 25000n, label: '$250' },
    ];

    const plan = await planShieldedBatchPayout(
      sender,
      'USDT',
      notes,
      [
        { id: '1', name: 'Alice', role: 'Contributor', payAddress: r1.payAddress, amountUsd: 3200, memo: 'Salary' },
        { id: '2', name: 'Agent', role: 'AI Agent', payAddress: r2.payAddress, amountUsd: 450, memo: 'API Budget' },
      ],
      0.25
    );

    expect(plan.ok).toBe(true);
    expect(plan.asset.anomaNetworkAddress).toBe(BSC_SHIELDED_ASSETS.USDT.anomaNetworkAddress);
    expect(plan.consumedTotalCents).toBe(plan.totalRecipientsCents + plan.gasFeeCents + plan.changeNoteCents);
    expect(plan.consumedNotes.length).toBe(1); // $5,000 single note covers $3,650.25 with minimum UTXOs!
    expect(Object.keys(plan.encryptedMemos).length).toBe(2);
  });

  it('prefers exact zero-change UTXO selection when available', async () => {
    const sender = createShieldedIdentity('DAO');
    const r1 = createShieldedIdentity('Bob');
    const notes: ShieldedNote[] = [
      { id: 'big', quantity: 500000n, label: '$5000' },
      { id: 'exact', quantity: 10025n, label: '$100.25' },
    ];
    const plan = await planShieldedBatchPayout(
      sender,
      'USDC',
      notes,
      [{ id: '1', name: 'Bob', role: 'Grant Recipient', payAddress: r1.payAddress, amountUsd: 100, memo: 'Grant' }],
      0.25
    );
    expect(plan.ok).toBe(true);
    expect(plan.changeNoteCents).toBe(0n);
    expect(plan.consumedNotes.map((n) => n.id)).toEqual(['exact']);
  });

  it('rejects overdrafts and invalid recipient PayAddresses cleanly', async () => {
    const sender = createShieldedIdentity('DAO');
    const badAddr = await planShieldedBatchPayout(
      sender,
      'USDT',
      [{ id: 'n1', quantity: 100000n, label: '$1000' }],
      [{ id: '1', name: 'Bad', role: 'Contributor', payAddress: '0x1234', amountUsd: 10, memo: '' }]
    );
    expect(badAddr.ok).toBe(false);

    const validRec = createShieldedIdentity('Ok');
    const overdraft = await planShieldedBatchPayout(
      sender,
      'USDT',
      [{ id: 'n1', quantity: 5000n, label: '$50' }],
      [{ id: '1', name: 'Ok', role: 'Contributor', payAddress: validRec.payAddress, amountUsd: 500, memo: '' }]
    );
    expect(overdraft.ok).toBe(false);
  });
});
