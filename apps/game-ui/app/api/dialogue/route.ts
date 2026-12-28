import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { bundledPlayerDialogue, isPlayerDialogueCatalog } from "@rummy/shared-types";

const DIALOGUE_FILE = "player-dialogue.json";

function localStaticDirs(): string[] {
  const fromEnv = process.env.RUMMY_STATIC_DIR?.trim();
  return [
    fromEnv,
    path.resolve(process.cwd(), "..", "..", "rummy-static"),
    path.resolve(process.cwd(), "..", "rummy-static"),
    "E:\\Dev\\DanM7\\rummy-static",
  ].filter((dir): dir is string => Boolean(dir));
}

async function readLocalCatalog(): Promise<unknown | null> {
  for (const dir of localStaticDirs()) {
    try {
      const text = await readFile(path.join(dir, DIALOGUE_FILE), "utf8");
      return JSON.parse(text) as unknown;
    } catch {
      // Try the next candidate path.
    }
  }
  return null;
}

export async function GET() {
  const local = await readLocalCatalog();
  const catalog = isPlayerDialogueCatalog(local) ? local : bundledPlayerDialogue();
  return NextResponse.json(catalog, {
    headers: { "Cache-Control": "no-store" },
  });
}
