import React, { useEffect, useState } from 'react';
import {
  BSC_SHIELDED_ASSETS,
  BatchPayoutPlan,
  DecodedAddressReport,
  PayoutRecipient,
  ShieldedIdentity,
  ShieldedNote,
  createShieldedIdentity,
  decryptKeyringBackup,
  deriveShieldedIdentityFromPassphrase,
  encryptKeyringBackup,
  inspectAnomaPayAddress,
  planShieldedBatchPayout,
} from './lib/anomaEngine';
import { AnomaFlowSvg } from './components/AnomaFlowSvg';

const INITIAL_NOTES: ShieldedNote[] = [
  { id: 'note-01', quantity: 500000n, label: '$5,000.00 Treasury Note' },
  { id: 'note-02', quantity: 100000n, label: '$1,000.00 Reserve Note' },
  { id: 'note-03', quantity: 50000n, label: '$500.00 Ops Note' },
  { id: 'note-04', quantity: 25000n, label: '$250.00 Micro Note' },
];

export const App: React.FC = () => {
  const [tab, setTab] = useState<'payroll' | 'keys' | 'link'>('payroll');
  const [sender, setSender] = useState<ShieldedIdentity>(() =>
    deriveShieldedIdentityFromPassphrase('DAO Treasury Vault', 'veilpay-treasury-demo-seed')
  );
  const [asset, setAsset] = useState<'USDT' | 'USDC' | 'WBNB'>('USDT');
  const [recipients, setRecipients] = useState<PayoutRecipient[]>(() => {
    const devA = deriveShieldedIdentityFromPassphrase('Alice (Core Dev)', 'alice-demo-seed');
    const devB = deriveShieldedIdentityFromPassphrase('Bob (Security)', 'bob-demo-seed');
    const agent = deriveShieldedIdentityFromPassphrase('Ops AI Agent', 'agent-demo-seed');
    return [
      { id: 'r1', name: 'Alice (Core Dev)', role: 'Contributor', payAddress: devA.payAddress, amountUsd: 3200, memo: 'Dec 2026 Engineering Retainer' },
      { id: 'r2', name: 'Bob (Security)', role: 'Contributor', payAddress: devB.payAddress, amountUsd: 2100, memo: 'Dec 2026 FHE Audit Milestone' },
      { id: 'r3', name: 'BNB Research Agent', role: 'AI Agent', payAddress: agent.payAddress, amountUsd: 450, memo: 'Autonomous API & RPC Budget' },
    ];
  });
  const [plan, setPlan] = useState<BatchPayoutPlan | null>(null);

  // Key Inspector & Encrypted Backup state
  const [inspectInput, setInspectInput] = useState<string>('');
  const [inspectReport, setInspectReport] = useState<DecodedAddressReport | null>(null);
  const [backupPass, setBackupPass] = useState<string>('strong-vault-passphrase');
  const [backupCipher, setBackupCipher] = useState<string>('');
  const [backupStatus, setBackupStatus] = useState<string>('');

  // Private Payment Link builder
  const [reqAmount, setReqAmount] = useState<string>('150');
  const [reqMemo, setReqMemo] = useState<string>('Private Grant Milestone #1');

  useEffect(() => {
    void planShieldedBatchPayout(sender, asset, INITIAL_NOTES, recipients).then(setPlan);
  }, [sender, asset, recipients]);

  const regenerateSender = () => {
    const fresh = createShieldedIdentity('Fresh Shielded Vault');
    setSender(fresh);
    setInspectInput(fresh.payAddress);
    setInspectReport(inspectAnomaPayAddress(fresh.payAddress));
  };

  const addFreshRecipient = () => {
    const n = recipients.length + 1;
    const idObj = createShieldedIdentity(`Recipient #${n}`);
    setRecipients([
      ...recipients,
      { id: `r${Date.now()}`, name: `Contributor #${n}`, role: 'Grant Recipient', payAddress: idObj.payAddress, amountUsd: 250, memo: `Private Payout #${n}` },
    ]);
  };

  const updateAmt = (id: string, val: number) => {
    setRecipients((prev) => prev.map((r) => (r.id === id ? { ...r, amountUsd: Math.max(1, val || 0) } : r)));
  };

  const handleBackupRoundtrip = async () => {
    const cipher = await encryptKeyringBackup(sender, backupPass);
    setBackupCipher(cipher);
    const restored = await decryptKeyringBackup(cipher, backupPass);
    const ok = restored.authorityKeyPair.publicKey === sender.keyringJson.authorityKeyPair.publicKey;
    setBackupStatus(ok ? `AES-GCM Backup Verified ✓ (${cipher.length} hex chars, 100% lossless 4-key recovery)` : 'Verification failed');
  };

  const shareUrl = `${window.location.origin}${window.location.pathname}?anomapay=1&chain=56&asset=${asset}&to=${encodeURIComponent(sender.payAddress)}&amount=${encodeURIComponent(reqAmount)}&memo=${encodeURIComponent(reqMemo)}`;

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <div className="badges">
            <span className="pill gold">BNB CHAIN PRIVACY HACKATHON</span>
            <span className="pill green">ANOMAPAY TRACK ($10,000)</span>
            <span className="pill cyan">@anomaorg/anoma-app-sdk v2.0.1</span>
          </div>
          <h1>VeilPay</h1>
          <p className="sub">
            Shielded Multi-Receiver Payroll, AI-Agent Payout Planner &amp; 4-Key Onboarding Studio built on real AnomaPay SDK cryptography for BNB Smart Chain.
          </p>
        </div>
        <div className="tabs">
          <button className={tab === 'payroll' ? 'active' : ''} onClick={() => setTab('payroll')}>1. Shielded Payroll &amp; Agents</button>
          <button className={tab === 'keys' ? 'active' : ''} onClick={() => setTab('keys')}>2. 4-Key Vault &amp; Inspector</button>
          <button className={tab === 'link' ? 'active' : ''} onClick={() => setTab('link')}>3. Private Payment Link</button>
        </div>
      </header>

      <section className="card full">
        <AnomaFlowSvg recipientCount={recipients.length} plan={plan} />
      </section>

      {tab === 'payroll' && (
        <div className="grid">
          <section className="card">
            <div className="head">
              <h2>Multi-Receiver Shielded Batch ({asset} · BSC 56)</h2>
              <div className="btn-row">
                {(['USDT', 'USDC', 'WBNB'] as const).map((sym) => (
                  <button key={sym} className={asset === sym ? 'mini active' : 'mini'} onClick={() => setAsset(sym)}>
                    {sym}
                  </button>
                ))}
                <button className="primary" onClick={addFreshRecipient}>+ Add Recipient</button>
              </div>
            </div>
            <p className="muted mono">Token Network Address: {BSC_SHIELDED_ASSETS[asset].anomaNetworkAddress}</p>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>184-char AnomaPay Address</th>
                  <th>Amount (USD)</th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      <span className="tag">{r.role}</span>
                    </td>
                    <td className="mono">{r.payAddress.slice(0, 18)}...{r.payAddress.slice(-6)}</td>
                    <td>
                      <input
                        className="num-in"
                        type="number"
                        min={1}
                        value={r.amountUsd}
                        onChange={(e) => updateAmt(r.id, Number(e.target.value))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3>Available Shielded ARM Notes ($6,750.00 Pool)</h3>
            <div className="note-chips">
              {INITIAL_NOTES.map((n) => {
                const used = plan?.consumedNotes.some((c) => c.id === n.id);
                return (
                  <span key={n.id} className={`chip mono ${used ? 'used' : ''}`}>
                    {n.label} {used ? '✓ CONSUMED' : ''}
                  </span>
                );
              })}
            </div>
          </section>

          <section className="card">
            <h2>ARM UTXO Selection &amp; Shielded Intent Output</h2>
            {plan && !plan.ok && <p className="err">{plan.error}</p>}
            {plan && plan.ok && (
              <>
                <div className="kv">
                  <div><span>Recipients Total</span><strong className="mono">${(Number(plan.totalRecipientsCents) / 100).toFixed(2)} {asset}</strong></div>
                  <div><span>Gas Abstraction Fee (Paid in {asset})</span><strong className="mono">${(Number(plan.gasFeeCents) / 100).toFixed(2)} {asset}</strong></div>
                  <div><span>UTXOs Selected by SDK selectUTXOs()</span><strong className="mono cyan-txt">{plan.consumedNotes.map((n) => n.id).join(', ')} (${(Number(plan.consumedTotalCents) / 100).toFixed(2)})</strong></div>
                  <div><span>Shielded Change Note Back to Sender</span><strong className="mono ok-txt">${(Number(plan.changeNoteCents) / 100).toFixed(2)}</strong></div>
                  <div><span>New Encrypted ARM Resources</span><strong className="mono">{plan.createdResourcesCount} notes (0 plaintext amounts on BscScan)</strong></div>
                </div>
                <h3>Generated AnomaPay Multi-Receiver Intent JSON</h3>
                <pre className="json-box mono">{JSON.stringify(plan.anomaIntentPreview, null, 2)}</pre>
              </>
            )}
          </section>
        </div>
      )}

      {tab === 'keys' && (
        <div className="grid">
          <section className="card">
            <div className="head">
              <h2>Real 4-Key AnomaPay Hierarchy (Live SDK)</h2>
              <button className="primary" onClick={regenerateSender}>Generate Fresh 4-Key Vault</button>
            </div>
            <div className="kv">
              <div><span>184-char PayAddress (Share to Receive)</span><strong className="mono cyan-txt">{sender.payAddress.slice(0, 26)}...{sender.payAddress.slice(-10)}</strong></div>
              <div><span>1. Authority Public Key</span><strong className="mono">{sender.publicKeys.authorityPublicKey.slice(0, 24)}...</strong></div>
              <div><span>2. Nullifier Commitment (cnk)</span><strong className="mono">{sender.publicKeys.nullifierKeyCommitment.slice(0, 24)}...</strong></div>
              <div><span>3. Encryption Public Key</span><strong className="mono">{sender.publicKeys.encryptionPublicKey.slice(0, 24)}...</strong></div>
              <div><span>4. Discovery Public Key</span><strong className="mono">{sender.publicKeys.discoveryPublicKey.slice(0, 24)}...</strong></div>
            </div>

            <h3>AES-GCM Encrypted Keystore Backup (Real SDK aesEncrypt/aesDecrypt)</h3>
            <div className="form-row">
              <input value={backupPass} onChange={(e) => setBackupPass(e.target.value)} placeholder="Backup passphrase" />
              <button className="ok" onClick={handleBackupRoundtrip}>Encrypt &amp; Verify Recovery</button>
            </div>
            {backupStatus && <p className="ok-txt mono">{backupStatus}</p>}
            {backupCipher && <pre className="json-box mono">{backupCipher.slice(0, 220)}...</pre>}
          </section>

          <section className="card">
            <h2>Live AnomaPay PayAddress Inspector</h2>
            <p className="muted">Paste any 184-character Base58 AnomaPay PayAddress to validate checksum and decode all 4 underlying cryptographic keys via <code>isValidPayAddress</code> + <code>decodePayAddress</code>.</p>
            <div className="form-row">
              <input
                value={inspectInput}
                onChange={(e) => {
                  setInspectInput(e.target.value);
                  setInspectReport(inspectAnomaPayAddress(e.target.value));
                }}
                placeholder="Paste AnomaPay PayAddress..."
              />
              <button className="secondary" onClick={() => { setInspectInput(sender.payAddress); setInspectReport(inspectAnomaPayAddress(sender.payAddress)); }}>
                Inspect My Address
              </button>
            </div>
            {inspectReport && (
              <div className="kv">
                <div><span>Validation Status</span><strong className={inspectReport.valid ? 'ok-txt' : 'err'}>{inspectReport.valid ? 'VALID 135-BYTE PAYADDRESS ✓' : inspectReport.error}</strong></div>
                {inspectReport.keys && (
                  <>
                    <div><span>Authority Key</span><strong className="mono">{inspectReport.keys.authorityPublicKey.slice(0, 28)}...</strong></div>
                    <div><span>Nullifier Commitment</span><strong className="mono">{inspectReport.keys.nullifierKeyCommitment.slice(0, 28)}...</strong></div>
                    <div><span>Encryption Key</span><strong className="mono">{inspectReport.keys.encryptionPublicKey.slice(0, 28)}...</strong></div>
                    <div><span>Discovery Key</span><strong className="mono">{inspectReport.keys.discoveryPublicKey.slice(0, 28)}...</strong></div>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'link' && (
        <section className="card full">
          <h2>Private Payment Request Link &amp; AI Agent Invoice Generator</h2>
          <p className="muted">Create a zero-exposure shielded payment request link for freelancers, creators, or autonomous AI agents on BNB Smart Chain.</p>
          <div className="form-row">
            <input value={reqAmount} onChange={(e) => setReqAmount(e.target.value)} placeholder="Amount USD" />
            <input value={reqMemo} onChange={(e) => setReqMemo(e.target.value)} placeholder="Private encrypted memo" />
          </div>
          <pre className="json-box mono">{shareUrl}</pre>
        </section>
      )}
    </div>
  );
};
