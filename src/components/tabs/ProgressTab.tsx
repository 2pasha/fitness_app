"use client";

import React, { useMemo, useState } from "react";
import { ChevronRight, RefreshCw, Search, Sparkles, X } from "lucide-react";
import type { ProgressAuditReport } from "@/lib/ai/coach";
import type {
  DashboardAnalyticsPayload,
  ExerciseProgressionReport,
} from "@/lib/analytics/demo-data";
import { cleanExerciseName } from "@/components/home/shared";
import {
  formatTimeAgoLocalized,
  translateMuscle,
  useI18n,
} from "@/lib/i18n";

export interface ProgressTabProps {
  analytics: DashboardAnalyticsPayload | null;
  loading: boolean;
  audit: ProgressAuditReport | null;
  runningAudit: boolean;
  auditRanAt: string | null;
  auditError: string | null;
  onRunAudit: () => void;
  onSelectExercise: (templateId: string) => void;
}

type ProgressFilter = "attention" | "progressing" | "all";

function formatMuscleTag(raw: string): string {
  const lower = (raw || "").toLowerCase();
  if (lower.includes("quad")) return "Quads";
  if (lower.includes("hamstring")) return "Hamstrings";
  if (lower.includes("shoulder")) return "Shoulders";
  if (lower.includes("chest") || lower.includes("pec")) return "Chest";
  if (lower.includes("lat")) return "Lats";
  if (lower.includes("upper_back") || lower.includes("upper back") || lower.includes("trap"))
    return "Upper back";
  if (lower.includes("calf") || lower.includes("calves")) return "Calves";
  if (lower.includes("tricep")) return "Triceps";
  if (lower.includes("bicep")) return "Biceps";
  if (lower.includes("ab") || lower.includes("core")) return "Abs";
  return raw ? raw.replace(/_/g, " ") : "Other";
}

export function ProgressTab({
  analytics,
  loading,
  audit,
  runningAudit,
  auditRanAt,
  auditError,
  onRunAudit,
  onSelectExercise,
}: ProgressTabProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [userSelectedFilter, setUserSelectedFilter] =
    useState<ProgressFilter | null>(null);

  const reports = useMemo(
    () => analytics?.exerciseReports || [],
    [analytics]
  );

  const counts = useMemo(() => {
    let progressing = 0;
    let plateaued = 0;
    let regressing = 0;
    for (const r of reports) {
      if (r.status === "progressing") progressing++;
      else if (r.status === "plateaued") plateaued++;
      else if (r.status === "regressing") regressing++;
    }
    return {
      progressing,
      plateaued,
      regressing,
      attention: plateaued + regressing,
    };
  }, [reports]);

  const activeFilter: ProgressFilter =
    userSelectedFilter ?? (counts.attention > 0 ? "attention" : "all");

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = reports.filter((r) => {
      if (
        activeFilter === "attention" &&
        r.status !== "plateaued" &&
        r.status !== "regressing"
      ) {
        return false;
      }
      if (activeFilter === "progressing" && r.status !== "progressing") {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.primaryMuscleGroup.toLowerCase().includes(q)
      );
    });

    const rank: Record<ExerciseProgressionReport["status"], number> = {
      regressing: 0,
      plateaued: 1,
      progressing: 2,
      building_baseline: 3,
    };
    return [...filtered].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [reports, activeFilter, searchQuery]);

  const getPrimaryMetricText = (r: ExerciseProgressionReport): string => {
    const exType = r.trackingType || "weight_reps";
    if (exType === "duration") {
      const sec =
        r.currentBestDurationSeconds ??
        r.latestSession?.bestDurationSeconds ??
        0;
      return `${sec}${t.sec}`;
    }
    if (exType === "reps_only") {
      const reps = r.currentBestReps ?? r.latestSession?.bestReps ?? 0;
      return `${reps} ${t.repsShort}`;
    }
    return `${r.currentBestE1rmKg} ${t.kg} e1RM`;
  };

  const getStatusBadge = (
    r: ExerciseProgressionReport
  ): { text: string; bg: string; fg: string } => {
    if (r.status === "plateaued") {
      return {
        text: t.heldSessions(Math.min(3, r.sessionsCount || 3)),
        bg: "bg-[#FFE3D2]",
        fg: "text-[#B2430A]",
      };
    }
    if (r.status === "regressing") {
      const pct = r.e1rmChangePct < 0 ? `${r.e1rmChangePct}%` : t.regressingLabel;
      return {
        text: pct,
        bg: "bg-[#FFE3D2]",
        fg: "text-[#B2430A]",
      };
    }
    if (r.status === "progressing") {
      const pct =
        r.e1rmChangePct > 0 ? `+${r.e1rmChangePct}%` : t.progressingLabel;
      return {
        text: pct,
        bg: "bg-[#B9F2D2]",
        fg: "text-[#0E6A37]",
      };
    }
    return {
      text: t.buildingBaselineLabel,
      bg: "bg-[#ECEEF3]",
      fg: "text-[#5E6275]",
    };
  };

  const overviewAndAudit = (
    <div className="flex flex-col gap-[10px]">
      {/* Dark Strength Overview Card */}
      <div className="flex flex-col gap-[16px] rounded-[24px] bg-[#0B0D17] p-[20px] text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#A9ADC2]">
            {t.strengthOverview}
          </span>
          <span className="rounded-[12px] bg-white/10 px-[10px] py-[4px] text-[11px] font-semibold text-white">
            {t.window30d}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-[10px]">
          <div className="flex flex-col gap-[2px] rounded-[16px] bg-white/[0.07] px-[10px] py-[12px]">
            <span className="text-[26px] font-bold leading-none text-[#B9F2D2]">
              {counts.progressing}
            </span>
            <span className="mt-1 truncate text-[11px] font-medium text-[#A9ADC2]">
              {t.progressingLabel}
            </span>
          </div>
          <div className="flex flex-col gap-[2px] rounded-[16px] bg-white/[0.07] px-[10px] py-[12px]">
            <span className="text-[26px] font-bold leading-none text-[#FFC6A3]">
              {counts.plateaued}
            </span>
            <span className="mt-1 truncate text-[11px] font-medium text-[#A9ADC2]">
              {t.plateauedLabel}
            </span>
          </div>
          <div className="flex flex-col gap-[2px] rounded-[16px] bg-white/[0.07] px-[10px] py-[12px]">
            <span className="text-[26px] font-bold leading-none text-[#FCA5A5]">
              {counts.regressing}
            </span>
            <span className="mt-1 truncate text-[11px] font-medium text-[#A9ADC2]">
              {t.regressingLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRunAudit}
          disabled={runningAudit || loading}
          className="flex h-[46px] w-full items-center justify-center gap-[8px] rounded-[23px] bg-[#2E3BFF] text-[15px] font-bold text-white transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
        >
          {runningAudit ? (
            <RefreshCw className="h-[17px] w-[17px] animate-spin" />
          ) : (
            <Sparkles className="h-[17px] w-[17px]" />
          )}
          <span>{runningAudit ? t.runningAiAudit : t.runAiAudit}</span>
        </button>

        {auditError && (
          <p className="rounded-[12px] bg-[#FFE3D2] px-3 py-2 text-[12px] font-medium text-[#B2430A]">
            {auditError}
          </p>
        )}
      </div>

      {/* AI Progress Audit Card (shown once generated) */}
      {audit && (
        <div className="flex flex-col gap-[12px] rounded-[24px] bg-white p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-[5px] rounded-[10px] bg-[#E8EBFF] px-[10px] py-[4px] text-[11px] font-bold text-[#2E3BFF]">
              <Sparkles className="h-[12px] w-[12px]" />
              <span>
                {t.aiAuditBadge} · {formatTimeAgoLocalized(auditRanAt, locale)}
              </span>
            </span>
            <span className="truncate text-[11px] font-semibold text-[#5E6275]">
              {audit.overallVerdict}
            </span>
          </div>

          <p className="text-[16px] font-bold leading-snug text-[#0B0D17]">
            {audit.headline}
          </p>

          <div className="flex flex-col gap-[10px]">
            {audit.keyWins.slice(0, 2).map((win, idx) => (
              <div
                key={`win-${idx}`}
                className="flex items-start gap-[10px]"
              >
                <span className="mt-0.5 flex w-[48px] shrink-0 items-center justify-center rounded-[8px] bg-[#B9F2D2] py-[3px] text-[10px] font-bold text-[#0E6A37]">
                  {t.auditWinTag}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-[#0B0D17]">
                  {win}
                </span>
              </div>
            ))}
            {audit.plateausAndRisks.slice(0, 2).map((risk, idx) => (
              <div
                key={`risk-${idx}`}
                className="flex items-start gap-[10px]"
              >
                <span className="mt-0.5 flex w-[48px] shrink-0 items-center justify-center rounded-[8px] bg-[#FFE3D2] py-[3px] text-[10px] font-bold text-[#B2430A]">
                  {t.auditRiskTag}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-[#0B0D17]">
                  {risk}
                </span>
              </div>
            ))}
            {audit.actionableAdjustments.slice(0, 2).map((next, idx) => (
              <div
                key={`next-${idx}`}
                className="flex items-start gap-[10px]"
              >
                <span className="mt-0.5 flex w-[48px] shrink-0 items-center justify-center rounded-[8px] bg-[#E8EBFF] py-[3px] text-[10px] font-bold text-[#2E3BFF]">
                  {t.auditNextTag}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-[#0B0D17]">
                  {next}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const exerciseListSection = (
    <div className="flex flex-col gap-[10px]">
      {reports.length > 6 && (
        <div className="flex items-center gap-[10px] rounded-[18px] bg-white px-[16px] py-[11px]">
          <Search className="h-[16px] w-[16px] shrink-0 text-[#8A8FA8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchExercisesPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[#0B0D17] placeholder:text-[#8A8FA8] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="rounded-full p-1 text-[#8A8FA8] hover:bg-[#ECEEF3] hover:text-[#0B0D17]"
            >
              <X className="h-[14px] w-[14px]" />
            </button>
          )}
        </div>
      )}

      {/* Filter pills */}
      <div className="flex items-center gap-[8px] overflow-x-auto py-[2px] no-scrollbar">
        <button
          type="button"
          onClick={() => setUserSelectedFilter("attention")}
          className={`shrink-0 whitespace-nowrap rounded-[16px] px-[12px] py-[8px] text-[12px] transition ${
            activeFilter === "attention"
              ? "bg-[#0B0D17] font-bold text-white"
              : "bg-white font-medium text-[#5E6275] hover:text-[#0B0D17]"
          }`}
        >
          {t.attentionFilter(counts.attention)}
        </button>
        <button
          type="button"
          onClick={() => setUserSelectedFilter("progressing")}
          className={`shrink-0 whitespace-nowrap rounded-[16px] px-[12px] py-[8px] text-[12px] transition ${
            activeFilter === "progressing"
              ? "bg-[#0B0D17] font-bold text-white"
              : "bg-white font-medium text-[#5E6275] hover:text-[#0B0D17]"
          }`}
        >
          {t.progressingLabel}
        </button>
        <button
          type="button"
          onClick={() => setUserSelectedFilter("all")}
          className={`shrink-0 whitespace-nowrap rounded-[16px] px-[12px] py-[8px] text-[12px] transition ${
            activeFilter === "all"
              ? "bg-[#0B0D17] font-bold text-white"
              : "bg-white font-medium text-[#5E6275] hover:text-[#0B0D17]"
          }`}
        >
          {t.allFilter}
        </button>
      </div>

      {/* Grouped white card */}
      {loading && reports.length === 0 ? (
        <div className="h-[260px] w-full animate-pulse rounded-[24px] bg-white" />
      ) : filteredReports.length === 0 ? (
        <div className="rounded-[24px] bg-white p-[24px] text-center text-[14px] text-[#5E6275]">
          {t.noTrackedExercises}
        </div>
      ) : (
        <div className="divide-y divide-[#ECEEF3] rounded-[24px] bg-white px-[16px] py-[6px]">
          {filteredReports.map((r) => {
            const badge = getStatusBadge(r);
            const muscle = translateMuscle(
              formatMuscleTag(r.primaryMuscleGroup),
              locale
            );
            const topSet = r.latestSession?.topSetSummary || "";

            return (
              <button
                key={r.exerciseTemplateId}
                type="button"
                onClick={() => onSelectExercise(r.exerciseTemplateId)}
                className="flex w-full items-center gap-[10px] py-[13px] text-left transition hover:opacity-80 active:scale-[0.99]"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <span className="truncate text-[15px] font-semibold text-[#0B0D17]">
                    {cleanExerciseName(r.title)}
                  </span>
                  <span className="truncate text-[12px] font-normal text-[#5E6275]">
                    {topSet ? `${muscle} · ${topSet}` : muscle}
                  </span>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-[4px]">
                  <span className="whitespace-nowrap text-[13px] font-semibold text-[#0B0D17]">
                    {getPrimaryMetricText(r)}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-[9px] px-[8px] py-[2px] text-[11px] font-bold ${badge.bg} ${badge.fg}`}
                  >
                    {badge.text}
                  </span>
                </div>

                <ChevronRight className="h-[17px] w-[17px] shrink-0 text-[#8A8FA8]" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-[12px] lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-[20px]">
      <div className="lg:order-2">{overviewAndAudit}</div>
      <div className="min-w-0 lg:order-1">{exerciseListSection}</div>
    </div>
  );
}
