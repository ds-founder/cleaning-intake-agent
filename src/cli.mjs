import { parseArgs } from "node:util";
import OpenAI from "openai";
import { runIntake } from "./agent.mjs";
import { replayResponses, scenarios } from "./replay.mjs";

async function main() {
  const { values } = parseArgs({
    options: {
      live: { type: "boolean" },
      scenario: { type: "string" },
      transcript: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help) {
    console.log("npm run demo [-- --scenario available|missing-zip|calendar-offline]");
    console.log('npm run demo -- --live [--transcript "Voicemail text"]');
    return;
  }

  if (values.transcript !== undefined && (!values.live || !values.transcript.trim())) {
    throw new Error("--transcript requires --live and nonempty text.");
  }
  if (values.live && !process.env.OPENAI_API_KEY) {
    throw new Error("Set OPENAI_API_KEY to run the live model.");
  }

  const selected = values.scenario ?? (values.live ? "available" : undefined);
  if (selected !== undefined && !Object.hasOwn(scenarios, selected)) {
    throw new Error(`Unknown scenario. Choose ${Object.keys(scenarios).join(", ")}.`);
  }

  for (const name of selected ? [selected] : Object.keys(scenarios)) {
    const scenario = scenarios[name];
    const transcript = values.transcript ?? scenario.transcript;
    const model = values.live ? process.env.OPENAI_MODEL || "gpt-4.1-mini" : "scripted replay";
    const responses = values.live
      ? new OpenAI({ timeout: 30_000, maxRetries: 0 }).responses
      : replayResponses(scenario.turns);

    console.log(`\n${values.transcript ? "custom voicemail" : name} · ${model}`);
    console.log(`Voicemail: ${transcript}`);
    const { request, trace, draft } = await runIntake({
      transcript, responses, model, calendarOffline: scenario.calendarOffline,
    });

    console.log("MCP tool trace");
    if (trace.length === 0) console.log("  No tools called.");
    for (const step of trace) {
      console.log(`  ${step.tool} ${JSON.stringify(step.arguments)}`);
      console.log(`  → ${JSON.stringify(step.result)}`);
    }
    if (request) console.log(`Intake: ${JSON.stringify(request)}`);
    console.log(`Draft for owner review [${draft.status}]\n  ${draft.text}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
