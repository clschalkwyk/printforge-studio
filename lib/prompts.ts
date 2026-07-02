export function buildVideoPrompt(poseName: string) {
  return `Subtle cinematic motion: model breathes and shifts weight slightly, fabric and hair move naturally, ${poseName.toLowerCase()}, loopable fashion clip, 24fps, photorealistic.`;
}

export function buildBaseModelReferencePrompt(modelBase: string) {
  return `${modelBase}. Full-body neutral studio reference image, front-facing model, plain black fitted t-shirt with no graphic print, arms relaxed, clean background, even lighting, realistic proportions, sharp face and body detail.`;
}
