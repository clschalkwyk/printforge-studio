import {
  checkProductionConfig,
  checkProductionStorage,
} from "../lib/production-doctor";

async function main() {
  const findings = [
    ...checkProductionConfig(),
    ...(await checkProductionStorage()),
  ];

  for (const finding of findings) {
    console.error(`[${finding.level}] ${finding.message}`);
  }

  if (findings.length > 0) {
    process.exitCode = 1;
  } else {
    console.log("Production doctor passed.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
