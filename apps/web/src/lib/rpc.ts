const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;
const BUSY = -32004;
const RETRIES = [400, 1200, 3000];

function isBusy(error: unknown): boolean {
  return typeof error === "object" && error !== null && Reflect.get(error, "code") === BUSY;
}

export async function patiently<T>(
  read: () => Promise<T>,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((done) => setTimeout(done, ms))
): Promise<T> {
  for (const pause of RETRIES) {
    try {
      return await read();
    } catch (error) {
      if (!isBusy(error)) throw error;
      await wait(pause);
    }
  }
  return read();
}

type Table = Readonly<Record<number, { message: string }>>;
export type Call<T> = { simulation?: unknown; result: T };

export function refusal(call: Call<unknown>, table: Table): string | null {
  const simulation = call.simulation;
  const failure =
    typeof simulation === "object" && simulation !== null
      ? Reflect.get(simulation, "error")
      : undefined;
  if (typeof failure !== "string") {
    return null;
  }
  const code = CONTRACT_ERROR.exec(failure)?.[1];
  if (code === undefined) {
    throw new Error(`the RPC could not simulate the call: ${failure}`);
  }
  return table[Number(code)]?.message ?? `contract error #${code}`;
}
