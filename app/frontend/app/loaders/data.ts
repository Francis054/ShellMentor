/* Page loaders. Each returns what its page needs for first paint; optional
 * pieces ("the latest digest", "the current lab") resolve to null on 404. */
import type { LoaderFunctionArgs } from "react-router";
import { api, getOrNull } from "@/src/api/client";
import type {
  MissionDetail,
  ClassLearner,
  Digest,
  Finding,
  IntelItem,
  LabInstance,
  LabTemplate,
  Lesson,
  LlmStatus,
  ModuleSlug,
  Progress,
  Scenario,
  ScenarioKind,
  ScenarioSummary,
  Submission,
  Track,
  TrackDetail,
  RecommendedLesson,
} from "@/src/api/types";
import { requireInstructor } from "./auth";

type Args = LoaderFunctionArgs;

const currentLab = (signal?: AbortSignal) =>
  getOrNull<LabInstance>("/api/labs/instances/current/", signal);

/** Every track of a module, with its lessons. A failure here leaves the page up. */
export async function moduleTracks(
  module: ModuleSlug,
  signal?: AbortSignal,
): Promise<TrackDetail[]> {
  try {
    const tracks = await api.get<Track[]>("/api/learning/tracks/", signal);
    const mine = tracks.filter((t) => t.module === module);
    return await Promise.all(
      mine.map((t) =>
        api.get<TrackDetail>(
          `/api/learning/tracks/${encodeURIComponent(t.slug)}/`,
          signal,
        ),
      ),
    );
  } catch {
    return [];
  }
}

export async function dashboardLoader({ request }: Args) {
  const { signal } = request;
  const [progress, digest, lab, plan] = await Promise.all([
    api.get<Progress>("/api/learning/progress/", signal).catch(() => null),
    getOrNull<Digest>("/api/intel/digest/latest/", signal).catch(() => null),
    currentLab(signal).catch(() => null),
    api
      .get<{ recommended: RecommendedLesson[] }>(
        "/api/learning/plan/prompt/",
        signal,
      )
      .catch(() => null),
  ]);
  return { progress, digest, lab, recommended: plan?.recommended ?? [] };
}

export async function learnLoader({ request }: Args) {
  const tracks = await api.get<Track[]>(
    "/api/learning/tracks/",
    request.signal,
  );
  const details = await Promise.all(
    tracks.map((t) =>
      api.get<TrackDetail>(
        `/api/learning/tracks/${encodeURIComponent(t.slug)}/`,
        request.signal,
      ),
    ),
  );
  return { tracks: details };
}

export async function lessonLoader({ request, params }: Args) {
  const slug = params.lesson ?? "";
  const lesson = await api.get<Lesson>(
    `/api/learning/lessons/${encodeURIComponent(slug)}/`,
    request.signal,
  );
  const track = await api
    .get<TrackDetail>(
      `/api/learning/tracks/${encodeURIComponent(lesson.track)}/`,
      request.signal,
    )
    .catch(() => null);
  return { lesson, track };
}

export async function progressLoader({ request }: Args) {
  const [progress, submissions] = await Promise.all([
    api.get<Progress>("/api/learning/progress/", request.signal),
    api
      .get<Submission[]>("/api/practice/submissions/", request.signal)
      .catch(() => [] as Submission[]),
  ]);
  return { progress, submissions };
}

export async function findingsLoader({ request }: Args) {
  const lab = await currentLab(request.signal);
  const findings = lab
    ? await api.get<Finding[]>(
        `/api/labs/instances/${lab.id}/findings/`,
        request.signal,
      )
    : [];
  return { lab, findings };
}

export async function scopeLoader({ request }: Args) {
  const [lab, templates] = await Promise.all([
    currentLab(request.signal),
    api
      .get<LabTemplate[]>("/api/labs/templates/", request.signal)
      .catch(() => [] as LabTemplate[]),
  ]);
  return { lab, templates };
}

export async function pentestLoader({ request }: Args) {
  const { signal } = request;
  const [templates, lab, tracks] = await Promise.all([
    api.get<LabTemplate[]>("/api/labs/templates/", signal),
    currentLab(signal),
    moduleTracks("pentest", signal),
  ]);
  return { templates, lab, tracks };
}

async function practiceModule(kind: ScenarioKind, signal: AbortSignal) {
  const [scenarios, tracks] = await Promise.all([
    api.get<ScenarioSummary[]>(`/api/practice/scenarios/?kind=${kind}`, signal),
    moduleTracks(kind, signal),
  ]);
  return { scenarios, tracks };
}

export const socLoader = ({ request }: Args) =>
  practiceModule("soc", request.signal);
export const grcLoader = ({ request }: Args) =>
  practiceModule("grc", request.signal);

export async function intelLoader({ request }: Args) {
  const { signal } = request;
  const [items, digest, tracks] = await Promise.all([
    api.get<IntelItem[]>("/api/intel/items/", signal),
    getOrNull<Digest>("/api/intel/digest/latest/", signal),
    moduleTracks("intel", signal),
  ]);
  return { items, digest, tracks };
}

export const forensicsLoader = async ({ request }: Args) => ({
  tracks: await moduleTracks("forensics", request.signal),
});
export const devsecopsLoader = async ({ request }: Args) => ({
  tracks: await moduleTracks("devsecops", request.signal),
});

export async function missionLoader({ request, params }: Args) {
  const slug = encodeURIComponent(params.slug ?? "");
  const [mission, lab] = await Promise.all([
    api.get<MissionDetail>(`/api/labs/missions/${slug}/`, request.signal),
    currentLab(request.signal).catch(() => null),
  ]);
  return { mission, lab };
}

export async function scenarioLoader({ request, params }: Args) {
  const scenario = await api.get<Scenario>(
    `/api/practice/scenarios/${encodeURIComponent(params.slug ?? "")}/`,
    request.signal,
  );
  return { scenario };
}

export async function settingsLoader({ request }: Args) {
  await requireInstructor(request);
  const status = await api.get<LlmStatus>("/api/llm/status/", request.signal);
  return { status };
}

export async function classLoader({ request }: Args) {
  await requireInstructor(request);
  const learners = await api.get<ClassLearner[]>(
    "/api/learning/class/",
    request.signal,
  );
  return { learners };
}
