import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkServiceArea, findAvailability } from "./business.mjs";

const server = new McpServer({ name: "cleaning-business", version: "0.1.0" });
const zip = z.string().regex(/^\d{5}$/).describe("Five-digit ZIP given by the caller");
const calendarOffline = process.argv.includes("--calendar-offline");

function toolResult(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data) }],
    structuredContent: data,
  };
}

server.registerTool(
  "check_service_area",
  {
    description: "Check whether this cleaning company serves the caller's ZIP code.",
    inputSchema: { zip },
    annotations: { readOnlyHint: true },
  },
  ({ zip }) => toolResult(checkServiceArea(zip)),
);

server.registerTool(
  "find_availability",
  {
    description: "Look up open cleaning appointments for a covered ZIP, date, and time window. This checks availability only.",
    inputSchema: {
      zip,
      date: z.iso.date().describe("Requested local date as YYYY-MM-DD"),
      window: z.enum(["morning", "afternoon", "any"]),
    },
    annotations: { readOnlyHint: true },
  },
  (args) => toolResult(findAvailability(args, calendarOffline)),
);

await server.connect(new StdioServerTransport());
