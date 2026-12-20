# Cleaning Intake Agent

A missed-call intake prototype for small cleaning businesses. Give it a voicemail transcript and it pulls out the job details, checks service coverage and availability through Model Context Protocol (MCP), and prepares a reply for the owner to review.

![Test](https://github.com/ds-founder/cleaning-intake-agent/actions/workflows/test.yml/badge.svg)

> **Voicemail** · “Hi, I need a move-out clean for a two-bedroom apartment in 98103 this Friday morning. Do you have anything?”
>
> **Draft for owner review** · “We have an opening on Friday, January 8 at 10:00 AM PST. Would that work for you?”

![Terminal replay showing an opening, a request for a ZIP code, and a calendar outage](docs/demo.gif)

### Run the demo

Requires Node.js 22 or later. The replay uses scripted model turns and runs each requested tool call against the local MCP server. It needs no API key after dependencies are installed.

```sh
git clone https://github.com/ds-founder/cleaning-intake-agent.git
cd cleaning-intake-agent
npm ci
npm run demo
```

| Replay case | MCP calls | Result |
| --- | --- | --- |
| `available` | `check_service_area` → `find_availability` | Offers a verified opening |
| `missing-zip` | None | Asks for the ZIP code |
| `calendar-offline` | `check_service_area` → `find_availability` | Flags the case for follow-up |

The CLI prints the exact tool arguments and results. To replay just the outage, run `npm run demo -- --scenario calendar-offline`.

### Try the live agent

Set `OPENAI_API_KEY` in your shell, then run either command. Set `OPENAI_MODEL` to override the default, `gpt-4.1-mini`.

```sh
npm run demo -- --live
npm run demo -- --live --transcript "I need a move-out clean Friday afternoon in 98107. It's a one-bedroom."
```

Live mode sends the transcript and tool results to the OpenAI API. Use fictional transcripts for this demo. The sample business clock is January 6, 2027 in Seattle. The fixture calendar has Friday morning and afternoon openings, and serves ZIP codes 98103, 98107, and 98117.

### How it works

1. The [agent host](src/agent.mjs) starts a separate [MCP server](src/server.mjs) over stdio and discovers its tools through `tools/list`. It maps the discovered schemas to OpenAI function tools.
2. The model interprets the voicemail, chooses its tool calls, and returns a structured intake decision. The host dispatches each call through MCP and returns its result to the model with the matching call ID.
3. The host checks the decision against the tool results and renders a draft. A slot offer requires coverage and a matching calendar result. After five model turns, the workflow falls back to owner review.

The sample policy and calendar live in [business.mjs](src/business.mjs). Both tools are read-only. The CLI displays drafts locally for review, and every replay uses synthetic data. To connect the service to another MCP client, configure `node /absolute/path/to/cleaning-intake-agent/src/server.mjs` as the stdio server command.

Run `npm test` to exercise the replays, verify the offer guard, and check the OpenAI SDK request flow with mocked model responses.

### Product direction

Start by testing whether owners find the drafts useful and can reply faster to incoming leads. A first pilot could take a Twilio voicemail transcript, check a real calendar, and show the owner a reply to approve.

The initial prototype was generated with Codex as a starting point for further development.

[Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) · [OpenAI function calling guide](https://developers.openai.com/api/docs/guides/function-calling)
