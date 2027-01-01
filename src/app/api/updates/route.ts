import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { UpdateRelease, UpdatesPayload } from "@/lib/types/updates";

const startMarker = "<!-- APP_UPDATES_START -->";
const endMarker = "<!-- APP_UPDATES_END -->";

function extractUpdates(readme: string): UpdateRelease[] {
  const start = readme.indexOf(startMarker);
  const end = readme.indexOf(endMarker, start + startMarker.length);
  if (start === -1 || end === -1) {
    throw new Error("README update section markers are missing.");
  }

  const section = readme.slice(start + startMarker.length, end);
  const updates: UpdateRelease[] = [];
  let currentRelease: UpdateRelease | null = null;

  for (const rawLine of section.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line === "## 업데이트") continue;

    const versionHeading = line.match(/^###\s+(v\d+\.\d+\.\d+)\s*$/);
    if (versionHeading) {
      currentRelease = { version: versionHeading[1], notes: [] };
      updates.push(currentRelease);
      continue;
    }

    if (!line.startsWith("- ") || !currentRelease) {
      throw new Error(`Unsupported line in README update section: ${line}`);
    }
    currentRelease.notes.push(line.slice(2).trim());
  }

  if (updates.length === 0 || updates.some(({ notes }) => notes.length === 0)) {
    throw new Error("README update section must contain version notes.");
  }
  return updates;
}

export async function GET(): Promise<Response> {
  try {
    const readme = await readFile(join(process.cwd(), "README.md"), "utf8");
    const payload: UpdatesPayload = { updates: extractUpdates(readme) };
    return Response.json(payload);
  } catch (error) {
    console.error("Could not load README updates.", error);
    return Response.json(
      { error: "README 업데이트를 불러오지 못했습니다." },
      { status: 500 },
    );
  }
}
