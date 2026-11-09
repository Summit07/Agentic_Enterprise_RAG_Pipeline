"use client";

import { useState, useEffect } from "react";
import {
  fetchBenchmarkCases,
  runEvaluation,
  fetchEvalHistory,
  fetchEvalRunDetails,
} from "@/lib/api";
import {
  BenchmarkTestCase,
  EvalRunResponse,
  EvalHistoryItem,
} from "@/types";
import { formatDate } from "@/lib/utils";
import {
  Award,
  Activity,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Play,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  TrendingUp,
  BarChart3,
  Target,
  FileCheck,
  Check,
  Zap,
} from "lucide-react";

export function EvalSection() {
  const FALLBACK_BENCHMARK_CASES: BenchmarkTestCase[] = [
    {
      id: "tc-vpn-01",
      category: "vpn",
      question: "How do I connect to the company VPN from home?",
      ground_truth:
        "Install the NovaSecure VPN client from the internal Software Portal. Sign in with your company email and password, complete MFA, and select the closest corporate gateway.",
      expected_source: "private_kb",
    },
    {
      id: "tc-pwd-02",
      category: "password",
      question: "What is the company password policy and how do I reset my password?",
      ground_truth:
        "Company passwords must be at least 14 characters. Employees should use the self-service identity portal for normal password resets. After five failed login attempts, the account may be temporarily locked.",
      expected_source: "private_kb",
    },
    {
      id: "tc-mfa-03",
      category: "security",
      question: "Can IT support ask me to share my MFA code over phone or chat?",
      ground_truth:
        "No. Employees must never share passwords or MFA codes with support personnel. Approved MFA methods are the company authenticator app and registered hardware security keys.",
      expected_source: "private_kb",
    },
    {
      id: "tc-soft-04",
      category: "software",
      question: "Can I install third-party software on my work laptop?",
      ground_truth:
        "Employees should install business software only from the company Software Portal. Requests for software not listed in the portal require manager approval and IT security review.",
      expected_source: "private_kb",
    },
    {
      id: "tc-wifi-05",
      category: "network",
      question: "How do I connect my mobile phone to NovaCorp-Secure Wi-Fi?",
      ground_truth:
        "Select NovaCorp-Secure, set EAP method to PEAP, Phase 2 authentication to MSCHAPv2, and log in with your company corporate credentials.",
      expected_source: "private_kb",
    },
  ];

  const [benchmarkCases, setBenchmarkCases] = useState<BenchmarkTestCase[]>([]);
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [historyRuns, setHistoryRuns] = useState<EvalHistoryItem[]>([]);
  const [selectedRun, setSelectedRun] = useState<EvalRunResponse | null>(null);
  const [experimentName, setExperimentName] = useState<string>("");

  const [loadingCases, setLoadingCases] = useState<boolean>(true);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);
  const [runningEval, setRunningEval] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [showCaseSelector, setShowCaseSelector] = useState<boolean>(false);
  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});

  // Initial Load: Fetch Benchmark Cases & History
  useEffect(() => {
    loadBenchmarkCases();
    loadHistory();
  }, []);

  const loadBenchmarkCases = async () => {
    try {
      setLoadingCases(true);
      setError(null);
      const cases = await fetchBenchmarkCases();
      if (cases && cases.length > 0) {
        setBenchmarkCases(cases);
        setSelectedCaseIds(cases.map((c) => c.id));
      } else {
        setBenchmarkCases(FALLBACK_BENCHMARK_CASES);
        setSelectedCaseIds(FALLBACK_BENCHMARK_CASES.map((c) => c.id));
      }
    } catch (err: unknown) {
      console.warn("Backend offline or unable to load benchmark cases, using local benchmark suite:", err);
      setBenchmarkCases(FALLBACK_BENCHMARK_CASES);
      setSelectedCaseIds(FALLBACK_BENCHMARK_CASES.map((c) => c.id));
      setError(
        "Notice: Backend API is currently offline. Loaded default benchmark test cases. Start FastAPI backend (uvicorn backend.main:app --port 8080) to run evaluations."
      );
    } finally {
      setLoadingCases(false);
    }
  };

  const loadHistory = async (autoSelectLatest = true) => {
    try {
      setLoadingHistory(true);
      const res = await fetchEvalHistory(25);
      setHistoryRuns(res.runs || []);

      if (autoSelectLatest && res.runs && res.runs.length > 0 && !selectedRun) {
        loadRunDetails(res.runs[0].id);
      }
    } catch {
      // History will be empty if not logged in or backend offline; don't overwrite benchmark status
      setHistoryRuns([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadRunDetails = async (runId: number) => {
    try {
      setLoadingDetails(true);
      const details = await fetchEvalRunDetails(runId);
      setSelectedRun(details);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to load details for run #${runId}`);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleToggleCase = (caseId: string) => {
    setSelectedCaseIds((prev) =>
      prev.includes(caseId) ? prev.filter((id) => id !== caseId) : [...prev, caseId]
    );
  };

  const handleSelectAllCases = () => {
    if (selectedCaseIds.length === benchmarkCases.length) {
      setSelectedCaseIds([]);
    } else {
      setSelectedCaseIds(benchmarkCases.map((c) => c.id));
    }
  };

  const handleRunEvaluation = async () => {
    if (selectedCaseIds.length === 0) {
      setError("Please select at least one benchmark test case to evaluate.");
      return;
    }

    try {
      setRunningEval(true);
      setError(null);
      setStatusMessage("Running Agentic RAG workflow and computing RAGAS metrics with LangSmith tracing...");

      const exp = experimentName.trim() || `ragas_benchmark_${Date.now().toString().slice(-6)}`;
      const result = await runEvaluation({
        test_case_ids: selectedCaseIds,
        experiment_name: exp,
      });

      setSelectedRun(result);
      setStatusMessage("Evaluation completed successfully! Scores and traces synced to LangSmith.");
      // Refresh history list and highlight the new run
      await loadHistory(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "RAGAS evaluation failed");
      setStatusMessage(null);
    } finally {
      setRunningEval(false);
    }
  };

  const toggleRow = (id: number) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getScoreBadge = (score: number) => {
    const pct = Math.round(score * 100);
    if (pct >= 85) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          {pct}%
        </span>
      );
    }
    if (pct >= 65) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          {pct}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
        {pct}%
      </span>
    );
  };

  const getSourceBadge = (source: string) => {
    switch (source) {
      case "private_kb":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>Private KB</span>
          </span>
        );
      case "web":
      case "web_search":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
            <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            <span>Web Search</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
            <span>Direct</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  RAGAS Pipeline Evaluation
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Continuous Automated Quality Assessment with LangSmith Tracing
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              RAGAS computes multi-dimensional quality metrics:{" "}
              <strong className="text-slate-800 dark:text-slate-200">Faithfulness</strong> (hallucination detection),{" "}
              <strong className="text-slate-800 dark:text-slate-200">Answer Relevancy</strong>,{" "}
              <strong className="text-slate-800 dark:text-slate-200">Context Precision</strong>, and{" "}
              <strong className="text-slate-800 dark:text-slate-200">Context Recall</strong>. Evaluator reasoning traces and scores stream directly into LangSmith.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://smith.langchain.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors shadow-sm"
            >
              <Activity className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Open LangSmith</span>
              <ExternalLink className="w-3 h-3 text-indigo-400" />
            </a>

            <button
              onClick={() => loadHistory(false)}
              disabled={loadingHistory || runningEval}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? "animate-spin" : ""}`} />
              <span>Refresh History</span>
            </button>
          </div>
        </div>

        {/* Status / Notifications */}
        {error && (
          <div className="mt-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => {
                loadBenchmarkCases();
                loadHistory();
              }}
              className="px-3 py-1 text-xs font-semibold rounded-xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-800/80 text-rose-800 dark:text-rose-200 transition-colors shrink-0"
            >
              Retry Connection
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="mt-4 p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-indigo-500 animate-pulse" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Benchmark Execution Trigger Card */}
      <div className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-indigo-500" />
              <span>Run Golden Benchmark Evaluation</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Execute test cases through the Agentic RAG workflow and score accuracy using RAGAS LLM evaluators.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCaseSelector(!showCaseSelector)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
            >
              <span>{selectedCaseIds.length} of {benchmarkCases.length} Cases Selected</span>
              {showCaseSelector ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={handleRunEvaluation}
              disabled={runningEval || selectedCaseIds.length === 0}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-md transition-all duration-200 ${
                runningEval || selectedCaseIds.length === 0
                  ? "bg-slate-400 cursor-not-allowed"
                  : "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:opacity-90 shadow-indigo-500/25 active:scale-95"
              }`}
            >
              {runningEval ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Evaluating ({selectedCaseIds.length} Cases)...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Start Benchmark Run</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Optional Custom Experiment Name */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400 shrink-0">
            Experiment Name:
          </label>
          <input
            type="text"
            value={experimentName}
            onChange={(e) => setExperimentName(e.target.value)}
            placeholder="e.g., prod_benchmark_v1 (leave empty for auto-generated)"
            className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Collapsible Test Case Selector */}
        {showCaseSelector && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Curated Enterprise IT Benchmark Cases
              </span>
              <button
                onClick={handleSelectAllCases}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {selectedCaseIds.length === benchmarkCases.length ? "Deselect All" : "Select All"}
              </button>
            </div>

            {loadingCases ? (
              <div className="text-xs text-slate-500 py-3 text-center">Loading test cases...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {benchmarkCases.map((tc) => {
                  const isChecked = selectedCaseIds.includes(tc.id);
                  return (
                    <div
                      key={tc.id}
                      onClick={() => handleToggleCase(tc.id)}
                      className={`cursor-pointer p-3 rounded-2xl border text-xs transition-all ${
                        isChecked
                          ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/30"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 opacity-75"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            isChecked
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                              {tc.id}
                            </span>
                            <span className="text-[10px] uppercase font-semibold text-slate-400">
                              {tc.category}
                            </span>
                          </div>
                          <p className="font-medium text-slate-900 dark:text-white leading-snug">
                            {tc.question}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            GT: {tc.ground_truth}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Run Overview & Score Gauges */}
      {selectedRun && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Active Run Results
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  Run #{selectedRun.eval_run_id}
                </span>
                <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                  {selectedRun.experiment_name}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Evaluated on {formatDate(selectedRun.created_at)} across {selectedRun.num_samples} test cases
              </p>
            </div>

            {/* Quick Run Switcher */}
            {historyRuns.length > 1 && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500 dark:text-slate-400">Switch Run:</label>
                <select
                  value={selectedRun.eval_run_id}
                  onChange={(e) => loadRunDetails(Number(e.target.value))}
                  className="px-2.5 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {historyRuns.map((h) => (
                    <option key={h.id} value={h.id}>
                      #{h.id} - {h.experiment_name} ({Math.round(h.overall_score * 100)}%)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Metric Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            {/* Overall Composite */}
            <div className="p-5 rounded-3xl border border-indigo-200/80 dark:border-indigo-800/80 bg-gradient-to-br from-indigo-50/70 via-purple-50/40 to-pink-50/30 dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-pink-950/20 backdrop-blur-md shadow-sm">
              <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Overall Score</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {Math.round(selectedRun.scores.overall_score * 100)}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Composite Quality Index
              </p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(selectedRun.scores.overall_score * 100))}%` }}
                />
              </div>
            </div>

            {/* Faithfulness */}
            <div className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Faithfulness</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {Math.round(selectedRun.scores.faithfulness * 100)}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Hallucination-free answer grounding
              </p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(selectedRun.scores.faithfulness * 100))}%` }}
                />
              </div>
            </div>

            {/* Answer Relevancy */}
            <div className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Answer Relevancy</span>
                <Target className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {Math.round(selectedRun.scores.answer_relevancy * 100)}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Direct question responsiveness
              </p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-purple-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(selectedRun.scores.answer_relevancy * 100))}%` }}
                />
              </div>
            </div>

            {/* Context Precision */}
            <div className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Context Precision</span>
                <BarChart3 className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {Math.round(selectedRun.scores.context_precision * 100)}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Signal-to-noise ranking accuracy
              </p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(selectedRun.scores.context_precision * 100))}%` }}
                />
              </div>
            </div>

            {/* Context Recall */}
            <div className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Context Recall</span>
                <FileCheck className="w-4 h-4 text-pink-500" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {Math.round(selectedRun.scores.context_recall * 100)}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Ground-truth context coverage
              </p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-pink-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(selectedRun.scores.context_recall * 100))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Sample Breakdown Table */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-md overflow-hidden">
            <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Evaluated Test Cases & LangSmith Traces ({selectedRun.results.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Individual query metrics, agent answer outputs, ground truths, and trace deep-links.
                </p>
              </div>
            </div>

            {loadingDetails ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-500" />
                <span>Loading run details...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">Question</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4 text-center">Faithfulness</th>
                      <th className="py-3 px-4 text-center">Relevancy</th>
                      <th className="py-3 px-4 text-center">Precision</th>
                      <th className="py-3 px-4 text-center">Recall</th>
                      <th className="py-3 px-4 text-right">LangSmith Trace</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {selectedRun.results.map((res) => {
                      const isExpanded = !!expandedRows[res.id];
                      return (
                        <tr key={res.id} className="group hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td colSpan={8} className="p-0">
                            <div>
                              <div
                                onClick={() => toggleRow(res.id)}
                                className="flex items-center justify-between py-3.5 px-4 cursor-pointer"
                              >
                                <div className="flex items-center gap-3 w-5/12 pr-4">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleRow(res.id);
                                    }}
                                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                  </button>
                                  <span className="font-mono text-[11px] font-bold text-slate-400">
                                    #{res.id}
                                  </span>
                                  <p className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                                    {res.question}
                                  </p>
                                </div>

                                <div className="w-2/12">
                                  {getSourceBadge(res.source_used)}
                                </div>

                                <div className="w-1/12 text-center">
                                  {getScoreBadge(res.faithfulness)}
                                </div>
                                <div className="w-1/12 text-center">
                                  {getScoreBadge(res.answer_relevancy)}
                                </div>
                                <div className="w-1/12 text-center">
                                  {getScoreBadge(res.context_precision)}
                                </div>
                                <div className="w-1/12 text-center">
                                  {getScoreBadge(res.context_recall)}
                                </div>

                                <div className="w-2/12 text-right">
                                  {res.trace_url ? (
                                    <a
                                      href={res.trace_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                                    >
                                      <Activity className="w-3 h-3" />
                                      <span>View Trace</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  ) : (
                                    <span className="text-[11px] text-slate-400 font-mono">
                                      {res.langsmith_run_id ? res.langsmith_run_id.slice(0, 8) : "—"}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Expandable Comparison Section */}
                              {isExpanded && (
                                <div className="px-6 pb-4 pt-1 bg-slate-50/70 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/60 space-y-3">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Expected Ground Truth
                                      </span>
                                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                        {res.ground_truth}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                                        Agent Generated Answer
                                      </span>
                                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                                        {res.answer}
                                      </p>
                                    </div>
                                  </div>

                                  {res.trace_url && (
                                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                                      <span>LangSmith Run ID: <code className="font-mono">{res.langsmith_run_id}</code></span>
                                      <a
                                        href={res.trace_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                                      >
                                        <span>Open Evaluator Trace in LangSmith</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Historical Benchmark Runs Table */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-md overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-500" />
              <span>Historical Evaluation Runs ({historyRuns.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit log of RAGAS quality benchmarks performed over time.
            </p>
          </div>
        </div>

        {historyRuns.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No evaluation runs recorded yet. Click &quot;Start Benchmark Run&quot; above to run your first evaluation!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Run #</th>
                  <th className="py-3 px-4">Experiment Name</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-center">Samples</th>
                  <th className="py-3 px-4 text-center">Overall</th>
                  <th className="py-3 px-4 text-center">Faithfulness</th>
                  <th className="py-3 px-4 text-center">Relevancy</th>
                  <th className="py-3 px-4 text-center">Precision</th>
                  <th className="py-3 px-4 text-center">Recall</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {historyRuns.map((run) => {
                  const isCurrent = selectedRun?.eval_run_id === run.id;
                  return (
                    <tr
                      key={run.id}
                      className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${
                        isCurrent ? "bg-indigo-50/30 dark:bg-indigo-950/20" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-600 dark:text-slate-300">
                        #{run.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {run.experiment_name}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(run.created_at)}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-700 dark:text-slate-300 font-semibold">
                        {run.num_samples}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-indigo-600 dark:text-indigo-400">
                        {Math.round(run.overall_score * 100)}%
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getScoreBadge(run.faithfulness)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getScoreBadge(run.answer_relevancy)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getScoreBadge(run.context_precision)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getScoreBadge(run.context_recall)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => loadRunDetails(run.id)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                            isCurrent
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                          }`}
                        >
                          {isCurrent ? "Selected" : "View Details"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
