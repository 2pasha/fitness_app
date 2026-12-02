import { NextRequest, NextResponse } from "next/server";
import { HevyClient } from "@/lib/hevy/client";
import { resolveExerciseTrackingType } from "@/lib/hevy/exercise-types";
import { HevyRoutinePayload } from "@/lib/hevy/types";
import { ProposedWorkoutRoutine } from "@/lib/ai/coach";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const SPOTTER_FOLDER_NAME = "Spotter AI";

function buildDatedRoutineTitle(rawTitle: string, dateLabel?: string): string {
  const cleanedBase = (rawTitle || "Full Body")
    .replace(/^⚡\s*Today's AI Workout\s*[—-]\s*/i, "")
    .replace(
      /\s*[—-]\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}(?:,\s*\d{4})?\s*$/i,
      ""
    )
    .replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/i, "")
    .trim();

  const base = cleanedBase || "Full Body";
  const suffix =
    dateLabel?.trim() ||
    new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  return `${base} — ${suffix}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      workoutPlan: ProposedWorkoutRoutine;
      mode?: "update_ai_routine" | "create_new";
      dateLabel?: string;
    };

    if (
      !body?.workoutPlan ||
      !Array.isArray(body.workoutPlan.exercises) ||
      body.workoutPlan.exercises.length === 0
    ) {
      return NextResponse.json(
        { error: "Workout plan must include at least one exercise." },
        { status: 400 }
      );
    }

    const hevy = new HevyClient();
    const supabase = getSupabaseAdmin();
    const mode = body.mode || "update_ai_routine";

    // 1. Ensure the dedicated "Spotter AI" routine folder exists in Hevy
    const folders = await hevy.getAllRoutineFolders(10).catch(() => []);
    let targetFolder = folders.find(
      (f) => f.title.trim().toLowerCase() === SPOTTER_FOLDER_NAME.toLowerCase()
    );
    if (!targetFolder) {
      targetFolder = await hevy.createRoutineFolder(SPOTTER_FOLDER_NAME);
    }
    const folderId = Number(targetFolder.id);

    // 2. Locate existing routine inside "Spotter AI" folder to replace
    let existingRoutineId: string | null = null;
    if (mode === "update_ai_routine") {
      let preferredRoutineId: string | null = null;
      if (supabase) {
        const { data: settingsRow } = await supabase
          .from("app_settings")
          .select("ai_target_routine_id")
          .eq("id", 1)
          .maybeSingle();

        preferredRoutineId = settingsRow?.ai_target_routine_id || null;
      }

      const liveRoutines = await hevy.getAllRoutines(10).catch(() => []);
      const inFolderMatch = liveRoutines.find(
        (r) =>
          r.id === preferredRoutineId &&
          r.folder_id !== null &&
          r.folder_id !== undefined &&
          Number(r.folder_id) === folderId
      );
      const anyInFolder = liveRoutines.find(
        (r) =>
          r.folder_id !== null &&
          r.folder_id !== undefined &&
          Number(r.folder_id) === folderId
      );

      existingRoutineId = inFolderMatch?.id || anyInFolder?.id || null;
    }

    // 3. Look up template types from Supabase if available so tracking types stay exact
    const templateTypeById = new Map<string, string>();
    if (supabase) {
      const templateIds = body.workoutPlan.exercises.map(
        (ex) => ex.exercise_template_id
      );
      if (templateIds.length > 0) {
        const { data: tplRows } = await supabase
          .from("exercise_templates")
          .select("id, type")
          .in("id", templateIds);
        for (const row of tplRows || []) {
          templateTypeById.set(row.id, row.type);
        }
      }
    }

    const routineTitle = buildDatedRoutineTitle(
      body.workoutPlan.title ||
        body.workoutPlan.baseRoutineTitle ||
        "Full Body",
      body.dateLabel
    );

    const payload: HevyRoutinePayload = {
      routine: {
        title: routineTitle,
        folder_id: folderId,
        notes: (
          body.workoutPlan.notes ||
          "Created by Spotter AI Coach based on your recent workouts."
        ).trim(),
        exercises: body.workoutPlan.exercises.map((ex) => {
          const exType =
            ex.exerciseType ||
            resolveExerciseTrackingType({
              templateType: templateTypeById.get(ex.exercise_template_id),
              title: ex.title,
              sets: ex.sets,
            });

          return {
            exercise_template_id: ex.exercise_template_id,
            superset_id: ex.superset_id ?? null,
            rest_seconds: Math.max(
              0,
              Math.round(Number(ex.rest_seconds || 90))
            ),
            notes: (ex.notes || ex.progression_rationale || "").trim(),
            sets: ex.sets.map((s) => {
              if (exType === "duration") {
                return {
                  type: s.type || "normal",
                  weight_kg: null,
                  reps: null,
                  distance_meters: null,
                  duration_seconds: Math.max(
                    1,
                    Math.round(Number(s.duration_seconds || 30))
                  ),
                };
              }
              if (exType === "reps_only") {
                return {
                  type: s.type || "normal",
                  weight_kg: null,
                  reps: Math.max(1, Math.round(Number(s.reps || 1))),
                  distance_meters: null,
                  duration_seconds: null,
                };
              }
              if (
                exType === "bodyweight_weighted" ||
                exType === "bodyweight_assisted"
              ) {
                const w =
                  s.weight_kg !== null &&
                  s.weight_kg !== undefined &&
                  Number(s.weight_kg) > 0
                    ? Number(s.weight_kg)
                    : null;
                return {
                  type: s.type || "normal",
                  weight_kg: w,
                  reps: Math.max(1, Math.round(Number(s.reps || 1))),
                  distance_meters: null,
                  duration_seconds: null,
                };
              }
              return {
                type: s.type || "normal",
                weight_kg:
                  s.weight_kg !== null && s.weight_kg !== undefined
                    ? Number(s.weight_kg)
                    : null,
                reps:
                  s.reps !== null && s.reps !== undefined
                    ? Math.max(1, Math.round(Number(s.reps)))
                    : null,
                distance_meters: null,
                duration_seconds: null,
              };
            }),
          };
        }),
      },
    };

    let actionTaken: "updated" | "created" = "created";
    let routineId = existingRoutineId;

    if (mode === "update_ai_routine" && existingRoutineId) {
      try {
        await hevy.updateRoutine(existingRoutineId, payload);
        actionTaken = "updated";
      } catch {
        const createdRes = await hevy.createRoutine(payload);
        const routineObj = Array.isArray(createdRes.routine)
          ? createdRes.routine[0]
          : createdRes.routine;
        routineId = routineObj?.id || null;
        actionTaken = "created";
      }
    } else {
      const createdRes = await hevy.createRoutine(payload);
      const routineObj = Array.isArray(createdRes.routine)
        ? createdRes.routine[0]
        : createdRes.routine;
      routineId = routineObj?.id || null;
      actionTaken = "created";
    }

    // Store the routine reference in Supabase if available
    if (supabase && routineId) {
      const nowIso = new Date().toISOString();
      await supabase.from("routines").upsert(
        {
          id: routineId,
          title: payload.routine.title,
          folder_id: folderId,
          notes: payload.routine.notes ?? null,
          is_active_in_split: false,
          is_ai_target_routine: mode === "update_ai_routine",
          hevy_updated_at: nowIso,
          hevy_created_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "id" }
      );

      if (mode === "update_ai_routine") {
        const { error: extSettingsErr } = await supabase
          .from("app_settings")
          .upsert(
            {
              id: 1,
              ai_target_routine_id: routineId,
              ai_target_routine_title: payload.routine.title,
              ai_target_folder_id: folderId,
              updated_at: nowIso,
            },
            { onConflict: "id" }
          );
        if (extSettingsErr) {
          await supabase.from("app_settings").upsert(
            {
              id: 1,
              ai_target_routine_id: routineId,
              ai_target_routine_title: payload.routine.title,
              updated_at: nowIso,
            },
            { onConflict: "id" }
          );
        }
      }
    }

    const totalSets = payload.routine.exercises.reduce(
      (sum, ex) => sum + ex.sets.length,
      0
    );

    const routineUrl = routineId
      ? `https://hevy.com/routine/${routineId}`
      : null;

    return NextResponse.json({
      success: true,
      actionTaken,
      routineId,
      routineUrl,
      folderId,
      folderName: SPOTTER_FOLDER_NAME,
      title: payload.routine.title,
      exercisesCount: payload.routine.exercises.length,
      totalSets,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to create routine in Hevy API";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
