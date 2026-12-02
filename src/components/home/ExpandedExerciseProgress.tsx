"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, Sparkles } from "lucide-react";
import type {
  ExerciseProgressionReport,
  ExerciseSessionPoint,
} from "@/lib/analytics/demo-data";
import {
  AppTab,
  cleanExerciseName,
  MobileBottomTabBar,
} from "@/components/home/shared";
import {
  getDateLocale,
  translateMuscle,
  useI18n,
} from "@/lib/i18n";

export interface ExpandedExerciseProgressProps {
  report: ExerciseProgressionReport | null;
  onBack: () => void;
  activeTab?: AppTab;
  onTabChange?: (tab: AppTab) => void;
}

type MetricKey =
  | "bestE1rmKg"
  | "maxWeightKg"
  | "volumeKg"
  | "bestReps"
  | "totalReps"
  | "bestDurationSeconds"
  | "totalDurationSeconds";

function formatShortSessionDate(rawDate: string, dateLocale: string): string {
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString(dateLocale, {
    month: "short",
    day: "numeric",
  });
}

function getSessionMetricValue(
  pt: ExerciseSessionPoint,
  metric: MetricKey
): number {
  switch (metric) {
    case "bestE1rmKg":
      return pt.bestE1rmKg || 0;
    case "maxWeightKg":
      return pt.maxWeightKg || 0;
    case "volumeKg":
      return pt.volumeKg || 0;
    case "bestReps":
      return pt.bestReps ?? 0;
    case "totalReps":
      return pt.totalReps ?? 0;
    case "bestDurationSeconds":
      return pt.bestDurationSeconds ?? 0;
    case "totalDurationSeconds":
      return pt.totalDurationSeconds ?? 0;
  }
}

export function ExpandedExerciseProgress({
  report,
  onBack,
  activeTab = "progress",
  onTabChange,
}: ExpandedExerciseProgressProps) {
  const { locale, t } = useI18n();
  const dateLocale = getDateLocale(locale);
  const trackingType = report?.trackingType || "weight_reps";

  const metricTabs = useMemo<Array<{ key: MetricKey; label: string }>>(() => {
    if (trackingType === "duration") {
      return [
        { key: "bestDurationSeconds", label: t.metricBestHold },
        { key: "totalDurationSeconds", label: t.metricTotalTime },
      ];
    }
    if (trackingType === "reps_only") {
      return [
        { key: "bestReps", label: t.metricBestReps },
        { key: "totalReps", label: t.metricTotalReps },
      ];
    }
    return [
      { key: "bestE1rmKg", label: t.metricE1rm },
      { key: "maxWeightKg", label: t.metricTopWeight },
      { key: "volumeKg", label: t.metricVolume },
    ];
  }, [trackingType, t]);

  const [selectedMetric, setSelectedMetric] = useState<MetricKey | null>(null);
  const activeMetric: MetricKey =
    selectedMetric && metricTabs.some((m) => m.key === selectedMetric)
      ? selectedMetric
      : metricTabs[0].key;

  const recentChartPoints = useMemo(
    () => (report?.history || []).slice(-6),
    [report]
  );

  const chartStats = useMemo(() => {
    if (recentChartPoints.length === 0) {
      return {
        currentVal: 0,
        prVal: 0,
        maxBarVal: 1,
        bars: [] as Array<{
          dateLabel: string;
          value: number;
          display: string;
          heightPx: number;
          highlight: boolean;
        }>,
      };
    }

    const values = recentChartPoints.map((pt) =>
      getSessionMetricValue(pt, activeMetric)
    );
    const allValues = (report?.history || []).map((pt) =>
      getSessionMetricValue(pt, activeMetric)
    );
    const maxBarVal = Math.max(...values, 1);
    const prVal = Math.max(...allValues, 0);
    const currentVal = values[values.length - 1] ?? 0;

    const formatCompact = (v: number): string => {
      if (activeMetric === "volumeKg") {
        return v >= 1000 ? `${(v / 1000).toFixed(1)}t` : `${Math.round(v)}`;
      }
      if (
        activeMetric === "bestDurationSeconds" ||
        activeMetric === "totalDurationSeconds"
      ) {
        return `${Math.round(v)}${t.sec}`;
      }
      if (activeMetric === "bestReps" || activeMetric === "totalReps") {
        return `${Math.round(v)}`;
      }
      return Number.isInteger(v) ? String(v) : v.toFixed(1);
    };

    const isAttention =
      report?.status === "plateaued" || report?.status === "regressing";

    const bars = recentChartPoints.map((pt, idx) => {
      const val = values[idx];
      const heightPx = Math.max(14, Math.round((val / maxBarVal) * 96));
      const highlight = isAttention
        ? idx >= Math.max(0, recentChartPoints.length - 3)
        : idx === recentChartPoints.length - 1;
      return {
        dateLabel: formatShortSessionDate(pt.date, dateLocale),
        value: val,
        display: formatCompact(val),
        heightPx,
        highlight,
      };
    });

    return { currentVal, prVal, maxBarVal, bars };
  }, [recentChartPoints, activeMetric, report, dateLocale, t]);

  if (!report) {
    return (
      <div className="min-h-screen bg-[#ECEEF3] px-[16px] pt-[16px] pb-24">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.backBtn}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[#0B0D17]"
        >
          <ChevronLeft className="h-[20px] w-[20px]" />
        </button>
        <div className="mt-4 rounded-[24px] bg-white p-6 text-center text-[14px] text-[#5E6275]">
          {t.noTrackedExercises}
        </div>
      </div>
    );
  }

  const formatHeadlineValue = (v: number): string => {
    if (
      activeMetric === "bestDurationSeconds" ||
      activeMetric === "totalDurationSeconds"
    ) {
      return `${Math.round(v)} ${t.sec}`;
    }
    if (activeMetric === "bestReps" || activeMetric === "totalReps") {
      return `${Math.round(v)} ${t.repsShort}`;
    }
    if (activeMetric === "volumeKg") {
      return `${Math.round(v).toLocaleString()} ${t.kg}`;
    }
    return `${v.toFixed(1)} ${t.kg}`;
  };

  const isAttention =
    report.status === "plateaued" || report.status === "regressing";
  const statusPillText =
    report.status === "plateaued"
      ? t.heldSessions(Math.min(3, report.sessionsCount || 3))
      : report.status === "regressing"
      ? `${report.e1rmChangePct}%`
      : report.status === "progressing"
      ? `+${report.e1rmChangePct}%`
      : t.buildingBaselineLabel;

  const workingSetsCount =
    report.latestSession?.sets.filter((s) => s.type !== "warmup").length || 3;

  const nextTargetHeadline =
    trackingType === "duration"
      ? `${report.nextTargetDurationSeconds ?? 45}${t.sec}`
      : trackingType === "reps_only"
      ? `${t.bwShort} × ${report.nextTargetReps} ${t.repsShort}`
      : `${report.nextTargetWeightKg} ${t.kg} × ${report.nextTargetReps} ${t.repsShort}`;

  const historyNewestFirst = [...report.history].reverse().slice(0, 8);
  const muscleClean = report.primaryMuscleGroup
    ? translateMuscle(
        report.primaryMuscleGroup.charAt(0).toUpperCase() +
          report.primaryMuscleGroup.slice(1).replace(/_/g, " "),
        locale
      )
    : "";

  return (
    <div className="min-h-screen bg-[#ECEEF3] pb-24 lg:min-h-0 lg:pb-6">
      <div className="flex flex-col gap-[12px] px-[16px] pt-[16px] pb-[12px]">
        {/* Sub-header */}
        <div className="flex items-center justify-between gap-2 pb-[6px]">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backBtn}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-white text-[#0B0D17] shadow-2xs transition active:scale-95"
          >
            <ChevronLeft className="h-[20px] w-[20px]" />
          </button>

          <div className="flex min-w-0 flex-1 flex-col items-center text-center">
            <h1 className="truncate text-[17px] font-bold text-[#0B0D17]">
              {cleanExerciseName(report.title)}
            </h1>
            {muscleClean && (
              <span className="truncate text-[12px] font-normal text-[#5E6275]">
                {muscleClean}
              </span>
            )}
          </div>

          <span
            className={`shrink-0 whitespace-nowrap rounded-[14px] px-[10px] py-[6px] text-[11px] font-bold ${
              isAttention
                ? "bg-[#FFE3D2] text-[#B2430A]"
                : report.status === "progressing"
                ? "bg-[#B9F2D2] text-[#0E6A37]"
                : "bg-white text-[#5E6275]"
            }`}
          >
            {statusPillText}
          </span>
        </div>

        {/* Metric & Bar Chart Card */}
        <div className="flex flex-col gap-[16px] rounded-[24px] bg-white p-[18px]">
          <div className="flex items-center gap-[4px] rounded-[16px] bg-[#ECEEF3] p-[4px]">
            {metricTabs.map((tab) => {
              const active = activeMetric === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedMetric(tab.key)}
                  className={`flex-1 rounded-[12px] px-[6px] py-[8px] text-[12px] transition ${
                    active
                      ? "bg-white font-bold text-[#0B0D17] shadow-2xs"
                      : "font-medium text-[#5E6275] hover:text-[#0B0D17]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-end justify-between gap-2">
            <div className="flex flex-col gap-[2px]">
              <span className="text-[32px] font-bold leading-none tracking-[-0.8px] text-[#0B0D17]">
                {formatHeadlineValue(chartStats.currentVal)}
              </span>
              <span className="text-[12px] font-medium text-[#5E6275]">
                {t.prPrefix} {formatHeadlineValue(chartStats.prVal)}
              </span>
            </div>

            <span
              className={`shrink-0 whitespace-nowrap rounded-[11px] px-[10px] py-[5px] text-[11px] font-bold ${
                isAttention
                  ? "bg-[#FFE3D2] text-[#B2430A]"
                  : "bg-[#B9F2D2] text-[#0E6A37]"
              }`}
            >
              {report.e1rmChangePct > 0
                ? `+${report.e1rmChangePct}%`
                : `${report.e1rmChangePct}%`}{" "}
              · {t.sessionsBadge(report.sessionsCount)}
            </span>
          </div>

          {/* Flexbox Bar Chart */}
          {chartStats.bars.length > 0 && (
            <div className="flex h-[144px] w-full items-end gap-[8px] pt-[6px]">
              {chartStats.bars.map((bar, idx) => (
                <div
                  key={`${bar.dateLabel}-${idx}`}
                  className="flex flex-1 flex-col items-center gap-[5px]"
                >
                  <span
                    className={`text-[11px] ${
                      bar.highlight
                        ? isAttention
                          ? "font-bold text-[#B2430A]"
                          : "font-bold text-[#2E3BFF]"
                        : "font-medium text-[#5E6275]"
                    }`}
                  >
                    {bar.display}
                  </span>
                  <div
                    className={`w-full rounded-t-[8px] rounded-b-[4px] transition-all ${
                      bar.highlight
                        ? isAttention
                          ? "bg-[#FF6A1A]"
                          : "bg-[#2E3BFF]"
                        : "bg-[#D8DCE6]"
                    }`}
                    style={{ height: `${bar.heightPx}px` }}
                  />
                  <span
                    className={`truncate text-[10px] ${
                      bar.highlight
                        ? "font-semibold text-[#0B0D17]"
                        : "font-normal text-[#8E8E93]"
                    }`}
                  >
                    {bar.dateLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Next AI Target Card */}
        <div className="flex flex-col gap-[8px] rounded-[24px] bg-[#0B0D17] p-[18px] text-white">
          <div className="flex items-center gap-[6px]">
            <Sparkles className="h-[14px] w-[14px] text-[#B9F2D2]" />
            <span className="text-[12px] font-semibold text-[#B9F2D2]">
              {t.nextSessionTarget}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[22px] font-bold leading-tight text-white">
              {nextTargetHeadline}
            </span>
            <span className="shrink-0 text-[12px] font-medium text-[#A9ADC2]">
              {t.workingSetsCount(workingSetsCount)}
            </span>
          </div>

          <p className="text-[13px] font-normal leading-snug text-[#A9ADC2]">
            {report.recommendationReason}
          </p>
        </div>

        {/* Recent Sessions Card */}
        <div className="flex flex-col gap-[10px] rounded-[24px] bg-white p-[18px]">
          <h2 className="text-[16px] font-semibold text-[#0B0D17]">
            {t.recentSessions}
          </h2>

          <div className="grid grid-cols-[62px_minmax(0,1fr)_70px_62px] gap-2 pb-[2px] text-[11px] font-semibold text-[#8E8E93]">
            <span>{t.colDate}</span>
            <span>{t.colTopSet}</span>
            <span>
              {trackingType === "weight_reps" ? t.colVolume : t.colTotal}
            </span>
            <span className="text-right">
              {trackingType === "weight_reps" ? t.colE1rm : t.colBest}
            </span>
          </div>

          <div className="divide-y divide-[#ECEEF3]">
            {historyNewestFirst.map((pt, idx) => {
              const totalCell =
                trackingType === "duration"
                  ? `${pt.totalDurationSeconds ?? 0}${t.sec}`
                  : trackingType === "reps_only"
                  ? `${pt.totalReps ?? 0}`
                  : `${Math.round(pt.volumeKg).toLocaleString()} ${t.kg}`;

              const bestCell =
                trackingType === "duration"
                  ? `${pt.bestDurationSeconds ?? 0}${t.sec}`
                  : trackingType === "reps_only"
                  ? `${pt.bestReps ?? 0}`
                  : `${pt.bestE1rmKg.toFixed(1)} ${t.kg}`;

              return (
                <div
                  key={`${pt.workoutId}-${idx}`}
                  className="grid grid-cols-[62px_minmax(0,1fr)_70px_62px] items-center gap-2 py-[8px] text-[13px]"
                >
                  <span className="truncate font-semibold text-[#0B0D17]">
                    {formatShortSessionDate(pt.date, dateLocale)}
                  </span>
                  <span className="truncate font-medium text-[#0B0D17]">
                    {pt.topSetSummary || "—"}
                  </span>
                  <span className="truncate text-[#5E6275]">{totalCell}</span>
                  <span className="truncate text-right font-bold text-[#0B0D17]">
                    {bestCell}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <MobileBottomTabBar
        activeTab={activeTab}
        onTabChange={onTabChange}
        onHomeClick={onBack}
      />
    </div>
  );
}
