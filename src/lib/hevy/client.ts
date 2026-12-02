import { getRuntimeConfig } from "@/lib/config";
import {
  HevyExerciseTemplate,
  HevyRoutine,
  HevyRoutineFolder,
  HevyRoutinePayload,
  HevyWebhookSubscription,
  HevyWorkout,
  HevyWorkoutEvent,
} from "./types";

const HEVY_BASE_URL = "https://api.hevyapp.com";

export class HevyClient {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || getRuntimeConfig().hevyApiKey;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    if (!this.apiKey) {
      throw new Error(
        "Missing Hevy API Key. Please add HEVY_API_KEY in Settings or .env.local."
      );
    }

    const url = `${HEVY_BASE_URL}${endpoint}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        "api-key": this.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `Hevy API error (${res.status} ${res.statusText}) on ${endpoint}: ${errText}`
      );
    }

    if (res.status === 204) {
      return {} as T;
    }

    const text = await res.text();
    if (!text) {
      return {} as T;
    }

    return JSON.parse(text) as T;
  }

  async getWorkoutsCount(): Promise<number> {
    const data = await this.request<{ workout_count: number }>(
      "/v1/workouts/count"
    );
    return data.workout_count ?? 0;
  }

  async getWorkoutsPage(
    page = 1,
    pageSize = 10
  ): Promise<{ page: number; page_count: number; workouts: HevyWorkout[] }> {
    return this.request(
      `/v1/workouts?page=${page}&pageSize=${Math.min(pageSize, 10)}`
    );
  }

  async getWorkoutById(workoutId: string): Promise<HevyWorkout> {
    const data = await this.request<{ workout?: HevyWorkout } | HevyWorkout>(
      `/v1/workouts/${encodeURIComponent(workoutId)}`
    );
    if (
      data &&
      typeof data === "object" &&
      "workout" in data &&
      data.workout
    ) {
      return data.workout;
    }
    return data as HevyWorkout;
  }

  async getAllWorkouts(maxPages = 15): Promise<HevyWorkout[]> {
    const workouts: HevyWorkout[] = [];
    let page = 1;
    let pageCount = 1;

    while (page <= pageCount && page <= maxPages) {
      const res = await this.getWorkoutsPage(page, 10);
      workouts.push(...(res.workouts || []));
      pageCount = res.page_count || 1;
      page++;
    }

    return workouts;
  }

  async getWorkoutEvents(
    sinceIso: string,
    page = 1,
    pageSize = 10
  ): Promise<{
    page: number;
    page_count: number;
    events: HevyWorkoutEvent[];
  }> {
    const encodedSince = encodeURIComponent(sinceIso);
    return this.request(
      `/v1/workouts/events?page=${page}&pageSize=${Math.min(
        pageSize,
        10
      )}&since=${encodedSince}`
    );
  }

  async getRoutinesPage(
    page = 1,
    pageSize = 10
  ): Promise<{ page: number; page_count: number; routines: HevyRoutine[] }> {
    return this.request(
      `/v1/routines?page=${page}&pageSize=${Math.min(pageSize, 10)}`
    );
  }

  async getAllRoutines(maxPages = 10): Promise<HevyRoutine[]> {
    const routines: HevyRoutine[] = [];
    let page = 1;
    let pageCount = 1;

    while (page <= pageCount && page <= maxPages) {
      const res = await this.getRoutinesPage(page, 10);
      routines.push(...(res.routines || []));
      pageCount = res.page_count || 1;
      page++;
    }

    return routines;
  }

  async getRoutineFoldersPage(
    page = 1,
    pageSize = 10
  ): Promise<{
    page: number;
    page_count: number;
    routine_folders: HevyRoutineFolder[];
  }> {
    return this.request(
      `/v1/routine_folders?page=${page}&pageSize=${Math.min(pageSize, 10)}`
    );
  }

  async getAllRoutineFolders(maxPages = 10): Promise<HevyRoutineFolder[]> {
    const folders: HevyRoutineFolder[] = [];
    let page = 1;
    let pageCount = 1;

    while (page <= pageCount && page <= maxPages) {
      const res = await this.getRoutineFoldersPage(page, 10);
      folders.push(...(res.routine_folders || []));
      pageCount = res.page_count || 1;
      page++;
    }

    return folders;
  }

  async createRoutineFolder(title: string): Promise<HevyRoutineFolder> {
    const res = await this.request<{
      routine_folder?: HevyRoutineFolder | HevyRoutineFolder[];
    }>("/v1/routine_folders", {
      method: "POST",
      body: JSON.stringify({ routine_folder: { title } }),
    });

    const folderObj = Array.isArray(res.routine_folder)
      ? res.routine_folder[0]
      : res.routine_folder;

    if (!folderObj || folderObj.id === undefined || folderObj.id === null) {
      throw new Error("Hevy API did not return a created routine_folder id");
    }

    return {
      ...folderObj,
      id: Number(folderObj.id),
      index: Number(folderObj.index ?? 0),
    };
  }

  async getExerciseTemplatesPage(
    page = 1,
    pageSize = 100
  ): Promise<{
    page: number;
    page_count: number;
    exercise_templates: HevyExerciseTemplate[];
  }> {
    return this.request(
      `/v1/exercise_templates?page=${page}&pageSize=${Math.min(pageSize, 100)}`
    );
  }

  async getExerciseTemplateById(
    templateId: string
  ): Promise<HevyExerciseTemplate | null> {
    try {
      const res = await this.request<
        { exercise_template?: HevyExerciseTemplate } | HevyExerciseTemplate
      >(`/v1/exercise_templates/${encodeURIComponent(templateId)}`);
      if (
        res &&
        typeof res === "object" &&
        "exercise_template" in res &&
        res.exercise_template
      ) {
        return res.exercise_template;
      }
      return res as HevyExerciseTemplate;
    } catch {
      return null;
    }
  }

  async getAllExerciseTemplates(
    maxPages = 10
  ): Promise<HevyExerciseTemplate[]> {
    const templates: HevyExerciseTemplate[] = [];
    let page = 1;
    let pageCount = 1;

    while (page <= pageCount && page <= maxPages) {
      const res = await this.getExerciseTemplatesPage(page, 100);
      templates.push(...(res.exercise_templates || []));
      pageCount = res.page_count || 1;
      page++;
    }

    return templates;
  }

  async createRoutine(
    payload: HevyRoutinePayload
  ): Promise<{ routine: HevyRoutine[] | HevyRoutine }> {
    return this.request("/v1/routines", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async updateRoutine(
    routineId: string,
    payload: HevyRoutinePayload
  ): Promise<{ routine: HevyRoutine[] | HevyRoutine }> {
    // Note: PUT /v1/routines/{routineId} does not accept folder_id
    const { folder_id: _ignored, ...routineWithoutFolder } = payload.routine;
    return this.request(`/v1/routines/${routineId}`, {
      method: "PUT",
      body: JSON.stringify({ routine: routineWithoutFolder }),
    });
  }

  async getWebhookSubscription(): Promise<HevyWebhookSubscription | null> {
    try {
      type RawWebhookSub = {
        url?: string;
        auth_token?: string | null;
        authToken?: string | null;
        authHeader?: string | null;
      };
      const res = await this.request<
        { webhook?: RawWebhookSub } | RawWebhookSub
      >("/v1/webhook-subscription");

      const sub =
        res && typeof res === "object" && "webhook" in res && res.webhook
          ? res.webhook
          : (res as RawWebhookSub);

      if (!sub || !sub.url) return null;
      return {
        url: sub.url,
        authHeader: sub.auth_token ?? sub.authToken ?? sub.authHeader ?? null,
      };
    } catch (err) {
      if (err instanceof Error && err.message.includes("(404")) {
        return null;
      }
      throw err;
    }
  }

  async createWebhookSubscription(
    url: string,
    authToken?: string
  ): Promise<HevyWebhookSubscription> {
    type RawWebhookSub = {
      url?: string;
      auth_token?: string | null;
      authToken?: string | null;
      authHeader?: string | null;
    };

    const payload = {
      url,
      ...(authToken ? { authToken } : {}),
    };

    let res: { webhook?: RawWebhookSub } | RawWebhookSub;

    try {
      res = await this.request("/v1/webhook-subscription", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof Error && err.message.includes("(400")) {
        res = await this.request("/v1/webhook-subscription", {
          method: "POST",
          body: JSON.stringify({ webhook: payload }),
        });
      } else {
        throw err;
      }
    }

    const sub =
      res && typeof res === "object" && "webhook" in res && res.webhook
        ? res.webhook
        : (res as RawWebhookSub);

    return {
      url: sub?.url || url,
      authHeader:
        sub?.auth_token ?? sub?.authToken ?? sub?.authHeader ?? (authToken || null),
    };
  }

  async deleteWebhookSubscription(): Promise<void> {
    await this.request("/v1/webhook-subscription", {
      method: "DELETE",
    });
  }
}
