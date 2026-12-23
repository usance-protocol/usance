import { Avatar, Style } from "@dicebear/core";
import notionists from "@dicebear/styles/notionists.json";

const style = new Style(notionists);

export function avatarUri(seed: string): string {
  return new Avatar(style, {
    seed,
    size: 64,
    backgroundColor: ["ecebe6", "dfe5ff", "d9dbe3", "c9d4ff"],
  }).toDataUri();
}
