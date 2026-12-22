export type ErrorTable = Readonly<Record<number, { message: string }>>;

const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;

export function errorName(simulationError: string, table: ErrorTable): string {
  const code = CONTRACT_ERROR.exec(simulationError)?.[1];
  if (code === undefined) {
    return simulationError;
  }
  return table[Number(code)]?.message ?? `contract error #${code}`;
}
