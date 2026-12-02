export type ExerciseTrackingType =
  | "weight_reps"
  | "reps_only"
  | "bodyweight_weighted"
  | "bodyweight_assisted"
  | "duration";

export function normalizeHevyExerciseType(
  raw?: string | null
): ExerciseTrackingType | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (
    val === "duration" ||
    val === "distance_duration" ||
    val === "weight_duration"
  ) {
    return "duration";
  }
  if (val === "reps_only" || val === "bodyweight_reps") {
    return "reps_only";
  }
  if (val === "bodyweight_weighted") {
    return "bodyweight_weighted";
  }
  if (val === "bodyweight_assisted" || val === "bodyweight_assisted_reps") {
    return "bodyweight_assisted";
  }
  if (val === "weight_reps" || val === "short_distance_weight") {
    return "weight_reps";
  }
  return null;
}

const TIMED_TITLE_REGEX =
  /\b(plank|side\s*plank|hollow\s*hold|wall\s*sit|dead\s*hang|l[\s-]?sit|isometric|superman\s*hold|farmer'?s\s*walk)\b/i;
const ASSISTED_TITLE_REGEX = /\bassisted\b/i;
const WEIGHTED_BW_TITLE_REGEX =
  /\bweighted\b.*\b(pull[\s-]?up|chin[\s-]?up|dip|dips|push[\s-]?up|muscle[\s-]?up)\b/i;
const REPS_ONLY_TITLE_REGEX =
  /\b(pull[\s-]?up|chin[\s-]?up|dip|dips|push[\s-]?up|muscle[\s-]?up|crunch|sit[\s-]?up|leg\s*raise|knee\s*raise|hanging\s*(leg|knee)|v[\s-]?up|burpee|pistol\s*squat|inverted\s*row|bodyweight)\b/i;

export function inferTrackingTypeFromTitle(
  title?: string
): ExerciseTrackingType | null {
  if (!title) return null;
  const t = title.trim();
  if (!t) return null;

  if (TIMED_TITLE_REGEX.test(t)) return "duration";
  if (ASSISTED_TITLE_REGEX.test(t)) return "bodyweight_assisted";
  if (WEIGHTED_BW_TITLE_REGEX.test(t)) return "bodyweight_weighted";
  if (REPS_ONLY_TITLE_REGEX.test(t)) return "reps_only";
  return null;
}

export interface TrackingTypeSetSample {
  weight_kg?: number | null;
  reps?: number | null;
  duration_seconds?: number | null;
  type?: string;
}

export function resolveExerciseTrackingType(opts: {
  templateType?: string | null;
  title?: string;
  sets?: TrackingTypeSetSample[];
}): ExerciseTrackingType {
  const normalized = normalizeHevyExerciseType(opts.templateType);
  if (
    normalized === "duration" ||
    normalized === "reps_only" ||
    normalized === "bodyweight_weighted" ||
    normalized === "bodyweight_assisted"
  ) {
    return normalized;
  }

  const allSets = opts.sets || [];
  const workingSets = allSets.filter((s) => s.type !== "warmup");
  const sampleSets = workingSets.length > 0 ? workingSets : allSets;

  if (sampleSets.length > 0) {
    const hasDurationOnly = sampleSets.some(
      (s) => Number(s.duration_seconds || 0) > 0 && Number(s.reps || 0) === 0
    );
    if (hasDurationOnly) {
      return "duration";
    }

    const allZeroOrNullWeight = sampleSets.every(
      (s) =>
        s.weight_kg === null ||
        s.weight_kg === undefined ||
        Number(s.weight_kg) === 0
    );
    const hasAnyReps = sampleSets.some((s) => Number(s.reps || 0) > 0);
    if (allZeroOrNullWeight && hasAnyReps) {
      const titleGuess = inferTrackingTypeFromTitle(opts.title);
      if (
        titleGuess === "reps_only" ||
        titleGuess === "bodyweight_assisted" ||
        titleGuess === "bodyweight_weighted"
      ) {
        return titleGuess;
      }
    }
  }

  if (!normalized) {
    const titleGuess = inferTrackingTypeFromTitle(opts.title);
    if (titleGuess) return titleGuess;
  }

  return "weight_reps";
}

export function isDurationType(t: ExerciseTrackingType): boolean {
  return t === "duration";
}

export function isRepsOnlyType(t: ExerciseTrackingType): boolean {
  return t === "reps_only";
}

export function isOptionalWeightType(t: ExerciseTrackingType): boolean {
  return t === "bodyweight_weighted" || t === "bodyweight_assisted";
}

export function hasWeightInput(t: ExerciseTrackingType): boolean {
  return (
    t === "weight_reps" ||
    t === "bodyweight_weighted" ||
    t === "bodyweight_assisted"
  );
}

export function formatWeightPrefix(t: ExerciseTrackingType): string {
  if (t === "bodyweight_weighted") return "+";
  if (t === "bodyweight_assisted") return "-";
  return "";
}

export function formatDurationSec(
  seconds: number | null | undefined,
  locale: "en" | "uk" = "en"
): string {
  const sec = Math.max(0, Math.round(Number(seconds || 0)));
  return locale === "uk" ? `${sec} с` : `${sec}s`;
}

export function formatTopSetSummary(
  set:
    | {
        weight_kg?: number | null;
        reps?: number | null;
        duration_seconds?: number | null;
        rpe?: number | null;
      }
    | undefined,
  trackingType: ExerciseTrackingType,
  locale: "en" | "uk" = "en"
): string {
  if (!set) return "No working sets";
  const rpeSuffix = set.rpe ? ` @ RPE ${set.rpe}` : "";

  if (trackingType === "duration") {
    return `${formatDurationSec(set.duration_seconds, locale)}${rpeSuffix}`;
  }

  const reps = set.reps ?? 0;
  const repsLabel = locale === "uk" ? `${reps} повт.` : `${reps} reps`;

  if (trackingType === "reps_only") {
    return `${repsLabel}${rpeSuffix}`;
  }

  const w = Number(set.weight_kg ?? 0);
  if (
    (trackingType === "bodyweight_weighted" ||
      trackingType === "bodyweight_assisted") &&
    w === 0
  ) {
    const bwLabel = locale === "uk" ? "Власна" : "BW";
    return `${bwLabel} × ${reps}${rpeSuffix}`;
  }

  const prefix = formatWeightPrefix(trackingType);
  const kgUnit = locale === "uk" ? "кг" : "kg";
  return `${prefix}${w} ${kgUnit} × ${reps}${rpeSuffix}`;
}
