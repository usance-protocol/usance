function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;
}

function typeOf(value: unknown): string | null {
  const type = field(value, "type");
  return typeof type === "string" ? type : null;
}

function codeOf(result: unknown): string {
  const outcome = field(result, "result");
  const top = typeOf(outcome);
  if (top === null) return "an unreadable result";
  const results = field(outcome, "results");
  const first: unknown = Array.isArray(results) ? results[0] : undefined;
  const tr = field(first, "tr");
  const inner = typeOf(field(tr, "invokeHostFunctionResult")) ?? typeOf(tr) ?? typeOf(first);
  return inner === null ? top : `${top} ${inner}`;
}

function errorOf(event: unknown): string | null {
  const topics = field(field(field(field(event, "event"), "body"), "v0"), "topics");
  if (!Array.isArray(topics)) return null;
  const value: unknown = topics.find((topic: unknown) => typeOf(topic) === "scvError");
  const error = field(value, "error");
  const kind = typeOf(error);
  if (kind === null) return null;
  const contract = field(error, "contractCode");
  if (kind === "sceContract" && typeof contract === "number")
    return `Error(Contract, #${contract})`;
  const code = field(field(error, "code"), "name");
  return typeof code === "string" ? `${kind} ${code}` : kind;
}

export function failureText(result: unknown, events: readonly unknown[] | undefined): string {
  const reasons = (events ?? []).map(errorOf).filter((item): item is string => item !== null);
  const reason = reasons.find((item) => item.startsWith("Error(Contract")) ?? reasons[0];
  const code = codeOf(result);
  return `the transaction failed on chain: ${code}${reason === undefined ? "" : ` (${reason})`}`;
}

export function rejectionText(result: unknown): string {
  return `the network rejected the transaction: ${codeOf(result)}`;
}

const TOKEN_REFUSALS: [RegExp, string][] = [
  [/trustline entry is missing/i, "token: trustline entry is missing"],
  [/balance is not sufficient|resulting balance is not within/i, "token: insufficient_balance"],
];

function eventText(events: unknown): string {
  if (!Array.isArray(events)) return "";
  try {
    return JSON.stringify(events, (_key, value: unknown) =>
      typeof value === "bigint" ? value.toString() : value
    );
  } catch (error) {
    console.warn("the simulation's events could not be read", error);
    return "";
  }
}

export function simulationText(simulation: unknown): string {
  const error = field(simulation, "error");
  const base = typeof error === "string" ? error : "the transaction could not be checked";
  const events = eventText(field(simulation, "events"));
  const token = TOKEN_REFUSALS.find(([pattern]) => pattern.test(events));
  return token === undefined ? base : token[1];
}
