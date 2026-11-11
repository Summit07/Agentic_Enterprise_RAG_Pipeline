"use client";

import { ThemeToggle } from "./ThemeToggle";
import { HealthBadge } from "./HealthBadge";
import { User } from "@/types";
import {
  Bot,
  MessageSquare,
  FileUp,
  ShieldCheck,
  ExternalLink,
  Sparkles,
  Activity,
  Award,
  Lock,
  User as UserIcon,
  Shield,
  ShieldAlert,
  LogIn,
  LogOut,
  Code2,
} from "lucide-react";

interface NavbarProps {
  activeTab: "chat" | "ingest" | "audit" | "eval";
  setActiveTab: (tab: "chat" | "ingest" | "audit" | "eval") => void;
  currentUser: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({
  activeTab,
  setActiveTab,
  currentUser,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const swaggerUrl =
    (process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080") + "/docs";

  const isUserOnly = currentUser?.role === "user";

  const navItems = [
    {
      id: "chat" as const,
      label: "Copilot Chat",
      icon: MessageSquare,
      restricted: false,
    },
    {
      id: "ingest" as const,
      label: "Knowledge Ingestion",
      icon: FileUp,
      restricted: true,
    },
    {
      id: "audit" as const,
      label: "Audit Logs",
      icon: ShieldCheck,
      restricted: true,
    },
    {
      id: "eval" as const,
      label: "RAGAS Eval",
      icon: Award,
      restricted: true,
    },
  ];

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "superadmin":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80">
            <ShieldAlert className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            <span>Superadmin</span>
          </span>
        );
      case "admin":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80">
            <Shield className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
            <span>Admin</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
            <UserIcon className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>User</span>
          </span>
        );
    }
  };

  const getUserInitial = (email: string) => {
    return (email.charAt(0) || "U").toUpperCase();
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/80 dark:border-slate-800/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] transition-colors duration-200">
      <div className="max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[4.25rem] gap-4">
          
          {/* Left: Brand Logo & Title */}
          <div className="flex items-center gap-3.5 flex-shrink-0">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/30 dark:ring-slate-800/50 transition-transform duration-200 hover:scale-105">
              <Bot className="w-5 h-5 drop-shadow-sm" />
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-950 ring-1 ring-emerald-500/20" />
            </div>

            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-300 dark:to-pink-400 bg-clip-text text-transparent">
                  Enterprise IT Copilot
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold tracking-wide uppercase px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="w-2.5 h-2.5 text-indigo-500" />
                  Agentic RAG
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 hidden xl:block">
                Autonomous Self-Reflective Knowledge & Verification Pipeline
              </p>
            </div>
          </div>

          {/* Center: Floating Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70 shadow-inner backdrop-blur-md">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isLocked = isUserOnly && item.restricted;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`group relative flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all duration-200 select-none ${
                    isActive
                      ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-sm ring-1 ring-slate-900/5 dark:ring-white/10"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                    }`}
                  />
                  <span>{item.label}</span>
                  {isLocked && (
                    <span
                      title="Restricted to Admin / Superadmin roles"
                      className="ml-0.5 text-slate-400 dark:text-slate-500"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Actions, Observability, System Status & User Identity */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            {/* Developer Links Cluster */}
            <div className="hidden lg:flex items-center gap-2">
              <a
                href="https://smith.langchain.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden xl:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 transition-all shadow-xs hover:shadow-sm"
                title="Open LangSmith Observability Tracing & Telemetry Dashboard"
              >
                <Activity className="w-3.5 h-3.5 text-indigo-500" />
                <span>LangSmith</span>
                <ExternalLink className="w-3 h-3 text-indigo-400 ml-0.5 opacity-70" />
              </a>

              <a
                href={swaggerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all shadow-xs hover:shadow-sm"
                title="Open FastAPI Swagger Interactive API Documentation"
              >
                <Code2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Swagger API</span>
                <ExternalLink className="w-3 h-3 text-slate-400 ml-0.5 opacity-70" />
              </a>
            </div>

            {/* Separator between Dev Tools and System Status */}
            <div className="hidden lg:block h-5 w-px bg-slate-200/80 dark:bg-slate-800" />

            {/* System Status Cluster */}
            <div className="flex items-center gap-2">
              <HealthBadge />
              <ThemeToggle />
            </div>

            {/* Separator between System Status and User Identity */}
            <div className="h-5 w-px bg-slate-200/80 dark:bg-slate-800" />

            {/* User Profile / Auth Cluster */}
            {currentUser ? (
              <div className="flex items-center gap-2 p-1 pl-2.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 shadow-xs">
                {/* User Avatar Circle */}
                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center text-[11px] font-bold shadow-xs">
                  {getUserInitial(currentUser.email)}
                </div>

                {/* User email prefix */}
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 hidden sm:inline max-w-[120px] truncate">
                  {currentUser.email.split("@")[0]}
                </span>

                {/* Role Badge */}
                {getRoleBadge(currentUser.role)}

                {/* Logout Button */}
                <button
                  onClick={onLogout}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors ml-0.5"
                  title="Sign out of enterprise session"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-md shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / RBAC</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Dock */}
        <div className="flex md:hidden items-center justify-around py-2.5 px-1 border-t border-slate-200/70 dark:border-slate-800/70 bg-slate-50/50 dark:bg-slate-900/50 -mx-4 sm:-mx-6 rounded-b-2xl">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const isLocked = isUserOnly && item.restricted;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all duration-150 ${
                  isActive
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.id === "chat" ? "Chat" : item.id === "ingest" ? "Ingest" : item.id === "audit" ? "Audit" : "Eval"}</span>
                {isLocked && <Lock className="w-2.5 h-2.5 text-slate-400" />}
              </button>
            );
          })}

          <button
            onClick={currentUser ? onLogout : onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          >
            {currentUser ? (
              <>
                <LogOut className="w-3.5 h-3.5 text-rose-500" />
                <span>Exit</span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-indigo-500" />
                <span>Login</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
