import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  // Platform presets
  const presets = [
    { name: "website", aspectRatio: "1:1", width: 1024, height: 1024 },
    { name: "instagram", aspectRatio: "4:5", width: 1080, height: 1350 },
    { name: "facebook", aspectRatio: "1:1", width: 1200, height: 1200 },
    { name: "tiktok", aspectRatio: "9:16", width: 1080, height: 1920 },
  ]

  for (const preset of presets) {
    await prisma.platformPreset.upsert({
      where: { name: preset.name },
      update: {},
      create: preset,
    })
  }

  // Sample models
  const models = [
    {
      name: "Raven",
      description:
        "Young woman, pale skin, long straight black hair, dark gothic eye makeup, silver nose ring, mysterious expression.",
      basePrompt:
        "Portrait of Raven, a young gothic woman with pale skin and long black hair, wearing a black t-shirt with a skull design, moody studio lighting, high quality fashion photo",
      referenceImagePath: null,
    },
    {
      name: "Ghost",
      description:
        "Androgynous person, platinum blonde messy hair, smoky eyes, fair skin, ethereal and intense look.",
      basePrompt:
        "Portrait of Ghost, an androgynous model with platinum blonde hair and smoky eyes, wearing a black graphic t-shirt, soft grunge lighting, editorial fashion photo",
      referenceImagePath: null,
    },
    {
      name: "Reaper",
      description:
        "Muscular man, short dark hair, trimmed beard, sleeve tattoos, serious expression, alternative style.",
      basePrompt:
        "Portrait of Reaper, a muscular alternative man with dark hair, beard and arm tattoos, wearing a black skull t-shirt, dramatic low-key lighting, streetwear photo",
      referenceImagePath: null,
    },
    {
      name: "Wraith",
      description:
        "East Asian model, silver undercut hair, multiple ear piercings, sharp cheekbones, confident stare.",
      basePrompt:
        "Portrait of Wraith, an East Asian model with silver undercut hair and ear piercings, wearing a black gothic t-shirt, neon-noir lighting, high fashion photo",
      referenceImagePath: null,
    },
  ]

  for (const model of models) {
    await prisma.model.upsert({
      where: { name: model.name },
      update: {},
      create: model,
    })
  }

  // Sample poses
  const poses = [
    {
      name: "Arms Crossed",
      description: "Model stands facing camera with arms crossed over chest, relaxed shoulders.",
      aspectHint: "portrait",
      promptFragment: "standing with arms crossed, facing camera, waist-up portrait",
    },
    {
      name: "Hands in Pockets",
      description: "Model stands casually with hands in front pockets, slight lean.",
      aspectHint: "portrait",
      promptFragment: "standing casually with hands in pockets, slight lean, facing camera, waist-up",
    },
    {
      name: "Side Profile",
      description: "Model turned 90 degrees to show the side of the t-shirt.",
      aspectHint: "portrait",
      promptFragment: "side profile, turned to the side, showing the t-shirt sleeve and chest print",
    },
    {
      name: "Walking Toward Camera",
      description: "Model mid-stride walking toward the lens, dynamic feel.",
      aspectHint: "portrait",
      promptFragment: "walking toward camera, mid-stride, dynamic movement, full upper body visible",
    },
    {
      name: "Seated Casual",
      description: "Model sitting on a stool or steps, leaning forward slightly.",
      aspectHint: "landscape",
      promptFragment: "seated casually, leaning forward, looking at camera, relaxed posture",
    },
  ]

  for (const pose of poses) {
    await prisma.pose.upsert({
      where: { name: pose.name },
      update: {},
      create: pose,
    })
  }

  console.log("Seeded platform presets, models, and poses.")
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
