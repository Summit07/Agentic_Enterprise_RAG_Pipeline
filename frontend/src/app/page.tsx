"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { ChatSection } from "@/components/ChatSection";
import { IngestSection } from "@/components/IngestSection";
import { AuditSection } from "@/components/AuditSection";
import { EvalSection } from "@/components/EvalSection";
import {
  Compass,
  Database,
  CheckCircle,
  Globe,
  RefreshCw,
  FileCheck,
  ExternalLink,
} from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"chat" | "ingest" | "audit" | "eval">("chat");

  const workflowSteps = [
    { num: 1, title: "Router", desc: "KB vs Direct", icon: Compass, color: "text-indigo-500" },
    { num: 2, title: "Private KB", desc: "Pinecone Top-K", icon: Database, color: "text-purple-500" },
    { num: 3, title: "Evidence Grade", desc: "Self-Reflection", icon: CheckCircle, color: "text-emerald-500" },
    { num: 4, title: "Web Fallback", desc: "Tavily Search", icon: Globe, color: "text-amber-500" },
    { num: 5, title: "Adaptive Rewrite", desc: "Keyword Boost", icon: RefreshCw, color: "text-blue-500" },
    { num: 6, title: "Answer & Citations", desc: "Grounded Response", icon: FileCheck, color: "text-pink-500" },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Agentic Workflow Pipeline Banner */}
        <div className="hidden lg:block p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/40 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              Agentic RAG Pipeline:
            </span>
            <div className="flex items-center justify-between flex-1 gap-2">
              {workflowSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div key={step.num} className="flex items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
                      <span className="text-[10px] font-bold font-mono w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
                        {step.num}
                      </span>
                      <Icon className={`w-3.5 h-3.5 ${step.color}`} />
                      <div className="text-left">
                        <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-none">
                          {step.title}
                        </p>
                        <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-none mt-0.5">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                    {idx < workflowSteps.length - 1 && (
                      <span className="text-slate-300 dark:text-slate-700 text-xs font-bold">→</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tab Content Panels */}
        {activeTab === "chat" && <ChatSection />}
        {activeTab === "ingest" && (
          <IngestSection onGoToChat={() => setActiveTab("chat")} />
        )}
        {activeTab === "audit" && <AuditSection />}
        {activeTab === "eval" && <EvalSection />}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800/80 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md py-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Enterprise IT Support Copilot
            </span>
            <span>•</span>
            <span>Next.js 16 + FastAPI + LangGraph + Pinecone + OpenAI</span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="http://127.0.0.1:8080/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors"
            >
              <span>Swagger UI</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="http://127.0.0.1:8080/redoc"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors"
            >
              <span>ReDoc</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span>v1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

