export type GenerationLimitsEnv = Record<string, string | undefined> & {
  MAX_RUNNING_GENERATIONS?: string;
  STUCK_GENERATION_MINUTES?: string;
};

export const DEFAULT_MAX_RUNNING_GENERATIONS = 3;
const MIN_MAX_RUNNING_GENERATIONS = 1;
const MAX_MAX_RUNNING_GENERATIONS = 50;
export const DEFAULT_STUCK_GENERATION_MINUTES = 30;
const MIN_STUCK_GENERATION_MINUTES = 1;
const MAX_STUCK_GENERATION_MINUTES = 24 * 60;

export function maxRunningGenerations(env: GenerationLimitsEnv = process.env) {
  const raw = env.MAX_RUNNING_GENERATIONS?.trim();
  if (!raw) return DEFAULT_MAX_RUNNING_GENERATIONS;

  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return DEFAULT_MAX_RUNNING_GENERATIONS;
  if (parsed < MIN_MAX_RUNNING_GENERATIONS) return MIN_MAX_RUNNING_GENERATIONS;
  if (parsed > MAX_MAX_RUNNING_GENERATIONS) return MAX_MAX_RUNNING_GENERATIONS;
  return parsed;
}

export function maxRunningGenerationStaleMinutes(
  env: GenerationLimitsEnv = process.env
) {
  const raw = env.STUCK_GENERATION_MINUTES?.trim();
  if (!raw) return DEFAULT_STUCK_GENERATION_MINUTES;

  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return DEFAULT_STUCK_GENERATION_MINUTES;
  if (parsed < MIN_STUCK_GENERATION_MINUTES) return MIN_STUCK_GENERATION_MINUTES;
  if (parsed > MAX_STUCK_GENERATION_MINUTES) return MAX_STUCK_GENERATION_MINUTES;
  return parsed;
}

export function generationCapacityExceeded(
  runningCount: number,
  env: GenerationLimitsEnv = process.env
) {
  const limit = maxRunningGenerations(env);
  return runningCount >= limit;
}

export function generationStaleCutoffTimestamp(
  env: GenerationLimitsEnv = process.env,
  now: Date = new Date()
) {
  const staleMinutes = maxRunningGenerationStaleMinutes(env);
  return new Date(now.getTime() - staleMinutes * 60_000);
}
