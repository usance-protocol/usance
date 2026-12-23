import { getStatus } from "./getStatus";
import { StatusView } from "./StatusView";

export async function Status() {
  const status = await getStatus();
  return <StatusView status={status} />;
}
