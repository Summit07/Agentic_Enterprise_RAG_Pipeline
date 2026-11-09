"use client";

import { useEffect, useState } from "react";
import { fetchHealth } from "@/lib/api";
import { HealthResponse } from "@/types";
import { Activity, RefreshCw } from "lucide-react";

export function HealthBadge() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const checkHealth = async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await fetchHealth();
      setHealth(res);
    } catch {
      setError(true);
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !health) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 text-slate-500">
        <Activity className="w-3.5 h-3.5 animate-pulse text-indigo-500" />
        <span>Connecting...</span>
      </div>
    );
  }

  if (error || !health) {
    return (
      <button
        onClick={checkHealth}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors shadow-xs"
        title="FastAPI Backend offline - click to retry"
      >
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
        <span>Backend Offline</span>
        <RefreshCw className="w-3 h-3 ml-0.5" />
      </button>
    );
  }

  return (
    <div
      onClick={checkHealth}
      className="cursor-pointer flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-xs transition-all hover:border-emerald-300 hover:shadow-sm"
      title={`Connected to ${health.service} (${health.environment}) - click to refresh`}
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
      </span>
      <span>API Online</span>
      <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] uppercase font-mono font-bold rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
        v{health.version}
      </span>
    </div>
  );
}

