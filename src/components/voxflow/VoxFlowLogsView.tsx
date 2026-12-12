import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  Search,
  Volume2,
} from 'lucide-react';
import {
  formatDurationMMSS,
  speakTextWithBrowserTTS,
  stopBrowserTTS,
} from '../../services/voxflowService';
import type { CallSentiment, VoxFlowCallLog } from '../../types/voxflow';

interface VoxFlowLogsViewProps {
  callLogs: VoxFlowCallLog[];
}

export function VoxFlowLogsView({ callLogs }: VoxFlowLogsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sentimentFilter, setSentimentFilter] = useState<'All' | CallSentiment>('All');
  const [selectedCallId, setSelectedCallId] = useState(callLogs[0]?.id ?? '');
  const [playingCallId, setPlayingCallId] = useState<string | null>(null);
  const [playbackProgress, setPlaybackProgress] = useState(0);

  const filteredLogs = callLogs.filter((log) => {
    const matchesSentiment =
      sentimentFilter === 'All' || log.sentiment === sentimentFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      log.callerName.toLowerCase().includes(q) ||
      log.callerNumber.toLowerCase().includes(q) ||
      log.agentName.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q);
    return matchesSentiment && matchesSearch;
  });

  const activeLog =
    filteredLogs.find((l) => l.id === selectedCallId) ?? filteredLogs[0] ?? null;

  useEffect(() => {
    return () => stopBrowserTTS();
  }, []);

  useEffect(() => {
    if (!playingCallId) return;
    const timer = window.setInterval(() => {
      setPlaybackProgress((prev) => {
        if (prev >= 100) {
          setPlayingCallId(null);
          return 0;
        }
        return prev + 8;
      });
    }, 500);
    return () => window.clearInterval(timer);
  }, [playingCallId]);

  const handleTogglePlay = (log: VoxFlowCallLog) => {
    if (playingCallId === log.id) {
      stopBrowserTTS();
      setPlayingCallId(null);
      setPlaybackProgress(0);
      return;
    }

    setSelectedCallId(log.id);
    setPlayingCallId(log.id);
    setPlaybackProgress(8);

    const speechSample =
      log.transcript
        .slice(0, 3)
        .map((t) => `${t.sender === 'agent' ? 'Agent' : 'Caller'}: ${t.text}`)
        .join('. ') || log.summary;

    speakTextWithBrowserTTS(speechSample, 'emma-us', () => {
      setPlayingCallId(null);
      setPlaybackProgress(0);
    });
  };

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#10B981]">Call Logs &amp; Recordings</p>
          <h2 className="font-display text-xl font-bold text-white">
            Recorded Calls, Waveforms &amp; Extracted Action Items
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#090D16] border border-slate-800 rounded-lg">
            {(['All', 'Positive', 'Neutral', 'Negative'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setSentimentFilter(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  sentimentFilter === status
                    ? 'bg-[#6366F1] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search caller or summary..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#090D16] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#6366F1]"
            />
          </div>
        </div>
      </div>

      {/* Master-Detail Call Log Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {filteredLogs.length === 0 ? (
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              No call logs match your current search or sentiment filter.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const selected = activeLog?.id === log.id;
              const isPlaying = playingCallId === log.id;
              return (
                <article
                  key={log.id}
                  onClick={() => setSelectedCallId(log.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                    selected
                      ? 'bg-[#111827] border-[#6366F1]'
                      : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {log.callerName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {log.callerNumber} · {log.direction}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        log.sentiment === 'Positive'
                          ? 'text-[#10B981]'
                          : log.sentiment === 'Negative'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {log.sentiment}
                    </span>
                  </div>

                  {/* Playable Audio Waveform Bar */}
                  <div className="p-2.5 rounded-lg bg-[#090D16] border border-slate-800 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePlay(log);
                      }}
                      className="w-7 h-7 rounded-full bg-[#6366F1] hover:bg-[#4F46E5] text-white flex items-center justify-center shrink-0"
                      aria-label={isPlaying ? 'Pause recording' : 'Play recording'}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <div className="flex items-center gap-0.5 flex-1 h-6">
                      {log.waveform.map((val, idx) => {
                        const pct = ((idx + 1) / log.waveform.length) * 100;
                        const activeBar = isPlaying && pct <= playbackProgress;
                        return (
                          <span
                            key={`bar-${log.id}-${idx}`}
                            className={`flex-1 rounded-full transition-colors ${
                              activeBar ? 'bg-[#10B981]' : 'bg-slate-700'
                            }`}
                            style={{ height: `${Math.max(20, val)}%` }}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-300 shrink-0">
                      {formatDurationMMSS(log.durationSeconds)}
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Full Call Transcript & AI Summary */}
        {activeLog && (
          <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <p className="text-xs font-medium text-[#10B981]">
                  {activeLog.agentName} · {activeLog.direction}
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  {activeLog.callerName} ({activeLog.callerNumber})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePlay(activeLog)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#090D16] border border-slate-700 text-white hover:border-[#6366F1] whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{playingCallId === activeLog.id ? 'Stop Playback' : 'Listen Recording'}</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#090D16] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">AI Call Summary</span>
                <span
                  className={`font-semibold ${
                    activeLog.sentiment === 'Positive'
                      ? 'text-[#10B981]'
                      : activeLog.sentiment === 'Negative'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                  }`}
                >
                  {activeLog.sentiment} Sentiment
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeLog.summary}</p>
              {activeLog.actionItems.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <p className="text-xs font-semibold text-white">Extracted Action Items</p>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {activeLog.actionItems.map((item, i) => (
                      <li key={`act-${i}`} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-white">Full Call Transcript</p>
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {activeLog.transcript.map((turn) => (
                  <div
                    key={turn.id}
                    className={`p-3 rounded-xl text-xs space-y-1 ${
                      turn.sender === 'agent'
                        ? 'bg-[#6366F1]/15 border border-[#6366F1]/30 text-slate-100'
                        : 'bg-[#090D16] border border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-300">
                        {turn.sender === 'agent' ? activeLog.agentName.split(' - ')[0] : activeLog.callerName}
                      </span>
                      <span className="font-mono tabular-nums">{turn.timestamp}</span>
                    </div>
                    <p className="leading-relaxed">{turn.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
