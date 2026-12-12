import { Lock, Phone, Plus, ShieldCheck } from 'lucide-react';
import type {
  VoxFlowAgent,
  VoxFlowPhoneNumber,
  VoxFlowPlan,
} from '../../types/voxflow';

interface VoxFlowNumbersViewProps {
  phoneNumbers: VoxFlowPhoneNumber[];
  agents: VoxFlowAgent[];
  activePlan: VoxFlowPlan;
  onAssignAgent: (numberId: string, agentId: string) => void;
  onProvisionNumber: (newNumber: VoxFlowPhoneNumber) => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'growth' | 'enterprise') => void;
}

export function VoxFlowNumbersView({
  phoneNumbers,
  agents,
  activePlan,
  onAssignAgent,
  onProvisionNumber,
  onTriggerPaywall,
}: VoxFlowNumbersViewProps) {
  const handleBuyNumber = () => {
    if (activePlan.id === 'starter') {
      onTriggerPaywall('Inbound & Outbound Dedicated Phone Numbers', 'growth');
      return;
    }

    const suffix = Math.floor(1000 + Math.random() * 8999);
    onProvisionNumber({
      id: `num-${Date.now()}`,
      number: `+1 (512) 890-${suffix}`,
      region: 'US Central · Austin',
      assignedAgentId: agents[0]?.id ?? '',
      capabilities: 'Inbound + Outbound Voice',
      status: 'Active',
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#10B981]">Telephony &amp; SIP Routing</p>
          <h2 className="font-display text-xl font-bold text-white">
            Inbound &amp; Outbound Phone Numbers
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Route dedicated local or toll-free lines directly to any AI Voice Agent.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBuyNumber}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap self-start"
        >
          {activePlan.id === 'starter' ? (
            <Lock className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>Provision Phone Number</span>
        </button>
      </div>

      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#090D16] border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3.5 px-5 font-medium">Phone Number</th>
                <th className="py-3.5 px-5 font-medium">Region</th>
                <th className="py-3.5 px-5 font-medium">Capabilities</th>
                <th className="py-3.5 px-5 font-medium">Assigned Voice Agent</th>
                <th className="py-3.5 px-5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {phoneNumbers.map((num) => (
                <tr key={num.id} className="hover:bg-white/[0.02]">
                  <td className="py-4 px-5 font-mono tabular-nums text-sm font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>{num.number}</span>
                    </div>
                  </td>
                  <td className="py-4 px-5 text-slate-300">{num.region}</td>
                  <td className="py-4 px-5 text-slate-400">{num.capabilities}</td>
                  <td className="py-4 px-5">
                    <select
                      value={num.assignedAgentId}
                      onChange={(e) => onAssignAgent(num.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#090D16] border border-slate-800 text-xs text-white focus:outline-none focus:border-[#6366F1]"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-4 px-5 text-right font-medium text-[#10B981]">
                    {num.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom SIP Trunking Banner */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#6366F1] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Custom SIP Trunking &amp; 50 Concurrent Calls
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect Twilio, Telnyx, or enterprise PBX trunks directly on Enterprise / Agency.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (activePlan.id !== 'enterprise') {
              onTriggerPaywall('Custom SIP Trunking & 50 Concurrent Calls', 'enterprise');
            }
          }}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#090D16] border border-slate-700 text-white hover:border-[#6366F1] whitespace-nowrap self-start"
        >
          {activePlan.id === 'enterprise' ? 'SIP Trunk Ready' : 'Configure Custom SIP'}
        </button>
      </div>
    </div>
  );
}
