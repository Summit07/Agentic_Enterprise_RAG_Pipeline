"use client";

import { ThemeToggle } from "./ThemeToggle";
import { HealthBadge } from "./HealthBadge";
import { Bot, MessageSquare, FileUp, ShieldCheck, ExternalLink, Sparkles, Activity, Award } from "lucide-react";

interface NavbarProps {
  activeTab: "chat" | "ingest" | "audit" | "eval";
  setActiveTab: (tab: "chat" | "ingest" | "audit" | "eval") => void;
}

export function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const swaggerUrl =
    (process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8080") + "/docs";

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/75 dark:bg-slate-950/75 border-b border-slate-200/80 dark:border-slate-800/80 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/20">
              <Bot className="w-5 h-5" />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-300 dark:to-pink-400 bg-clip-text text-transparent">
                  Enterprise IT Copilot
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="w-3 h-3" />
                  Agentic RAG
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                Autonomous IT Support with Self-Reflective Knowledge & Web Search
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
            <button
              onClick={() => setActiveTab("chat")}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === "chat"
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-slate-800/40"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Copilot Chat</span>
            </button>

            <button
              onClick={() => setActiveTab("ingest")}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === "ingest"
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-slate-800/40"
              }`}
            >
              <FileUp className="w-4 h-4" />
              <span>Knowledge Ingestion</span>
            </button>

            <button
              onClick={() => setActiveTab("audit")}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === "audit"
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-slate-800/40"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Audit Logs</span>
            </button>

            <button
              onClick={() => setActiveTab("eval")}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === "eval"
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-slate-800/40"
              }`}
            >
              <Award className="w-4 h-4" />
              <span>RAGAS Eval</span>
            </button>
          </nav>

          {/* Right actions: Swagger Link, Health, ThemeToggle */}
          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="https://smith.langchain.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 transition-colors shadow-sm"
              title="Open LangSmith Observability Dashboard"
            >
              <Activity className="w-3.5 h-3.5 text-indigo-500" />
              <span>LangSmith</span>
              <ExternalLink className="w-3 h-3 text-indigo-400" />
            </a>

            <a
              href={swaggerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-sm"
              title="Open FastAPI Swagger Interactive Documentation"
            >
              <span>Swagger API</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>

            <HealthBadge />
            <ThemeToggle />
          </div>
        </div>

        {/* Mobile Navigation Bar */}
        <div className="flex md:hidden items-center justify-around py-2 border-t border-slate-200/60 dark:border-slate-800/60">
          <button
            onClick={() => setActiveTab("chat")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ${
              activeTab === "chat"
                ? "bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Chat</span>
          </button>
          <button
            onClick={() => setActiveTab("ingest")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ${
              activeTab === "ingest"
                ? "bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <FileUp className="w-4 h-4" />
            <span>Ingest</span>
          </button>
          <button
            onClick={() => setActiveTab("audit")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ${
              activeTab === "audit"
                ? "bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Audit</span>
          </button>
          <button
            onClick={() => setActiveTab("eval")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ${
              activeTab === "eval"
                ? "bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Eval</span>
          </button>
          <a
            href={swaggerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            <span>Docs</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </header>
  );
}

