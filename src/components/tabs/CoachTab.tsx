"use client";

import React from "react";
import {
  ArrowUp,
  ExternalLink,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { ProposedWorkoutRoutine } from "@/lib/ai/coach";
import type { DashboardAnalyticsPayload } from "@/lib/analytics/demo-data";
import {
  formatWeightPrefix,
  isOptionalWeightType,
  resolveExerciseTrackingType,
} from "@/lib/hevy/exercise-types";
import {
  cleanExerciseName,
  cleanRoutineTitle,
  getTargetBadgeForExercise,
} from "@/components/home/shared";
import { translateTargetBadge, useI18n } from "@/lib/i18n";

export interface CoachTabProps {
  plan: ProposedWorkoutRoutine | null;
  coachReply: string | null;
  usedGemini: boolean;
  analytics: DashboardAnalyticsPayload | null;
  generatingPlan: boolean;
  sendingToHevy: boolean;
  sendResult: {
    type: "success" | "error";
    message: string;
    routineUrl?: string | null;
    folderName?: string | null;
  } | null;
  promptText: string;
  activeChipId: string | null;
  onPromptTextChange: (val: string) => void;
  onSubmitPrompt: (prompt: string, chipId?: string | null) => void;
  onSendToHevy: () => void;
  onOpenEditPlan: () => void;
}

export function CoachTab({
  plan,
  coachReply,
  usedGemini,
  analytics,
  generatingPlan,
  sendingToHevy,
  sendResult,
  promptText,
  activeChipId,
  onPromptTextChange,
  onSubmitPrompt,
  onSendToHevy,
  onOpenEditPlan,
}: CoachTabProps) {
  const { locale, t } = useI18n();

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = promptText.trim();
    if (!trimmed || generatingPlan) return;
    onSubmitPrompt(trimmed, activeChipId);
  };

  const activeChipLabel =
    t.coachChips.find((c) => c.id === activeChipId)?.label ||
    (usedGemini ? "Gemini AI" : t.coachTagDefault);

  const plannedTitleClean = cleanRoutineTitle(
    plan?.baseRoutineTitle || plan?.title || "Full Body A"
  );
  const plannedDurationMin = plan?.estimatedDurationMinutes || 55;

  const leftColumn = (
    <div className="flex flex-col gap-[10px]">
      {/* Prompt & Quick Constraints Card */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-[14px] rounded-[24px] bg-white p-[18px]"
      >
        <div className="flex flex-col gap-[10px] rounded-[18px] bg-[#ECEEF3] p-[14px]">
          <textarea
            rows={2}
            value={promptText}
            onChange={(e) => onPromptTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                handleSubmit();
              }
            }}
            placeholder={t.coachPlaceholder}
            className="w-full resize-none bg-transparent text-[14px] font-medium leading-relaxed text-[#0B0D17] placeholder:text-[#8A8FA8] focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#5E6275]">
              {t.coachContextHint}
            </span>
            <button
              type="submit"
              disabled={generatingPlan || !promptText.trim()}
              aria-label="Send coaching prompt"
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#2E3BFF] text-white transition hover:opacity-90 active:scale-95 disabled:opacity-50"
            >
              {generatingPlan ? (
                <RefreshCw className="h-[15px] w-[15px] animate-spin" />
              ) : (
                <ArrowUp className="h-[16px] w-[16px]" />
              )}
            </button>
          </div>
        </div>

        {/* Quick constraint chips */}
        <div className="flex flex-wrap gap-[6px]">
          {t.coachChips.map((chip) => {
            const isActive = activeChipId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                disabled={generatingPlan}
                onClick={() => {
                  onPromptTextChange(chip.prompt);
                  onSubmitPrompt(chip.prompt, chip.id);
                }}
                className={`rounded-[15px] px-[10px] py-[7px] text-[12px] transition active:scale-95 disabled:opacity-60 ${
                  isActive
                    ? "bg-[#0B0D17] font-bold text-white"
                    : "bg-[#ECEEF3] font-medium text-[#0B0D17] hover:bg-[#dfe2ea]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </form>

      {/* Coach Reply Card */}
      <div className="flex flex-col gap-[10px] rounded-[24px] bg-[#0B0D17] p-[18px] text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-[6px]">
            <Sparkles className="h-[15px] w-[15px] text-[#B9F2D2]" />
            <span className="text-[13px] font-semibold text-[#B9F2D2]">
              {t.spottersTake}
            </span>
          </div>
          <span className="truncate rounded-[11px] bg-white/10 px-[10px] py-[4px] text-[11px] font-semibold text-white">
            {activeChipLabel}
          </span>
        </div>

        {generatingPlan ? (
          <div className="space-y-2 py-1">
            <div className="h-4 w-full animate-pulse rounded bg-white/15" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-white/15" />
          </div>
        ) : (
          <p className="text-[14px] font-normal leading-relaxed text-white">
            {coachReply || plan?.notes || t.defaultWhyPlanBuilt}
          </p>
        )}
      </div>
    </div>
  );

  const rightColumn = (
    <div className="flex flex-col gap-[14px] rounded-[24px] bg-[#2E3BFF] p-[20px] text-white">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[13px] font-normal text-[#C9CCFF]">
            {t.adjustedPlan}
          </span>
          <h2 className="truncate text-[24px] font-bold leading-tight tracking-[-0.5px] text-white">
            {plannedTitleClean}
          </h2>
        </div>
        <div className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-[10px] py-[6px]">
          <span className="text-[12px] font-semibold text-white">
            ~{plannedDurationMin} {t.min}
          </span>
        </div>
      </div>

      {generatingPlan ? (
        <div className="space-y-2.5 py-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-6 w-full animate-pulse rounded-lg bg-white/15"
            />
          ))}
        </div>
      ) : plan ? (
        <div className="flex flex-col gap-[10px]">
          {plan.exercises.map((ex, i) => {
            const workingSets = ex.sets.filter((s) => s.type !== "warmup");
            const setsToUse = workingSets.length > 0 ? workingSets : ex.sets;
            const count = setsToUse.length;
            const firstSet = setsToUse[0];
            const repReport = analytics?.exerciseReports.find(
              (r) => r.exerciseTemplateId === ex.exercise_template_id
            );
            const exType =
              ex.exerciseType ||
              repReport?.trackingType ||
              resolveExerciseTrackingType({
                title: ex.title,
                sets: ex.sets,
              });

            let summary = "";
            if (exType === "duration") {
              summary = `${count}×${firstSet?.duration_seconds ?? 45}${t.sec}`;
            } else if (exType === "reps_only") {
              summary = `${count}×${firstSet?.reps ?? 10} ${t.repsShort}`;
            } else if (isOptionalWeightType(exType)) {
              const w = firstSet?.weight_kg ?? 0;
              summary =
                w > 0
                  ? `${count}×${firstSet?.reps ?? 10} · ${formatWeightPrefix(exType)}${w} ${t.kg}`
                  : `${count}×${firstSet?.reps ?? 10} · ${t.bwShort}`;
            } else {
              summary = `${count}×${firstSet?.reps ?? 10} · ${firstSet?.weight_kg ?? 0} ${t.kg}`;
            }

            const badge = getTargetBadgeForExercise(
              ex.title,
              ex.progression_rationale,
              ex.priorityBadge,
              repReport?.status
            );

            return (
              <button
                key={`${ex.exercise_template_id}-${i}`}
                type="button"
                onClick={onOpenEditPlan}
                className="flex w-full items-center justify-between gap-2 rounded-xl py-1 text-left transition hover:bg-white/5"
              >
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-white">
                  {cleanExerciseName(ex.title)}
                </span>
                <div className="flex shrink-0 items-center gap-[8px]">
                  <span className="whitespace-nowrap text-[13px] font-normal text-[#C9CCFF]">
                    {summary}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-[9px] px-[8px] py-[3px] text-[10px] font-bold ${
                      badge.tone === "green"
                        ? "bg-[#B9F2D2] text-[#0E6A37]"
                        : badge.tone === "orange"
                        ? "bg-[#FFC6A3] text-[#7A2E06]"
                        : "bg-white/15 text-white"
                    }`}
                  >
                    {translateTargetBadge(badge.label, locale)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {sendResult && (
        <div
          className={`flex flex-col gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
            sendResult.type === "success"
              ? "bg-[#B9F2D2] text-[#0E6A37]"
              : "bg-[#FFE3D2] text-[#B2430A]"
          }`}
        >
          <span>{sendResult.message}</span>
          {sendResult.type === "success" && sendResult.routineUrl && (
            <a
              href={sendResult.routineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 rounded-full bg-[#0E6A37] px-3 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
            >
              <span>{t.openRoutineInHevy}</span>
              <ExternalLink className="h-[11px] w-[11px]" />
            </a>
          )}
        </div>
      )}

      <div className="flex items-center gap-[8px] pt-[4px]">
        <button
          type="button"
          onClick={onSendToHevy}
          disabled={sendingToHevy || !plan || generatingPlan}
          className="flex h-[50px] flex-1 items-center justify-center gap-[8px] rounded-[25px] bg-white text-[16px] font-bold text-[#2E3BFF] transition hover:bg-white/95 active:scale-[0.99] disabled:opacity-60"
        >
          <span>{sendingToHevy ? t.sending : t.sendToHevy}</span>
          <Send className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={onOpenEditPlan}
          aria-label={t.editPlan}
          className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[25px] border border-white/35 text-white transition hover:bg-white/10"
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-[12px] lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-[20px]">
      {leftColumn}
      {rightColumn}
    </div>
  );
}
