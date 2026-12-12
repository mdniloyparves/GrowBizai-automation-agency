import {
  ArrowRight,
  Bot,
  CalendarCheck,
  Clock,
  PhoneCall,
  Timer,
} from 'lucide-react';
import { formatDurationMMSS } from '../../services/voxflowService';
import type {
  VoxFlowAgent,
  VoxFlowCallLog,
  VoxFlowPlan,
} from '../../types/voxflow';

interface VoxFlowOverviewViewProps {
  activePlan: VoxFlowPlan;
  minutesUsed: number;
  agents: VoxFlowAgent[];
  callLogs: VoxFlowCallLog[];
  onStartCallWithAgent: (agentId: string) => void;
  onOpenBuilder: () => void;
  onOpenLogs: () => void;
}

export function VoxFlowOverviewView({
  activePlan,
  minutesUsed,
  agents,
  callLogs,
  onStartCallWithAgent,
  onOpenBuilder,
  onOpenLogs,
}: VoxFlowOverviewViewProps) {
  const remainingMinutes = Math.max(0, activePlan.includedMinutes - minutesUsed);
  const usagePct = Math.min(
    100,
    Math.round((minutesUsed / activePlan.includedMinutes) * 100),
  );

  const avgDurationSec =
    callLogs.length > 0
      ? Math.round(
          callLogs.reduce((sum, c) => sum + c.durationSeconds, 0) / callLogs.length,
        )
      : 0;

  const bookedCount = callLogs.filter((c) => c.appointmentBooked).length;
  const conversionRate =
    callLogs.length > 0 ? Math.round((bookedCount / callLogs.length) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Calls Handled</span>
            <PhoneCall className="w-4 h-4 text-[#6366F1]" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-white">
            {callLogs.length}
          </p>
          <p className="text-[11px] text-slate-400">Inbound &amp; outbound logged</p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Remaining Voice Minutes</span>
            <Timer className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-[#10B981]">
            {remainingMinutes}
            <span className="text-base font-normal text-slate-400">
              /{activePlan.includedMinutes}
            </span>
          </p>
          <p className="text-[11px] text-slate-400">
            {activePlan.name} · {activePlan.extraMinuteRate}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Average Call Duration</span>
            <Clock className="w-4 h-4 text-[#6366F1]" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-white">
            {formatDurationMMSS(avgDurationSec)}
          </p>
          <p className="text-[11px] text-slate-400">Low-latency neural voice</p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Appointment Conversion</span>
            <CalendarCheck className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-white">
            {conversionRate}%
          </p>
          <p className="text-[11px] text-slate-400">
            {bookedCount} of {callLogs.length} calls converted
          </p>
        </div>
      </div>

      {/* Live Minute Balance Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-white">
            Monthly Voice Minutes Balance ({activePlan.name})
          </span>
          <span className="font-mono tabular-nums text-slate-300">
            {minutesUsed} used · {remainingMinutes} mins remaining
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[#090D16] border border-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#6366F1] to-[#10B981] transition-all duration-300"
            style={{ width: `${usagePct}%` }}
          />
        </div>
      </div>

      {/* Active Voice Agents + Recent Call Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Active Voice Agents ({agents.length})
            </h2>
            <button
              type="button"
              onClick={onOpenBuilder}
              className="text-xs font-medium text-[#6366F1] hover:text-indigo-300"
            >
              Manage Agents
            </button>
          </div>

          <div className="space-y-3">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className="p-4 rounded-xl bg-[#090D16] border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#10B981] shrink-0" />
                    <p className="text-sm font-semibold text-white truncate">{agent.name}</p>
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{agent.phoneNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartCallWithAgent(agent.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#10B981] hover:bg-[#059669] text-[#090D16] transition-colors shrink-0 whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Recent Call Logs &amp; Sentiment
            </h2>
            <button
              type="button"
              onClick={onOpenLogs}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981] hover:text-emerald-300"
            >
              <span>All Recordings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Caller</th>
                  <th className="py-2.5 px-3 font-medium">Agent</th>
                  <th className="py-2.5 px-3 font-medium text-right">Duration</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Sentiment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {callLogs.slice(0, 5).map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-white">{log.callerName}</p>
                      <p className="text-[11px] font-mono text-slate-400">{log.callerNumber}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-300 truncate max-w-[180px]">
                      {log.agentName}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                      {formatDurationMMSS(log.durationSeconds)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <span
                        className={`font-medium ${
                          log.sentiment === 'Positive'
                            ? 'text-[#10B981]'
                            : log.sentiment === 'Negative'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }`}
                      >
                        {log.sentiment}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
