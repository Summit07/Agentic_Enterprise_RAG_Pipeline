"use client";

import { useState, useRef, useEffect } from "react";
import { sendChat, sendFeedback } from "@/lib/api";
import { ChatMessage, CitationItem } from "@/types";
import {
  Send,
  Bot,
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Trash2,
  CornerDownLeft,
  Workflow,
  Search,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
  Activity,
} from "lucide-react";

const SUGGESTIONS = [
  "How do I configure the corporate VPN on macOS?",
  "How do I reset my company laptop password?",
  "What are the steps to enroll in Okta MFA?",
  "My office WiFi keeps disconnecting, how to fix?",
];

export function ChatSection() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      role: "assistant",
      content:
        "Hello! I am your Enterprise IT Support Copilot powered by Agentic RAG. I can answer questions using our private knowledge base, verify evidence, search technical vendor docs if needed, and assist with IT policy and troubleshooting. How can I help you today?",
      timestamp: new Date().toISOString(),
      source_used: "direct",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const toggleTrace = (id: string) => {
    setExpandedTraces((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleFeedback = async (msgId: string, runId: string, isHelpful: boolean) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, userFeedback: isHelpful ? "helpful" : "unhelpful" } : m
      )
    );
    try {
      await sendFeedback({
        run_id: runId,
        score: isHelpful ? 1.0 : 0.0,
        key: "user_rating",
      });
    } catch (err) {
      console.error("Failed to record feedback in LangSmith", err);
    }
  };

  const handleSubmit = async (e?: React.FormEvent, customQuestion?: string) => {
    if (e) e.preventDefault();
    const query = (customQuestion || input).trim();
    if (!query || loading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: query,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await sendChat(query);
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: response.answer,
        timestamp: new Date().toISOString(),
        source_used: response.source_used,
        citations: response.citations,
        trace: response.trace,
        rewritten_query: response.rewritten_query,
        run_id: response.run_id,
        trace_url: response.trace_url,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      // Default to opening trace for new response if trace exists
      if (response.trace && response.trace.length > 0) {
        setExpandedTraces((prev) => ({ ...prev, [assistantMessage.id]: true }));
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred";
      const errorResponse: ChatMessage = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `Sorry, an error occurred while processing your query: ${errorMessage}`,
        timestamp: new Date().toISOString(),
        isError: true,
        source_used: "error",
      };
      setMessages((prev) => [...prev, errorResponse]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: "welcome-reset",
        role: "assistant",
        content: "Chat history cleared. What IT inquiry can I assist you with?",
        timestamp: new Date().toISOString(),
        source_used: "direct",
      },
    ]);
  };

  const getSourceBadge = (source?: string) => {
    switch (source) {
      case "private_kb":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Private Company KB</span>
          </span>
        );
      case "web_search":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/20">
            <Globe className="w-3.5 h-3.5" />
            <span>Web Search Fallback</span>
          </span>
        );
      case "direct":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/20">
            <Bot className="w-3.5 h-3.5" />
            <span>Direct Response</span>
          </span>
        );
      case "insufficient_evidence":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm shadow-rose-500/20">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Insufficient Evidence</span>
          </span>
        );
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-600 text-white">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Error</span>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-12rem)] max-w-5xl mx-auto rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-xl overflow-hidden transition-colors">
      {/* Chat Header Toolbar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Agentic LangGraph Session
          </span>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Self-Reflective RAG + Web Search
          </span>
        </div>
        <button
          onClick={clearChat}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors px-2.5 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
          title="Clear chat history"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 sm:gap-4 ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "assistant" && (
              <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/20">
                <Bot className="w-5 h-5" />
              </div>
            )}

            <div
              className={`flex flex-col max-w-[85%] sm:max-w-[75%] space-y-2 ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              {/* Message Bubble */}
              <div
                className={`p-4 rounded-2xl text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20 rounded-tr-none"
                    : msg.isError
                    ? "bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 rounded-tl-none"
                    : "bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/60 text-slate-800 dark:text-slate-100 shadow-sm rounded-tl-none"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>

              {/* Source Badge & Citations & Trace (Assistant Only) */}
              {msg.role === "assistant" && !msg.isError && (
                <div className="w-full space-y-2 mt-1">
                  {/* Badge & Rewritten Query note */}
                  <div className="flex flex-wrap items-center gap-2">
                    {getSourceBadge(msg.source_used)}

                    {msg.rewritten_query && msg.rewritten_query !== messages.find((m) => m.role === "user")?.content && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                        Query optimized for search
                      </span>
                    )}
                  </div>

                  {/* Citations List */}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5">
                      <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Referenced Sources ({msg.citations.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.citations.map((c: CitationItem, idx: number) => (
                          c.url ? (
                            <a
                              key={idx}
                              href={c.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <Globe className="w-3 h-3" />
                              <span className="truncate max-w-[200px]">{c.title}</span>
                            </a>
                          ) : (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                            >
                              <FileText className="w-3 h-3 text-slate-400" />
                              <span className="truncate max-w-[200px]">{c.title}</span>
                            </span>
                          )
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Collapsible Execution Trace */}
                  {msg.trace && msg.trace.length > 0 && (
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-900/40">
                      <button
                        onClick={() => toggleTrace(msg.id)}
                        className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Workflow className="w-3.5 h-3.5 text-purple-500" />
                          <span>LangGraph Reasoning Trace ({msg.trace.length} steps)</span>
                        </span>
                        {expandedTraces[msg.id] ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>

                      {expandedTraces[msg.id] && (
                        <div className="px-3.5 pb-3 pt-1 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1.5 font-mono text-[11px]">
                          {msg.trace.map((step, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 text-slate-600 dark:text-slate-300"
                            >
                              <span className="text-indigo-500 font-bold">›</span>
                              <span>{step}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Observability & LangSmith Footer */}
                  {(msg.run_id || msg.trace_url) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs">
                      {/* User Feedback Controls */}
                      {msg.run_id && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">Helpful?</span>
                          <button
                            onClick={() => handleFeedback(msg.id, msg.run_id!, true)}
                            disabled={!!msg.userFeedback}
                            className={`p-1.5 rounded-lg border transition-all ${
                              msg.userFeedback === "helpful"
                                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                                : "hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            }`}
                            title="Mark as helpful"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.id, msg.run_id!, false)}
                            disabled={!!msg.userFeedback}
                            className={`p-1.5 rounded-lg border transition-all ${
                              msg.userFeedback === "unhelpful"
                                ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-400 shadow-sm"
                                : "hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            }`}
                            title="Mark as unhelpful"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                          {msg.userFeedback && (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium ml-1">
                              Recorded!
                            </span>
                          )}
                        </div>
                      )}

                      {/* LangSmith Trace Link */}
                      {msg.trace_url ? (
                        <a
                          href={msg.trace_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/60 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-medium text-[11px] transition-colors shadow-sm"
                          title="Open live execution trace in LangSmith"
                        >
                          <Activity className="w-3 h-3 text-indigo-500" />
                          <span>LangSmith Trace</span>
                          <ExternalLink className="w-3 h-3 ml-0.5 opacity-70" />
                        </a>
                      ) : (
                        msg.run_id && (
                          <span
                            className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/60 dark:border-slate-700/60"
                            title={`LangSmith Run ID: ${msg.run_id}`}
                          >
                            Run: {msg.run_id.slice(0, 8)}...
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {msg.role === "user" && (
              <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm">
                <User className="w-5 h-5" />
              </div>
            )}
          </div>
        ))}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex gap-3 sm:gap-4 items-start">
            <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/20 animate-pulse">
              <Bot className="w-5 h-5" />
            </div>
            <div className="p-4 rounded-2xl rounded-tl-none bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 rounded-full bg-purple-500 animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Executing Agentic Workflow (Routing → Retrieving → Grading)...
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Bar */}
      <div className="px-4 py-2 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-500" />
            Suggestions:
          </span>
          {SUGGESTIONS.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => handleSubmit(undefined, suggestion)}
              disabled={loading}
              className="shrink-0 text-xs px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-300 hover:shadow-sm transition-all"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Input Box Form */}
      <form
        onSubmit={(e) => handleSubmit(e)}
        className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2"
      >
        <div className="relative flex-1">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about enterprise IT, VPN, password reset, security policies..."
            disabled={loading}
            className="w-full px-4 py-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 text-white font-medium text-sm shadow-md shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0"
        >
          <span>Send</span>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

