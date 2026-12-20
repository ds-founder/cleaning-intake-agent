import assert from "node:assert/strict";
import test from "node:test";
import OpenAI from "openai";
import { runIntake } from "../src/agent.mjs";
import { replayResponses, scenarios } from "../src/replay.mjs";

const lookup = ["check_service_area", "find_availability"];

for (const [name, expected] of Object.entries({
  available: { tools: lookup, status: "offer_slot", text: /Friday, January 8 at 10:00 AM PST/ },
  "missing-zip": { tools: [], status: "ask_zip", text: /What’s the ZIP code/ },
  "calendar-offline": { tools: lookup, status: "owner_review", text: /follow up/ },
})) {
  test(`${name} runs through MCP and returns the expected draft`, async () => {
    const scenario = scenarios[name];
    const { trace, draft } = await runIntake({
      ...scenario, model: "replay", responses: replayResponses(scenario.turns),
    });
    assert.deepEqual(trace.map((step) => step.tool), expected.tools);
    assert.equal(draft.status, expected.status);
    assert.match(draft.text, expected.text);
    if (name === "calendar-offline") {
      assert.equal(trace[1].result.status, "calendar_unavailable");
    }
  });
}

test("a model offer is rejected when the calendar did not return a slot", async () => {
  const { draft } = await runIntake({
    ...scenarios["calendar-offline"],
    model: "replay",
    responses: replayResponses(scenarios.available.turns),
  });
  assert.equal(draft.status, "owner_review");
  assert.doesNotMatch(draft.text, /10:00/);
});

test("a model-inferred ZIP never reaches the MCP server", async () => {
  const { trace, draft } = await runIntake({
    ...scenarios["missing-zip"],
    model: "replay",
    responses: replayResponses(scenarios.available.turns),
  });
  assert.ok(trace.every((step) => step.result.error));
  assert.equal(draft.status, "owner_review");
});

test("the OpenAI SDK sends discovered tool schemas and matching MCP results", async () => {
  const scripted = replayResponses(scenarios.available.turns);
  const requests = [];
  const openai = new OpenAI({
    apiKey: "test-only",
    fetch: async (url, options) => {
      assert.equal(new URL(url).pathname, "/v1/responses");
      requests.push(JSON.parse(options.body));

      const turn = await scripted.create();
      const output = turn.output_text ? [{
        type: "message",
        id: "msg_test",
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text: turn.output_text, annotations: [] }],
      }] : turn.output;
      return Response.json({ id: "resp_test", object: "response", status: "completed", output });
    },
  });

  const result = await runIntake({
    transcript: scenarios.available.transcript,
    responses: openai.responses,
    model: "gpt-4.1-mini",
  });
  assert.equal(result.draft.status, "offer_slot");
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[0].tools.map((tool) => tool.name), lookup);
  assert.deepEqual(requests[0].tools[1].parameters.required, ["zip", "date", "window"]);
  assert.equal(requests[0].text.format.name, "intake_decision");
  assert.deepEqual(requests[1].input.at(-1), {
    type: "function_call_output",
    call_id: "replay_1",
    output: '{"zip":"98103","covered":true}',
  });
  const availability = requests[2].input.at(-1);
  assert.equal(availability.call_id, "replay_2");
  assert.equal(JSON.parse(availability.output).slots[0].start, "2027-01-08T10:00:00-08:00");
});
