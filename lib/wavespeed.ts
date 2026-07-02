// WaveSpeedAI API client (v3).
// Docs:
//   - Image: https://wavespeed.ai/docs/generate-image
//   - Video: https://wavespeed.ai/docs/create-video-from-image
//   - Result: https://wavespeed.ai/docs/get-result
import { PublicError } from "./public-error";
import { createHash } from "node:crypto";

export type WavespeedJobType = "image" | "video";

export interface WavespeedJob {
  id: string;
  type: WavespeedJobType;
  status: "pending" | "running" | "done" | "failed";
  outputUrl?: string;
  error?: string;
  costUsd?: number;
}

type PredictionResponse = {
  code: number;
  message: string;
  data: {
    id: string;
    status: "created" | "processing" | "completed" | "failed";
    outputs?: string[];
    error?: string;
    urls?: { get: string };
  };
};

function sanitizeSeed(seed: number | undefined, fallback: string) {
  if (typeof seed === "number" && Number.isFinite(seed) && Number.isInteger(seed)) {
    return seed;
  }

  // ponytail: stable hash seeds keep image/video generations reproducible without server-side state.
  return buildWavespeedSeed(fallback);
}

export function buildWavespeedSeed(input: string): number {
  return createHash("sha256").update(input).digest().readUInt32BE(0);
}

const API_KEY = process.env.WAVESPEED_API_KEY;
const BASE_URL = process.env.WAVESPEED_BASE_URL || "https://api.wavespeed.ai";

export function wavespeedConfigured() {
  return !!API_KEY;
}

function toJobStatus(data: PredictionResponse["data"], type: WavespeedJobType): WavespeedJob {
  let status: WavespeedJob["status"] = "pending";
  if (data.status === "processing") status = "running";
  if (data.status === "completed") status = "done";
  if (data.status === "failed") status = "failed";

  return {
    id: data.id,
    type,
    status,
    outputUrl: data.outputs?.[0],
    error: data.error,
  };
}

export async function createImageJob(params: {
  prompt: string;
  referenceImage?: string; // URL or base64 data URI
  width?: number;
  height?: number;
  model?: string;
  seed?: number;
}): Promise<WavespeedJob> {
  if (!API_KEY) throw new Error("WAVESPEED_API_KEY is not configured");

  const {
    prompt,
    referenceImage,
    width = 1024,
    height = 1024,
    model = "wavespeed-ai/flux-dev",
    seed,
  } = params;

  const deterministicSeed = sanitizeSeed(
    seed,
    `${prompt}|${width}x${height}|${referenceImage ?? ""}|${model}`
  );

  const body: Record<string, unknown> = {
    prompt,
    width,
    height,
    num_images: 1,
    num_inference_steps: 28,
    guidance_scale: 3.5,
    seed: deterministicSeed,
  };

  // flux-dev supports img2img via image + strength.
  if (referenceImage) {
    body.image = referenceImage;
    body.strength = 0.65;
  }

  const endpoint = model.startsWith("http")
    ? model
    : `${BASE_URL}/api/v3/${model}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new PublicError(
      `Image generation service request failed with status ${res.status}.`
    );
  }

  const json = (await res.json()) as PredictionResponse;
  return toJobStatus(json.data, "image");
}

export async function createVideoJob(params: {
  image: string; // URL or base64 data URI
  prompt: string;
  model?: string;
  resolution?: "480p" | "720p" | "1080p";
  duration?: number;
  seed?: number;
}): Promise<WavespeedJob> {
  if (!API_KEY) throw new Error("WAVESPEED_API_KEY is not configured");

  const {
    image,
    prompt,
    model = "wavespeed-ai/open-video/image-to-video",
    resolution = "480p",
    duration = 5,
    seed,
  } = params;

  const deterministicSeed = sanitizeSeed(
    seed,
    `${prompt}|${resolution}|${duration}|${model}|${image}`
  );

  const body: Record<string, unknown> = {
    image,
    prompt,
    resolution,
    duration,
    seed: deterministicSeed,
  };

  const endpoint = model.startsWith("http")
    ? model
    : `${BASE_URL}/api/v3/${model}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new PublicError(
      `Video generation service request failed with status ${res.status}.`
    );
  }

  const json = (await res.json()) as PredictionResponse;
  return toJobStatus(json.data, "video");
}

export async function getJobStatus(
  id: string,
  type: WavespeedJobType
): Promise<WavespeedJob> {
  if (!API_KEY) throw new Error("WAVESPEED_API_KEY is not configured");

  const res = await fetch(`${BASE_URL}/api/v3/predictions/${id}/result`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });

  if (!res.ok) {
    throw new PublicError(
      `Generation service status check failed with status ${res.status}.`
    );
  }

  const json = (await res.json()) as PredictionResponse;
  return toJobStatus(json.data, type);
}

export async function waitForWavespeedJob(
  job: { id: string; type: WavespeedJobType },
  maxWaitMs = 120000
) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const status = await getJobStatus(job.id, job.type);
    if (status.status === "done" && status.outputUrl) return status;
    if (status.status === "failed") {
      throw new PublicError(
        `${job.type === "video" ? "Video" : "Image"} generation service failed.`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new PublicError("Generation service timed out.");
}
