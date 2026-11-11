"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { ChatSection } from "@/components/ChatSection";
import { IngestSection } from "@/components/IngestSection";
import { AuditSection } from "@/components/AuditSection";
import { EvalSection } from "@/components/EvalSection";
import { AuthModal } from "@/components/AuthModal";
import { fetchCurrentUser, removeStoredToken, getStoredToken } from "@/lib/api";
import { User } from "@/types";
import {
  Compass,
  Database,
  CheckCircle,
  Globe,
  RefreshCw,
  FileCheck,
  ExternalLink,
  Lock,
  ShieldAlert,
  ArrowRight,
  LogIn,
} from "lucide-react";

export default function Home() {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";
  const [activeTab, setActiveTab] = useState<"chat" | "ingest" | "audit" | "eval">("chat");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      fetchCurrentUser()
        .then((user) => setCurrentUser(user))
        .catch(() => {
          removeStoredToken();
          setCurrentUser(null);
        });
    }
  }, []);

  const handleLogout = () => {
    removeStoredToken();
    setCurrentUser(null);
  };

  const isRestrictedForUser =
    currentUser?.role === "user" &&
    (activeTab === "ingest" || activeTab === "audit" || activeTab === "eval");

  const workflowSteps = [
    { num: 1, title: "Router", desc: "KB vs Direct", icon: Compass, color: "text-indigo-500" },
    { num: 2, title: "Private KB", desc: "ChromaDB Top-K", icon: Database, color: "text-purple-500" },
    { num: 3, title: "Evidence Grade", desc: "Self-Reflection", icon: CheckCircle, color: "text-emerald-500" },
    { num: 4, title: "Web Fallback", desc: "Tavily Search", icon: Globe, color: "text-amber-500" },
    { num: 5, title: "Adaptive Rewrite", desc: "Keyword Boost", icon: RefreshCw, color: "text-blue-500" },
    { num: 6, title: "Answer & Citations", desc: "Grounded Response", icon: FileCheck, color: "text-pink-500" },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={(user) => setCurrentUser(user)}
      />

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

        {/* RBAC Protected Banner if standard User clicks Admin/Superadmin Tabs */}
        {isRestrictedForUser ? (
          <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/40 backdrop-blur-xl shadow-xl text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Role-Based Access Control (RBAC)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto mt-1">
                The <strong className="capitalize">{activeTab}</strong> dashboard requires{" "}
                <strong className="text-amber-700 dark:text-amber-300">Admin</strong> or{" "}
                <strong className="text-purple-700 dark:text-purple-300">Superadmin</strong> clearance.
                Your current account role is <span className="font-semibold text-emerald-600 font-mono">user</span>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-amber-600 to-indigo-600 hover:opacity-95 shadow-md shadow-amber-500/20 transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Switch to Admin / Superadmin</span>
              </button>
              <button
                onClick={() => setActiveTab("chat")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-all"
              >
                <span>Return to Copilot Chat</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tab Content Panels */}
            {activeTab === "chat" && <ChatSection />}
            {activeTab === "ingest" && (
              <IngestSection onGoToChat={() => setActiveTab("chat")} />
            )}
            {activeTab === "audit" && <AuditSection />}
            {activeTab === "eval" && <EvalSection />}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800/80 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md py-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Enterprise IT Support Copilot
            </span>
            <span>•</span>
            <span>Next.js 16 + FastAPI + LangGraph + ChromaDB + Redis + JWT RBAC</span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href={`${apiBase}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors"
            >
              <span>Swagger UI</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`${apiBase}/redoc`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors"
            >
              <span>ReDoc</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
