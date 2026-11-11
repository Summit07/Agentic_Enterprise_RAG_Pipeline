"use client";

import { useState, useEffect, useRef } from "react";
import { uploadDocument, fetchSupportedFormats } from "@/lib/api";
import { IngestResponse } from "@/types";
import {
  FileUp,
  Key,
  Eye,
  EyeOff,
  CheckCircle,
  AlertTriangle,
  File,
  Layers,
  Database,
  ArrowRight,
  Sparkles,
} from "lucide-react";

interface IngestSectionProps {
  onGoToChat: () => void;
}

export function IngestSection({ onGoToChat }: IngestSectionProps) {
  const [file, setFile] = useState<File | null>(null);
  const [adminKey, setAdminKey] = useState("change-me");
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IngestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supportedFormats, setSupportedFormats] = useState<string[]>([
    ".pdf",
    ".txt",
    ".md",
    ".docx",
  ]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchSupportedFormats()
      .then((data) => {
        if (data?.supported_formats) {
          setSupportedFormats(data.supported_formats);
        }
      })
      .catch(() => {});
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setResult(null);
      setError(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
      setError(null);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }
    if (!adminKey.trim()) {
      setError("Admin API Key is required for indexing documents.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await uploadDocument(file, adminKey);
      setResult(res);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload document";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-gradient-to-br from-indigo-50/50 via-purple-50/30 to-pink-50/20 dark:from-indigo-950/20 dark:via-purple-950/10 dark:to-slate-900/40 backdrop-blur-xl shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-950/80 border border-indigo-200/80 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 mb-3">
              <Database className="w-3.5 h-3.5" />
              <span>ChromaDB Vector Store Pipeline</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Knowledge Base Ingestion
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Upload enterprise IT policies, runbooks, and guides to be vectorized into ChromaDB for autonomous Copilot retrieval.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 sm:max-w-[240px]">
            {supportedFormats.map((ext) => (
              <span
                key={ext}
                className="px-2.5 py-1 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 shadow-sm"
              >
                {ext}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Upload Form Card */}
      <form
        onSubmit={handleUpload}
        className="p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-xl space-y-6"
      >
        {/* Admin Key Input */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
            Admin API Key (X-Admin-Key)
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Key className="w-4 h-4" />
            </div>
            <input
              type={showKey ? "text" : "password"}
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter admin API key..."
              className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Default configured key in development: <code className="font-mono text-indigo-500">change-me</code>
          </p>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 scale-[1.01]"
              : file
              ? "border-emerald-400 dark:border-emerald-600 bg-emerald-50/30 dark:bg-emerald-950/20"
              : "border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/30"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            accept={supportedFormats.join(",")}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${
                file
                  ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20"
                  : "bg-gradient-to-tr from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20"
              }`}
            >
              {file ? <File className="w-7 h-7" /> : <FileUp className="w-7 h-7" />}
            </div>

            {file ? (
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {(file.size / 1024).toFixed(1)} KB • Ready for indexing
                </p>
                <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium mt-1">
                  Click or drag another file to replace
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Drag and drop your document here, or <span className="text-indigo-600 dark:text-indigo-400 underline">browse</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Supported extensions: {supportedFormats.join(", ")} (max 10MB)
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <p className="font-semibold">Ingestion Failed</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Success Alert */}
        {result && (
          <div className="p-5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span className="font-bold text-sm">{result.message}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-emerald-100 dark:border-emerald-900/40">
                <span className="text-[11px] text-slate-500 uppercase tracking-wider block">File</span>
                <span className="text-sm font-semibold truncate block text-slate-800 dark:text-slate-200">{result.file}</span>
              </div>
              <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-emerald-100 dark:border-emerald-900/40">
                <span className="text-[11px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Layers className="w-3 h-3 text-indigo-500" /> Chunks
                </span>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{result.chunks} text chunks</span>
              </div>
              <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-emerald-100 dark:border-emerald-900/40">
                <span className="text-[11px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Database className="w-3 h-3 text-purple-500" /> ChromaDB Vectors
                </span>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{result.ids_created} vector IDs</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onGoToChat}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
              >
                <span>Ask Copilot about this document</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={!file || loading}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 text-white font-semibold text-sm shadow-md shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Chunking & Indexing into ChromaDB...</span>
              </>
            ) : (
              <>
                <FileUp className="w-4 h-4" />
                <span>Index Document</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

