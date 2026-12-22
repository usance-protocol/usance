import { fold } from "../../src/domain/fold.js";
import { chainEvent, rawEvents, sourceOf } from "./fixture.js";
import { MemoryProjection } from "./memory.js";

export async function foldedInMemory() {
  const store = new MemoryProjection();
  let watched = 0;
  for (const raw of rawEvents) {
    const source = await sourceOf(store, raw.contract);
    if (source === undefined) {
      continue;
    }
    watched += 1;
    await fold(store, chainEvent(raw, source));
  }
  return { store, watched };
}
