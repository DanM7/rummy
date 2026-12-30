import {
  bundledPlayerDialogue,
  isPlayerDialogueCatalog,
  setPlayerDialogueCatalog,
  type PlayerDialogueCatalog,
} from "@rummy/shared-types";

export const LIVE_DIALOGUE_URL =
  "https://raw.githubusercontent.com/DanM7/rummy-static/main/player-dialogue.json";

export function dialogueCatalogUrl(hostname = typeof window === "undefined" ? "" : window.location.hostname): string {
  if (hostname === "localhost" || hostname === "127.0.0.1") return "/api/dialogue";
  return LIVE_DIALOGUE_URL;
}

async function readCatalog(url: string): Promise<PlayerDialogueCatalog | null> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) return null;
    const json: unknown = await response.json();
    return isPlayerDialogueCatalog(json) ? json : null;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/** Load the static dialogue file, then fall back to the bundled catalog. */
export async function loadDialogueCatalog(): Promise<PlayerDialogueCatalog> {
  try {
    const loaded = await readCatalog(dialogueCatalogUrl());
    if (loaded) {
      setPlayerDialogueCatalog(loaded);
      return loaded;
    }
  } catch {
    // Keep the bundled fallback if the static file cannot be read.
  }
  const fallback = bundledPlayerDialogue();
  setPlayerDialogueCatalog(fallback);
  return fallback;
}
