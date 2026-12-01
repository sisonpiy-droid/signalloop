"use client";

import { useState } from "react";
import { KeyRound, ShieldCheck, X, Sparkles, Trash2 } from "lucide-react";

export interface ByokSettings {
  provider: "gemini" | "openai";
  apiKey: string;
  model: string;
}

interface ByokModalProps {
  open: boolean;
  onClose: () => void;
  settings: ByokSettings;
  onSave: (next: ByokSettings) => void;
}

export function ByokModal({ open, onClose, settings, onSave }: ByokModalProps) {
  const [provider, setProvider] = useState<"gemini" | "openai">(settings.provider);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model);

  if (!open) return null;

  const handleProviderSwitch = (nextProvider: "gemini" | "openai") => {
    setProvider(nextProvider);
    setModel(nextProvider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini"),
    });
    onClose();
  };

  const handleClear = () => {
    setApiKey("");
    onSave({
      provider,
      apiKey: "",
      model: provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini",
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Dual-Mode Engine & BYOK</h2>
              <p className="text-xs text-slate-400">
                Optional live LLM synthesis with automatic deterministic fallback
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              LLM Provider
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["gemini", "openai"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleProviderSwitch(p)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    provider === p
                      ? "border-cyan-500/70 bg-cyan-500/15 text-cyan-200"
                      : "border-slate-800 bg-[#070B14] text-slate-400 hover:border-slate-700"
                  }`}
                >
                  {p === "gemini" ? "Google Gemini" : "OpenAI Compatible"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              API Key (leave blank for Hybrid Deterministic Mode)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider === "gemini" ? "AIza..." : "sk-..."}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Model ID
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini"}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3 text-xs text-slate-400 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Keys remain in browser memory only and are forwarded directly per request to{" "}
              <code className="text-slate-200">/api/analyze</code>. If a provider returns 401/429 or
              times out, SignalLoop seamlessly falls back to the Hybrid Deterministic Engine.
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Use Deterministic
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Save Engine Config
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
