// Fictional policy and calendar shared by the replay and live-model demos.
export const DEMO_DATE = "2027-01-06";
export const TIME_ZONE = "America/Los_Angeles";

const coveredZips = new Set(["98103", "98107", "98117"]);
const calendar = {
  "2027-01-08": {
    morning: "2027-01-08T10:00:00-08:00",
    afternoon: "2027-01-08T14:00:00-08:00",
  },
};

export function checkServiceArea(zip) {
  return { zip, covered: coveredZips.has(zip) };
}

export function findAvailability({ zip, date, window }, calendarOffline) {
  if (!checkServiceArea(zip).covered) return { status: "outside_area" };
  if (calendarOffline) return { status: "calendar_unavailable" };

  const slots = Object.entries(calendar[date] ?? {})
    .filter(([period]) => window === "any" || period === window)
    .map(([, start]) => ({ start }));
  return { status: slots.length ? "available" : "no_slots", slots };
}
