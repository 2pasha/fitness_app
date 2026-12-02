"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Copy,
  Folder,
  RefreshCw,
  Trash2,
  Webhook,
} from "lucide-react";
import { formatTimeAgoLocalized, useI18n } from "@/lib/i18n";

export interface ExpandedAccountSettingsProps {
  onSyncComplete: () => Promise<void> | void;
  onBack: () => void;
}

interface WebhookState {
  subscription: { url: string; authHeader?: string | null } | null;
  subscriptionError?: string | null;
  suggestedWebhookUrl: string;
  hasWebhookSecret: boolean;
  hasHevyApiKey: boolean;
  lastSyncAt: string | null;
  lastWebhookAt: string | null;
  lastWebhookWorkoutId: string | null;
  folderName: string;
}

export function ExpandedAccountSettings({
  onSyncComplete,
  onBack,
}: ExpandedAccountSettingsProps) {
  const { locale, t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<WebhookState | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [authInput, setAuthInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fullSyncing, setFullSyncing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/hevy/webhook-subscription");
      const data = await res.json();
      if (res.ok) {
        setState(data);
        setUrlInput(
          data.subscription?.url || data.suggestedWebhookUrl || ""
        );
        setAuthInput(data.subscription?.authHeader || "");
      }
    } catch (err) {
      console.error("Failed to load Hevy webhook settings:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const isLocalUrl =
    urlInput.includes("localhost") || urlInput.includes("127.0.0.1");

  const handleCopy = async () => {
    if (!urlInput) return;
    try {
      await navigator.clipboard.writeText(urlInput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFeedback(null);
      const res = await fetch("/api/hevy/webhook-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: urlInput.trim(),
          authHeader: authInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register webhook");
      }
      setFeedback({
        type: "success",
        message: `${t.webhookConnected}: ${data.subscription?.url || urlInput}`,
      });
      await loadSettings();
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to register webhook",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setDeleting(true);
      setFeedback(null);
      const res = await fetch("/api/hevy/webhook-subscription", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to disconnect webhook");
      }
      setFeedback({
        type: "success",
        message: t.webhookNotConnected,
      });
      await loadSettings();
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to disconnect webhook",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleFullSync = async () => {
    try {
      setFullSyncing(true);
      setFeedback(null);
      const res = await fetch("/api/hevy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceFull: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sync with Hevy");
      }
      await onSyncComplete();
      await loadSettings();
      setFeedback({
        type: "success",
        message: `${t.syncedWithHevy} (${data.result?.workoutsSynced ?? 0})`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Sync failed",
      });
    } finally {
      setFullSyncing(false);
    }
  };

  const isConnected = Boolean(state?.subscription?.url);

  return (
    <div className="flex min-h-full flex-col bg-[#ECEEF3]">
      <div className="flex flex-col gap-[12px] px-[16px] pb-[28px] pt-[16px] lg:pt-5">
        {/* Nav Bar */}
        <div className="flex items-center justify-between pb-[6px]">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backBtn}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[#0B0D17] shadow-xs transition hover:bg-white/80"
          >
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
          <span className="text-[17px] font-semibold text-[#0B0D17]">
            {t.accountTitle}
          </span>
          <div className="h-[44px] w-[44px]" />
        </div>

        {/* Hero Status Card */}
        <div className="flex flex-col gap-[14px] rounded-[24px] bg-[#0B0D17] p-[20px] text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-[8px]">
              <Webhook className="h-[18px] w-[18px] text-[#B9F2D2]" />
              <span className="text-[15px] font-semibold">
                {t.hevyIntegration}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-[6px] rounded-full px-[10px] py-[4px] text-[11px] font-bold ${
                isConnected
                  ? "bg-[#B9F2D2] text-[#0E6A37]"
                  : "bg-white/15 text-[#A9ADC2]"
              }`}
            >
              <span
                className={`h-[6px] w-[6px] rounded-full ${
                  isConnected ? "bg-[#0E6A37]" : "bg-[#A9ADC2]"
                }`}
              />
              {loading
                ? "..."
                : isConnected
                ? t.webhookConnected
                : t.webhookNotConnected}
            </span>
          </div>

          <p className="text-[13px] leading-relaxed text-[#A9ADC2]">
            {t.webhookDescription}
          </p>

          <div className="grid grid-cols-2 gap-[10px] border-t border-white/10 pt-[12px]">
            <div className="flex flex-col gap-[2px]">
              <span className="text-[11px] text-[#A9ADC2]">
                {t.targetFolderLabel}
              </span>
              <span className="inline-flex items-center gap-[5px] text-[13px] font-semibold text-white">
                <Folder className="h-[13px] w-[13px] text-[#B9F2D2]" />
                {state?.folderName || "Spotter AI"}
              </span>
            </div>
            <div className="flex flex-col gap-[2px]">
              <span className="text-[11px] text-[#A9ADC2]">
                {t.lastWebhookEvent}
              </span>
              <span className="text-[13px] font-semibold text-white">
                {state?.lastWebhookAt
                  ? formatTimeAgoLocalized(state.lastWebhookAt, locale)
                  : t.neverLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Webhook Form Card */}
        <form
          onSubmit={handleConnect}
          className="flex flex-col gap-[12px] rounded-[24px] bg-white p-[18px]"
        >
          <div className="flex flex-col gap-[6px]">
            <div className="flex items-center justify-between">
              <label
                htmlFor="hevy-webhook-url"
                className="text-[12px] font-semibold text-[#5E6275]"
              >
                {t.webhookUrlLabel}
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E3BFF] hover:opacity-80"
              >
                {copied ? (
                  <>
                    <Check className="h-[12px] w-[12px]" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-[12px] w-[12px]" />
                    <span>{t.copyUrl}</span>
                  </>
                )}
              </button>
            </div>
            <input
              id="hevy-webhook-url"
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://your-app.vercel.app/api/hevy/webhook"
              className="h-[42px] w-full rounded-[12px] bg-[#ECEEF3] px-3 text-[13px] font-medium text-[#0B0D17] focus:outline-none focus:ring-2 focus:ring-[#2E3BFF]"
            />
          </div>

          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="hevy-webhook-auth"
              className="text-[12px] font-semibold text-[#5E6275]"
            >
              {t.webhookAuthLabel}
            </label>
            <input
              id="hevy-webhook-auth"
              type="text"
              value={authInput}
              onChange={(e) => setAuthInput(e.target.value)}
              placeholder="Bearer ..."
              className="h-[42px] w-full rounded-[12px] bg-[#ECEEF3] px-3 text-[13px] font-medium text-[#0B0D17] focus:outline-none focus:ring-2 focus:ring-[#2E3BFF]"
            />
            {state?.hasWebhookSecret && (
              <p className="text-[11px] leading-snug text-[#5E6275]">
                {t.webhookSecretActiveHint}
              </p>
            )}
          </div>

          {isLocalUrl && (
            <div className="flex items-start gap-[8px] rounded-[14px] bg-[#FFE3D2] px-3 py-2.5 text-[12px] leading-snug text-[#B2430A]">
              <AlertTriangle className="mt-0.5 h-[15px] w-[15px] shrink-0" />
              <span>{t.webhookLocalhostWarning}</span>
            </div>
          )}

          {state?.subscriptionError && (
            <div className="rounded-[14px] bg-[#FFE3D2] px-3 py-2.5 text-[12px] text-[#B2430A]">
              {state.subscriptionError}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-[14px] px-3 py-2.5 text-[12px] font-medium ${
                feedback.type === "success"
                  ? "bg-[#B9F2D2] text-[#0E6A37]"
                  : "bg-[#FFE3D2] text-[#B2430A]"
              }`}
            >
              {feedback.message}
            </div>
          )}

          <div className="flex items-center gap-[8px] pt-[2px]">
            <button
              type="submit"
              disabled={saving || !urlInput.trim()}
              className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-[23px] bg-[#2E3BFF] px-4 text-[14px] font-bold text-white transition hover:bg-[#2530d9] disabled:opacity-50"
            >
              <span>
                {isConnected ? t.updateWebhook : t.connectWebhook}
              </span>
            </button>

            {isConnected && (
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={deleting}
                aria-label={t.disconnectWebhook}
                className="flex h-[46px] items-center justify-center gap-1.5 rounded-[23px] bg-[#ECEEF3] px-4 text-[13px] font-semibold text-[#B2430A] transition hover:bg-[#FFE3D2] disabled:opacity-50"
              >
                <Trash2 className="h-[15px] w-[15px]" />
                <span>{t.disconnectWebhook}</span>
              </button>
            )}
          </div>
        </form>

        {/* Sync Tools Card */}
        <div className="flex flex-col gap-[10px] rounded-[24px] bg-white p-[18px]">
          <button
            type="button"
            onClick={handleFullSync}
            disabled={fullSyncing}
            className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[23px] border border-[#B9BDCB] text-[14px] font-semibold text-[#0B0D17] transition hover:bg-[#ECEEF3] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-[16px] w-[16px] ${
                fullSyncing ? "animate-spin" : ""
              }`}
            />
            <span>{fullSyncing ? t.fullSyncing : t.fullSyncBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
