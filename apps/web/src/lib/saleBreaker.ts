const OPEN = { label: "All allowed", detail: "Sales can start, restart and take buyers." };
const NO_STARTS = { label: "No new sales", detail: "Sales already running continue." };
const NO_RESTARTS = {
  label: "No new sales or restarts",
  detail: "Running sales can still take buyers.",
};
const STOPPED = {
  label: "All sales stopped",
  detail: "No sale can start, restart or take a buyer.",
};

export function breakerState(level: number): { label: string; detail: string } {
  if (level <= 0) return OPEN;
  if (level === 1) return NO_STARTS;
  if (level === 2) return NO_RESTARTS;
  return STOPPED;
}
