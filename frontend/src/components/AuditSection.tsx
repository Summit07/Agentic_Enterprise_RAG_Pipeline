"use client";

import { useState, useEffect } from "react";
import { fetchAuditLogs } from "@/lib/api";
import { AuditLogEntry } from "@/types";
import { formatDate } from "@/lib/utils";
import {
  ShieldCheck,
  RefreshCw,
  Search,
  CheckCircle2,
  Globe,
  Bot,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Workflow,
  Calendar,
  Layers,
  ExternalLink,
  Activity,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";

export function AuditSection() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});

  const loadLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAuditLogs(100);
      setLogs(res.logs || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const toggleRow = (id: number) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredLogs = logs.filter((log) => {
    if (filter === "all") return true;
    return log.source_used === filter;
  });

  const kbCount = logs.filter((l) => l.source_used === "private_kb").length;
  const webCount = logs.filter((l) => l.source_used === "web" || l.source_used === "web_search").length;
  const directCount = logs.filter((l) => l.source_used === "direct").length;

  const getSourceBadge = (source: string) => {
    switch (source) {
      case "private_kb":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Private KB</span>
          </span>
        );
      case "web":
      case "web_search":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Globe className="w-3 h-3 text-amber-600" />
            <span>Web Fallback</span>
          </span>
        );
      case "direct":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Bot className="w-3 h-3 text-blue-600" />
            <span>Direct</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <span>{source}</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-950/80 border border-indigo-200/80 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Enterprise SQLite Audit Trail</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Query Audit & Reasoning Logs
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Every IT inquiry, routing choice, and LangGraph reasoning step recorded for compliance and observability.
            </p>
          </div>

          <button
            onClick={loadLogs}
            disabled={loading}
            className="self-start sm:self-center flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-indigo-500" : ""}`} />
            <span>Refresh Logs</span>
          </button>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Queries</span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{logs.length}</p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Private KB</span>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{kbCount}</p>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40">
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider">Web Search</span>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">{webCount}</p>
          </div>
          <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40">
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">Direct Chat</span>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-1">{directCount}</p>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: "all", label: "All Logs" },
          { key: "private_kb", label: "Private KB" },
          { key: "web", label: "Web Search" },
          { key: "direct", label: "Direct Answers" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              filter === t.key
                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/20"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Audit Log Entries List */}
      <div className="space-y-3">
        {loading && logs.length === 0 ? (
          <div className="p-12 text-center rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50">
            <RefreshCw className="w-6 h-6 animate-spin text-indigo-500 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Loading audit records from SQLite...</p>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
            <p className="font-semibold">Failed to load audit logs</p>
            <p className="text-xs mt-1">{error}</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 space-y-2">
            <Search className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No audit logs found
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Ask questions in the Copilot Chat tab to generate autonomous execution audit entries.
            </p>
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-sm hover:shadow transition-all overflow-hidden"
            >
              <div
                onClick={() => toggleRow(log.id)}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-mono text-slate-400">#{log.id}</span>
                    {getSourceBadge(log.source_used)}
                    <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {formatDate(log.created_at)}
                    </span>
                    {log.feedback_score !== undefined && log.feedback_score !== null && (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        log.feedback_score > 0
                          ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400"
                          : "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400"
                      }`}>
                        {log.feedback_score > 0 ? (
                          <>
                            <ThumbsUp className="w-2.5 h-2.5" />
                            <span>Helpful</span>
                          </>
                        ) : (
                          <>
                            <ThumbsDown className="w-2.5 h-2.5" />
                            <span>Unhelpful</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {log.question}
                  </h3>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Workflow className="w-3.5 h-3.5 text-purple-500" />
                    <span>{log.trace?.length || 0} trace steps</span>
                  </span>
                  {expandedRows[log.id] ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* Expanded Reasoning Trace */}
              {expandedRows[log.id] && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-200/60 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
                    LangGraph Step-by-Step Execution Trace:
                  </span>
                  {log.trace && log.trace.length > 0 ? (
                    <div className="space-y-1.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {log.trace.map((step, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="text-indigo-500 font-bold shrink-0">[{idx + 1}]</span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No trace recorded for this query.</p>
                  )}

                  {/* Observability Details */}
                  {(log.run_id || log.trace_url) && (
                    <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="text-slate-500 font-mono text-[11px]">
                          LangSmith Run: {log.run_id ? log.run_id : "N/A"}
                        </span>
                      </div>

                      {log.trace_url && (
                        <a
                          href={log.trace_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 font-medium text-[11px] transition-colors"
                        >
                          <span>Open in LangSmith</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

