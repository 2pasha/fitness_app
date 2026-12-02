"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Search,
  X,
} from "lucide-react";
import type { DetailedWorkoutView } from "@/app/api/hevy/workouts/route";
import { cleanRoutineTitle } from "@/components/home/shared";
import {
  capitalizeFirst,
  getDateLocale,
  useI18n,
  WEEKDAY_LETTERS,
} from "@/lib/i18n";

export interface WorkoutsTabProps {
  workouts: DetailedWorkoutView[];
  totalWorkoutsInDb: number;
  loading: boolean;
  onSelectWorkout: (workoutId: string) => void;
}

function toLocalDateIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

function countWorkoutPrs(w: DetailedWorkoutView): number {
  let count = 0;
  for (const ex of w.exercises) {
    for (const s of ex.sets) {
      if (s.is_pr) count++;
    }
  }
  return count;
}

export function WorkoutsTab({
  workouts,
  loading,
  onSelectWorkout,
}: WorkoutsTabProps) {
  const { locale, t } = useI18n();
  const dateLocale = getDateLocale(locale);
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toLocalDateIso(today), [today]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [routineFilter, setRoutineFilter] = useState<string>("__all__");

  const isCurrentMonth =
    viewMonth.getFullYear() === today.getFullYear() &&
    viewMonth.getMonth() === today.getMonth();

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      const currentMonthStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      );
      return next.getTime() > currentMonthStart.getTime() ? prev : next;
    });
  };

  // Map YYYY-MM-DD -> workout on that day (latest if multiple)
  const workoutsByDate = useMemo(() => {
    const map = new Map<string, DetailedWorkoutView>();
    for (const w of workouts) {
      const key = w.start_time.slice(0, 10);
      if (!map.has(key)) map.set(key, w);
    }
    return map;
  }, [workouts]);

  // Build calendar grid & monthly stats for viewMonth
  const calendarData = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{
      day: number | null;
      dateIso: string;
      isToday: boolean;
      workout: DetailedWorkoutView | null;
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateIso: `empty-pre-${i}`, isToday: false, workout: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateIso = `${year}-${String(month + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      cells.push({
        day: d,
        dateIso,
        isToday: dateIso === todayIso,
        workout: workoutsByDate.get(dateIso) || null,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({
        day: null,
        dateIso: `empty-post-${cells.length}`,
        isToday: false,
        workout: null,
      });
    }

    const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const monthWorkouts = workouts.filter((w) =>
      w.start_time.startsWith(monthPrefix)
    );
    const totalSeconds = monthWorkouts.reduce(
      (sum, w) => sum + (w.duration_seconds || 0),
      0
    );
    const totalVolumeKg = monthWorkouts.reduce(
      (sum, w) => sum + (w.total_volume_kg || 0),
      0
    );
    const totalPrs = monthWorkouts.reduce(
      (sum, w) => sum + countWorkoutPrs(w),
      0
    );

    return {
      cells,
      monthTitle: capitalizeFirst(
        viewMonth.toLocaleDateString(dateLocale, {
          month: "long",
          year: "numeric",
        })
      ),
      sessionCount: monthWorkouts.length,
      hours: Math.floor(totalSeconds / 3600),
      minutes: Math.round((totalSeconds % 3600) / 60),
      tonnes: (totalVolumeKg / 1000).toFixed(1),
      totalPrs,
    };
  }, [viewMonth, todayIso, workoutsByDate, workouts, dateLocale]);

  // Unique routine filter pills
  const routineNames = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const w of workouts) {
      const clean = cleanRoutineTitle(w.title);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [workouts]);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workouts.filter((w) => {
      if (
        routineFilter !== "__all__" &&
        cleanRoutineTitle(w.title) !== routineFilter
      ) {
        return false;
      }
      if (!q) return true;
      if (w.title.toLowerCase().includes(q)) return true;
      return w.exercises.some((ex) => ex.title.toLowerCase().includes(q));
    });
  }, [workouts, routineFilter, searchQuery]);

  // Group filtered workouts by YYYY-MM
  const groupedByMonth = useMemo(() => {
    const groups: Array<{
      key: string;
      label: string;
      items: DetailedWorkoutView[];
    }> = [];
    const indexByKey = new Map<string, number>();

    for (const w of filteredWorkouts) {
      const d = new Date(w.start_time);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const existingIdx = indexByKey.get(key);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(w);
      } else {
        const label = d
          .toLocaleDateString(dateLocale, {
            month: "long",
            year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
          })
          .toUpperCase();
        indexByKey.set(key, groups.length);
        groups.push({ key, label, items: [w] });
      }
    }
    return groups;
  }, [filteredWorkouts, dateLocale, today]);

  const weekdayLetters = WEEKDAY_LETTERS[locale];

  const calendarCard = (
    <div className="flex flex-col gap-[14px] rounded-[24px] bg-white p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-[8px]">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-[#ECEEF3] text-[#0B0D17] transition hover:bg-[#dfe2ea] active:scale-95"
          >
            <ChevronLeft className="h-[15px] w-[15px]" />
          </button>
          <span className="truncate text-[17px] font-semibold text-[#0B0D17]">
            {calendarData.monthTitle}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={isCurrentMonth}
            aria-label="Next month"
            className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-[#ECEEF3] text-[#0B0D17] transition hover:bg-[#dfe2ea] active:scale-95 disabled:text-[#8A8FA8] disabled:opacity-60"
          >
            <ChevronRight className="h-[15px] w-[15px]" />
          </button>
        </div>

        <span className="shrink-0 whitespace-nowrap rounded-[12px] bg-[#B9F2D2] px-[10px] py-[5px] text-[11px] font-bold text-[#0E6A37]">
          {t.sessionsBadge(calendarData.sessionCount)}
        </span>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 place-items-center gap-y-1">
        {weekdayLetters.map((letter, idx) => (
          <span
            key={idx}
            className="flex h-[18px] w-[34px] items-center justify-center text-[11px] font-semibold text-[#8E8E93]"
          >
            {letter}
          </span>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 place-items-center gap-y-[6px]">
        {calendarData.cells.map((cell) => {
          if (cell.day === null) {
            return <div key={cell.dateIso} className="h-[34px] w-[34px]" />;
          }
          const hasWorkout = Boolean(cell.workout);
          return (
            <button
              key={cell.dateIso}
              type="button"
              disabled={!hasWorkout}
              onClick={() => {
                if (cell.workout) onSelectWorkout(cell.workout.id);
              }}
              className={`flex h-[34px] w-[34px] items-center justify-center rounded-full text-[13px] transition ${
                cell.isToday
                  ? hasWorkout
                    ? "bg-[#0B0D17] font-semibold text-white ring-2 ring-[#30C15A] ring-offset-1"
                    : "bg-[#0B0D17] font-semibold text-white"
                  : hasWorkout
                  ? "border-2 border-[#30C15A] font-semibold text-[#0B0D17] hover:bg-[#B9F2D2]/30 active:scale-95"
                  : "cursor-default font-medium text-[#5E6275]"
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      {/* Monthly stat strip */}
      <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#ECEEF3] px-[12px] py-[10px]">
        <span className="truncate text-[12px] font-semibold text-[#0B0D17]">
          {t.sessionsBadge(calendarData.sessionCount)} ·{" "}
          {calendarData.hours > 0
            ? `${calendarData.hours}h ${calendarData.minutes}m`
            : `${calendarData.minutes} ${t.min}`}{" "}
          · {calendarData.tonnes} {t.t} {t.movedSuffix}
        </span>
        <span className="shrink-0 whitespace-nowrap text-[12px] font-bold text-[#0E6A37]">
          {t.prsCount(calendarData.totalPrs)}
        </span>
      </div>
    </div>
  );

  const feedSection = (
    <div className="flex flex-col gap-[10px]">
      {/* Search bar */}
      <div className="flex items-center gap-[10px] rounded-[18px] bg-white px-[16px] py-[12px]">
        <Search className="h-[17px] w-[17px] shrink-0 text-[#8A8FA8]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchWorkoutsPlaceholder}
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

      {/* Routine filter chips */}
      <div className="flex items-center gap-[8px] overflow-x-auto py-[2px] no-scrollbar">
        <button
          type="button"
          onClick={() => setRoutineFilter("__all__")}
          className={`shrink-0 whitespace-nowrap rounded-[16px] px-[12px] py-[8px] text-[12px] transition ${
            routineFilter === "__all__"
              ? "bg-[#0B0D17] font-bold text-white"
              : "bg-white font-medium text-[#5E6275] hover:text-[#0B0D17]"
          }`}
        >
          {t.allFilter}
        </button>
        {routineNames.map((name) => {
          const active = routineFilter === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => setRoutineFilter(active ? "__all__" : name)}
              className={`shrink-0 whitespace-nowrap rounded-[16px] px-[12px] py-[8px] text-[12px] transition ${
                active
                  ? "bg-[#0B0D17] font-bold text-white"
                  : "bg-white font-medium text-[#5E6275] hover:text-[#0B0D17]"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>

      {/* Feed */}
      {loading && workouts.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[74px] w-full animate-pulse rounded-[22px] bg-white"
            />
          ))}
        </div>
      ) : groupedByMonth.length === 0 ? (
        <div className="rounded-[22px] bg-white p-[24px] text-center text-[14px] text-[#5E6275]">
          {t.noMatchingWorkouts}
        </div>
      ) : (
        groupedByMonth.map((group) => (
          <div key={group.key} className="flex flex-col gap-[8px]">
            <div className="flex items-center justify-between px-[4px] pt-[6px] pb-[2px]">
              <span className="text-[11px] font-bold tracking-wide text-[#5E6275]">
                {group.label}
              </span>
              <span className="text-[11px] font-medium text-[#8E8E93]">
                {t.workoutsCount(group.items.length)}
              </span>
            </div>

            {group.items.map((w) => {
              const prs = countWorkoutPrs(w);
              const d = new Date(w.start_time);
              const dayStr = d.toLocaleDateString(dateLocale, {
                weekday: "short",
                month: "short",
                day: "numeric",
              });
              const mins = Math.round((w.duration_seconds || 0) / 60);
              const tonnes = (w.total_volume_kg / 1000).toFixed(1);

              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWorkout(w.id)}
                  className="flex w-full items-center gap-[12px] rounded-[22px] bg-white px-[16px] py-[14px] text-left transition hover:shadow-xs active:scale-[0.99]"
                >
                  <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[13px] bg-[#ECEEF3] text-[#0B0D17]">
                    <Dumbbell className="h-[19px] w-[19px]" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    <div className="flex items-center gap-[6px]">
                      <span className="truncate text-[15px] font-semibold text-[#0B0D17]">
                        {w.title} · {dayStr}
                      </span>
                      {prs > 0 && (
                        <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-[#B9F2D2] px-[6px] py-[2px] text-[10px] font-bold text-[#0E6A37]">
                          {t.prBadge(prs)}
                        </span>
                      )}
                    </div>
                    <span className="truncate text-[13px] font-normal text-[#5E6275]">
                      {mins} {t.min} · {t.setsCount(w.total_working_sets)} ·{" "}
                      {tonnes} {t.t}
                    </span>
                  </div>
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#5E6275]" />
                </button>
              );
            })}
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-[12px] lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-[20px]">
      <div className="lg:order-2">{calendarCard}</div>
      <div className="min-w-0 lg:order-1">{feedSection}</div>
    </div>
  );
}
