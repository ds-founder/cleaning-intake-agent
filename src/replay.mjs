// Hand-authored model turns. Tool results always come from the running MCP server.
const zip = "98103";
const date = "2027-01-08";
const complete = "Hi, I need a move-out clean for a two-bedroom apartment in 98103 this Friday morning. Do you have anything?";

const coverage = { name: "check_service_area", args: { zip } };
const availability = { name: "find_availability", args: { zip, date, window: "morning" } };

export const scenarios = {
  available: {
    transcript: complete,
    turns: [coverage, availability, { action: "offer_slot", zip }],
  },
  "missing-zip": {
    transcript: "Hi, I need a two-bedroom move-out clean near Fremont this Friday morning. Any openings?",
    turns: [{ action: "ask_zip", zip: null }],
  },
  "calendar-offline": {
    transcript: complete,
    calendarOffline: true,
    turns: [coverage, availability, { action: "owner_review", zip }],
  },
};

export function replayResponses(turns) {
  let index = 0;
  return {
    async create() {
      const turn = turns[index++];
      if (!turn) throw new Error("Replay ran out of turns.");
      if ("name" in turn) {
        return {
          status: "completed",
          output: [{
            type: "function_call",
            call_id: `replay_${index}`,
            name: turn.name,
            arguments: JSON.stringify(turn.args),
          }],
        };
      }

      return {
        status: "completed",
        output: [],
        output_text: JSON.stringify({ service: "move-out clean", bedrooms: 2, date, ...turn }),
      };
    },
  };
}
