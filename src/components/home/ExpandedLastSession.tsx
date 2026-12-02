"use client";

import React from "react";
import { ChevronLeft, ExternalLink, TrendingUp } from "lucide-react";
import { DetailedWorkoutView } from "@/app/api/hevy/workouts/route";
import { DashboardAnalyticsPayload } from "@/lib/analytics/demo-data";
import {
  ExerciseTrackingType,
  formatWeightPrefix,
  isOptionalWeightType,
  resolveExerciseTrackingType,
} from "@/lib/hevy/exercise-types";
import {
  cleanExerciseName,
  extractEquipmentFromTitle,
} from "./shared";
import {
  capitalizeFirst,
  getDateLocale,
  Locale,
  translateEquipment,
  useI18n,
} from "@/lib/i18n";

export interface ExpandedLastSessionProps {
  workout: DetailedWorkoutView | null;
  analytics: DashboardAnalyticsPayload | null;
  onBack: () => void;
}

function inferEquipmentLabel(
  rawTitle: string,
  exType?: ExerciseTrackingType
): string {
  const extracted = extractEquipmentFromTitle(rawTitle);
  if (extracted) return extracted;
  const lower = rawTitle.toLowerCase();
  if (lower.includes("barbell")) return "Barbell";
  if (lower.includes("dumbbell") || lower.includes("db")) return "Dumbbell";
  if (
    lower.includes("cable") ||
    lower.includes("pushdown") ||
    lower.includes("pulldown") ||
    lower.includes("face pull")
  ) {
    if (lower.includes("seated cable row")) return "Bar grip";
    return "Cable";
  }
  if (
    exType === "duration" ||
    exType === "reps_only" ||
    exType === "bodyweight_weighted" ||
    exType === "bodyweight_assisted" ||
    lower.includes("plank") ||
    lower.includes("pull-up") ||
    lower.includes("pull up") ||
    lower.includes("dip") ||
    lower.includes("push-up") ||
    lower.includes("push up")
  ) {
    return "Bodyweight";
  }
  if (
    lower.includes("machine") ||
    lower.includes("extension") ||
    lower.includes("curl") ||
    lower.includes("press") ||
    lower.includes("calf")
  ) {
    return "Machine";
  }
  return "Barbell";
}

function formatSessionDateTimeRange(
  startTimeStr: string,
  endTimeStr: string | undefined,
  durationSeconds: number | undefined,
  locale: Locale
): string {
  const start = new Date(startTimeStr);
  if (Number.isNaN(start.getTime())) return startTimeStr;

  const end = endTimeStr
    ? new Date(endTimeStr)
    : new Date(start.getTime() + (durationSeconds || 3120) * 1000);

  const dateLocale = getDateLocale(locale);
  const datePart = capitalizeFirst(
    start.toLocaleDateString(dateLocale, {
      weekday: "long",
      month: "short",
      day: "numeric",
    })
  );

  const hour12 = locale !== "uk";
  const startHourMin = start.toLocaleTimeString(dateLocale, {
    hour: "numeric",
    minute: "2-digit",
    hour12,
  });
  const endHourMin = end.toLocaleTimeString(dateLocale, {
    hour: "numeric",
    minute: "2-digit",
    hour12,
  });

  if (hour12) {
    const startMeridiem = startHourMin.split(" ")[1];
    const endMeridiem = endHourMin.split(" ")[1];
    const startClean =
      startMeridiem === endMeridiem
        ? startHourMin.replace(/\s?(AM|PM)$/i, "")
        : startHourMin;
    return `${datePart} · ${startClean} – ${endHourMin}`;
  }

  return `${datePart} · ${startHourMin} – ${endHourMin}`;
}

export function ExpandedLastSession({
  workout,
  analytics,
  onBack,
}: ExpandedLastSessionProps) {
  const { locale, t } = useI18n();

  if (!workout) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-[#ECEEF3] p-8 text-center">
        <p className="text-[15px] font-semibold text-[#0B0D17]">
          {t.noRecentSession}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#0B0D17]"
        >
          {t.backBtn}
        </button>
      </div>
    );
  }

  const hevyUrl = `https://hevy.com/workout/${workout.id}`;
  const durationMinutes = Math.max(1, Math.round(workout.duration_seconds / 60));
  const subtitle = formatSessionDateTimeRange(
    workout.start_time,
    workout.end_time,
    workout.duration_seconds,
    locale
  );

  // Compute progression highlights from analytics?.exerciseReports
  const exerciseDeltas = workout.exercises.map((ex) => {
    const report = analytics?.exerciseReports.find(
      (r) => r.exerciseTemplateId === ex.exercise_template_id
    );
    const pct = report?.e1rmChangePct ?? 0;
    return {
      title: cleanExerciseName(ex.title),
      e1rmChangePct: pct,
    };
  });

  const strongerLifts = exerciseDeltas.filter((d) => d.e1rmChangePct > 0);
  const strongerCount = strongerLifts.length;
  const topGainer =
    strongerLifts.length > 0
      ? [...strongerLifts].sort((a, b) => b.e1rmChangePct - a.e1rmChangePct)[0]
      : null;
  const dippedLift =
    exerciseDeltas.find((d) => d.e1rmChangePct < 0) || null;

  const highlightsTitle =
    strongerCount > 0
      ? t.liftsGotStronger(strongerCount)
      : t.liftsCompleted(workout.exercises.length);

  const highlightsText = topGainer
    ? `${t.ledTheWay(topGainer.title, topGainer.e1rmChangePct)}${
        dippedLift ? t.dippedSlightly(dippedLift.title) : t.consistentOverload
      }`
    : t.solidBaseline;

  return (
    <div className="flex min-h-full flex-col bg-[#ECEEF3] pb-[12px]">
      <div className="flex flex-col gap-[12px] px-[16px] pb-[28px] pt-[16px] lg:pt-5">
        {/* Nav Bar */}
        <div className="flex items-center justify-between pb-[8px]">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backBtn}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[#0B0D17] shadow-xs transition hover:bg-white/80"
          >
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
          <span className="text-[17px] font-semibold text-[#0B0D17]">
            {t.lastSession}
          </span>
          <a
            href={hevyUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.openInHevy}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[#0B0D17] shadow-xs transition hover:bg-white/80"
          >
            <ExternalLink className="h-[18px] w-[18px]" />
          </a>
        </div>

        {/* Session Title block */}
        <div className="flex flex-col gap-[2px] px-[4px] pb-[4px]">
          <h1 className="text-[34px] font-bold leading-tight tracking-[-1px] text-[#0B0D17]">
            {workout.title}
          </h1>
          <span className="text-[14px] font-normal text-[#5E6275]">
            {subtitle}
          </span>
        </div>

        {/* 2x2 Stats Grid */}
        <div className="flex flex-col gap-[10px]">
          {/* Row 1 */}
          <div className="grid grid-cols-2 gap-[10px]">
            {/* Duration card */}
            <div className="flex flex-col gap-[2px] rounded-[24px] bg-[#0B0D17] p-[18px]">
              <span className="text-[13px] font-normal text-[#A9ADC2]">
                {t.durationLabel}
              </span>
              <div className="flex items-baseline gap-[4px]">
                <span className="text-[30px] font-bold leading-none tracking-[-1px] text-white">
                  {durationMinutes}
                </span>
                <span className="text-[14px] font-normal text-[#A9ADC2]">
                  {t.min}
                </span>
              </div>
            </div>

            {/* Volume card */}
            <div className="flex flex-col gap-[2px] rounded-[24px] bg-[#FFC6A3] p-[18px]">
              <span className="text-[13px] font-normal text-[#6B3A1C]">
                {t.volumeLabel}
              </span>
              <div className="flex items-baseline gap-[4px]">
                <span className="text-[30px] font-bold leading-none tracking-[-1px] text-[#0B0D17]">
                  {Math.round(workout.total_volume_kg).toLocaleString()}
                </span>
                <span className="text-[14px] font-normal text-[#6B3A1C]">
                  {t.kg}
                </span>
              </div>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-2 gap-[10px]">
            {/* Working sets card */}
            <div className="flex flex-col gap-[2px] rounded-[24px] bg-white p-[18px]">
              <span className="text-[13px] font-normal text-[#5E6275]">
                {t.workingSetsLabel}
              </span>
              <div className="flex items-baseline gap-[4px]">
                <span className="text-[30px] font-bold leading-none tracking-[-1px] text-[#0B0D17]">
                  {workout.total_working_sets}
                </span>
              </div>
            </div>

            {/* Exercises card */}
            <div className="flex flex-col gap-[2px] rounded-[24px] bg-white p-[18px]">
              <span className="text-[13px] font-normal text-[#5E6275]">
                {t.exercisesLabel}
              </span>
              <div className="flex items-baseline gap-[4px]">
                <span className="text-[30px] font-bold leading-none tracking-[-1px] text-[#0B0D17]">
                  {workout.exercises.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Highlights green card */}
        <div className="flex flex-col gap-[10px] rounded-[24px] bg-[#B9F2D2] p-[18px]">
          <div className="flex items-center gap-[8px]">
            <TrendingUp className="h-[18px] w-[18px] text-[#0E6A37]" />
            <span className="text-[17px] font-semibold text-[#0B0D17]">
              {highlightsTitle}
            </span>
          </div>
          <p className="text-[13px] font-normal leading-snug text-[#1F4D33]">
            {highlightsText}
          </p>
        </div>

        {/* Exercises section */}
        <div className="flex flex-col gap-[10px]">
          <h2 className="text-[17px] font-semibold text-[#0B0D17]">
            {t.exercisesLabel}
          </h2>

          {workout.exercises.map((ex, idx) => {
            const report = analytics?.exerciseReports.find(
              (r) => r.exerciseTemplateId === ex.exercise_template_id
            );
            const exType =
              ex.exercise_type ||
              report?.trackingType ||
              resolveExerciseTrackingType({
                title: ex.title,
                sets: ex.sets,
              });
            const e1rmChangePct = report?.e1rmChangePct ?? 0;
            const equipmentLabel = translateEquipment(
              inferEquipmentLabel(ex.title, exType),
              locale
            );
            const bestE1rmFormatted =
              Math.round((ex.best_e1rm_kg || 0) * 10) / 10;

            const weights = ex.sets.map((s) => s.weight_kg ?? 0);
            const repsList = ex.sets.map((s) => s.reps ?? 0);
            const durationsList = ex.sets.map((s) => s.duration_seconds ?? 0);

            const maxWeight =
              ex.max_weight_kg || Math.max(0, ...weights);
            const maxReps = Math.max(0, ...repsList);
            const totalReps = repsList.reduce((sum, r) => sum + r, 0);
            const maxDuration = Math.max(0, ...durationsList);
            const totalDuration = durationsList.reduce((sum, d) => sum + d, 0);

            const distinctWeights = new Set(weights);
            const hasMultipleDistinctWeights = distinctWeights.size > 1;
            const distinctReps = new Set(repsList);
            const distinctDurations = new Set(durationsList);

            const headerSubtitle =
              exType === "duration"
                ? `${equipmentLabel} · ${totalDuration}${t.sec} ${t.totalLabel}`
                : exType === "reps_only" ||
                  (isOptionalWeightType(exType) && maxWeight === 0)
                ? `${equipmentLabel} · ${totalReps} ${t.repsShort}`
                : `${equipmentLabel} · ${Math.round(
                    ex.exercise_volume_kg
                  ).toLocaleString()} ${t.kg} ${t.volumeSuffix}`;

            const rightPrimaryText =
              exType === "duration"
                ? `${maxDuration}${t.sec}`
                : exType === "reps_only" ||
                  (isOptionalWeightType(exType) && maxWeight === 0)
                ? `${maxReps} ${t.repsShort}`
                : `${bestE1rmFormatted} ${t.kg}`;

            const deltaLabelPrefix =
              exType === "duration"
                ? t.bestHold
                : exType === "reps_only" ||
                  (isOptionalWeightType(exType) && maxWeight === 0)
                ? t.bestSet
                : "e1RM";

            return (
              <div
                key={`${ex.exercise_template_id}-${idx}`}
                className="flex flex-col gap-[12px] rounded-[20px] bg-white p-[16px]"
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-[10px]">
                  <div className="flex min-w-0 flex-1 flex-col gap-[1px]">
                    <span className="truncate text-[15px] font-semibold text-[#0B0D17]">
                      {cleanExerciseName(ex.title)}
                    </span>
                    <span className="truncate text-[12px] font-normal text-[#5E6275]">
                      {headerSubtitle}
                    </span>
                  </div>

                  <div className="flex shrink-0 flex-col items-end whitespace-nowrap">
                    <span className="text-[15px] font-bold text-[#0B0D17]">
                      {rightPrimaryText}
                    </span>
                    {e1rmChangePct > 0 ? (
                      <span className="text-[11px] font-semibold text-[#0E8A45]">
                        {deltaLabelPrefix} +{e1rmChangePct}%
                      </span>
                    ) : e1rmChangePct < 0 ? (
                      <span className="text-[11px] font-semibold text-[#C2410C]">
                        {deltaLabelPrefix} −{Math.abs(e1rmChangePct)}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#5E6275]">
                        {exType === "duration"
                          ? t.bestHold
                          : exType === "reps_only"
                          ? t.bestSet
                          : t.e1rmFlat}
                      </span>
                    )}
                  </div>
                </div>

                {/* Sets horizontal pills row */}
                <div className="grid auto-cols-fr grid-flow-col gap-[6px]">
                  {ex.sets.map((s, sIdx) => {
                    const w = s.weight_kg ?? 0;
                    const r = s.reps ?? 0;
                    const dur = s.duration_seconds ?? 0;

                    const isTopHighlight =
                      exType === "duration"
                        ? maxDuration > 0 &&
                          dur === maxDuration &&
                          (distinctDurations.size > 1 || e1rmChangePct !== 0)
                        : exType === "reps_only" ||
                          (isOptionalWeightType(exType) && maxWeight === 0)
                        ? maxReps > 0 &&
                          r === maxReps &&
                          (distinctReps.size > 1 || e1rmChangePct !== 0)
                        : maxWeight > 0 &&
                          w === maxWeight &&
                          (hasMultipleDistinctWeights || e1rmChangePct !== 0);

                    const topText =
                      exType === "duration"
                        ? `${dur}${t.sec}`
                        : exType === "reps_only"
                        ? `${r}`
                        : isOptionalWeightType(exType)
                        ? w > 0
                          ? `${formatWeightPrefix(exType)}${w} ${t.kg}`
                          : t.bwShort
                        : `${w} ${t.kg}`;

                    const subText =
                      exType === "duration"
                        ? t.timedLabel
                        : exType === "reps_only"
                        ? t.repsShort
                        : `× ${r}`;

                    return (
                      <div
                        key={sIdx}
                        className={`flex flex-col rounded-[12px] px-[10px] py-[8px] ${
                          isTopHighlight
                            ? "bg-[#E5E7FF]"
                            : "bg-[#ECEEF3]"
                        }`}
                      >
                        <span
                          className={`whitespace-nowrap text-[13px] font-bold ${
                            isTopHighlight
                              ? "text-[#2E3BFF]"
                              : "text-[#0B0D17]"
                          }`}
                        >
                          {topText}
                        </span>
                        <span className="whitespace-nowrap text-[12px] font-normal text-[#5E6275]">
                          {subText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Open in Hevy button */}
        <a
          href={hevyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[52px] w-full items-center justify-center gap-[8px] rounded-[26px] border border-[#B9BDCB] text-[15px] font-semibold text-[#0B0D17] transition hover:bg-white/60"
        >
          <span>{t.openInHevy}</span>
          <ExternalLink className="h-[16px] w-[16px]" />
        </a>
      </div>
    </div>
  );
}
