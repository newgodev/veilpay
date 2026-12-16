import React from 'react';
import { BatchPayoutPlan } from '../lib/anomaEngine';

interface Props {
  recipientCount: number;
  plan: BatchPayoutPlan | null;
}

export const AnomaFlowSvg: React.FC<Props> = ({ recipientCount, plan }) => {
  const notesIn = plan?.ok ? plan.consumedNotes.length : 0;
  const notesOut = plan?.ok ? plan.createdResourcesCount : recipientCount + 1;
  const zeroChange = plan?.ok && plan.changeNoteCents === 0n;

  return (
    <svg viewBox="0 0 920 220" className="svg-flow" role="img" aria-label="Public BSC Payroll vs AnomaPay Shielded Multi-Receiver Pool">
      <rect x="0" y="0" width="920" height="220" rx="14" fill="#090f1d" stroke="#1e293b" strokeWidth="1.5" />

      {/* Left: Transparent BSC Payroll */}
      <g transform="translate(20, 18)">
        <rect width="380" height="184" rx="10" fill="#111827" stroke="#ef4444" strokeOpacity="0.45" strokeWidth="1.4" />
        <text x="14" y="24" fill="#f87171" fontSize="11" fontWeight="700" fontFamily="monospace">STANDARD BSC ERC-20 PAYROLL (PUBLIC)</text>
        <text x="14" y="42" fill="#94a3b8" fontSize="10.2">BscScan exposes company runway &amp; every salary</text>
        <rect x="16" y="58" width="110" height="46" rx="7" fill="#1e293b" stroke="#ef4444" />
        <text x="26" y="78" fill="#fca5a5" fontSize="10" fontFamily="monospace">DAO Treasury</text>
        <text x="26" y="94" fill="#94a3b8" fontSize="9.2" fontFamily="monospace">$142k visible</text>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(210, ${54 + i * 38})`}>
            <line x1="-84" y1="18" x2="0" y2="14" stroke="#ef4444" strokeWidth="1.4" strokeDasharray="3 3" />
            <rect width="154" height="28" rx="6" fill="#1e293b" />
            <text x="10" y="18" fill="#fca5a5" fontSize="9.8" fontFamily="monospace">
              {i === 0 ? 'Dev A: $3,200 EXPOSED' : i === 1 ? 'Dev B: $2,100 EXPOSED' : 'AI Agent: $450 EXPOSED'}
            </text>
          </g>
        ))}
        <text x="16" y="172" fill="#f87171" fontSize="9.8" fontFamily="monospace">N transactions · N gas fees in BNB · 100% public graph</text>
      </g>

      {/* Right: AnomaPay Shielded Pool (ARM) */}
      <g transform="translate(422, 18)">
        <rect width="478" height="184" rx="10" fill="#111827" stroke="#22c55e" strokeOpacity="0.6" strokeWidth="1.6" />
        <text x="14" y="24" fill="#4ade80" fontSize="11" fontWeight="700" fontFamily="monospace">ANOMAPAY SHIELDED POOL · ARM MULTI-RECEIVER (BNB 56)</text>
        <text x="14" y="42" fill="#94a3b8" fontSize="10.2">Real @anomaorg/anoma-app-sdk 4-Key PayAddress + selectUTXOs + Gas Abstraction</text>

        <rect x="16" y="60" width="116" height="82" rx="8" fill="#0f172a" stroke="#38bdf8" />
        <text x="24" y="80" fill="#38bdf8" fontSize="10" fontWeight="700" fontFamily="monospace">CONSUMED UTXOs</text>
        <text x="24" y="99" fill="#e2e8f0" fontSize="10.5" fontFamily="monospace">{notesIn || 2} shielded notes</text>
        <text x="24" y="117" fill="#94a3b8" fontSize="9.2" fontFamily="monospace">Nullifiers spent</text>
        <text x="24" y="132" fill="#4ade80" fontSize="9.2" fontFamily="monospace">{zeroChange ? 'Exact 0-change ✓' : 'Min-change UTXO'}</text>

        <line x1="132" y1="101" x2="174" y2="101" stroke="#4ade80" strokeWidth="2" />

        <rect x="174" y="56" width="136" height="90" rx="10" fill="#172554" stroke="#f0b90b" strokeWidth="1.5" />
        <text x="184" y="78" fill="#f0b90b" fontSize="10" fontWeight="700" fontFamily="monospace">ANOMA ARM PROOF</text>
        <text x="184" y="97" fill="#e2e8f0" fontSize="9.8">Protocol Adapter</text>
        <text x="184" y="114" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">56:USDT Shielded</text>
        <text x="184" y="132" fill="#4ade80" fontSize="9.3" fontFamily="monospace">Gas paid in USDT</text>

        <line x1="310" y1="101" x2="344" y2="101" stroke="#4ade80" strokeWidth="2" />

        <rect x="344" y="60" width="118" height="82" rx="8" fill="#0f172a" stroke="#4ade80" />
        <text x="352" y="80" fill="#4ade80" fontSize="10" fontWeight="700" fontFamily="monospace">CREATED NOTES</text>
        <text x="352" y="99" fill="#e2e8f0" fontSize="10.5" fontFamily="monospace">{notesOut} encrypted</text>
        <text x="352" y="117" fill="#94a3b8" fontSize="9.2" fontFamily="monospace">184-char PayAddr</text>
        <text x="352" y="132" fill="#86efac" fontSize="9.2" fontFamily="monospace">0 amounts leaked</text>

        <text x="16" y="172" fill="#4ade80" fontSize="9.8" fontFamily="monospace">
          1 atomic batch · 4-key separation (Authority / Nullifier / Encryption / Discovery) · Zero salary exposure
        </text>
      </g>
    </svg>
  );
};
