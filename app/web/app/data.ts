export type Item = { id: string; name: string };
export type Catalog = {
  practice: boolean;
  revision: string;
  teams: Item[];
  players: (Item & { team: string })[];
  champions: Item[];
  patches: string[];
  games: number;
  last: string;
};
export type Scope = {
  team: string;
  player: string;
  trigger: string;
  cutoff: string;
  excluded_series: string | null;
  patch: string | null;
  side: string | null;
  game: number | null;
  banned: string | null;
  revision: string;
};
export type Match = {
  key: string[];
  started: string;
  number: number;
  patch: string;
  event: string;
  side: string;
  name: string;
  champion: string;
  seq: number;
  opponent: string;
  trigger_seq: number;
  gap: number;
};
export type Action = {
  seq: number;
  team: string;
  team_name: string;
  name: string;
  kind: string;
};
export type Appearance = Pick<
  Match,
  "started" | "number" | "patch" | "side" | "opponent" | "seq"
>;
export type ChampionHistory = Item & { games: Appearance[] };
export type Result = {
  history: ChampionHistory[];
  label: string;
  games: number;
  exposures: number;
  n: number;
  immediate: number;
  unknown_end: number;
  pool: (Item & { count: number; blocked: boolean; immediate: number })[];
  matches: Match[];
  earlier: Match[];
  recent: string[];
};
export type ComparisonSnapshot = {
  game: number;
  lines: {
    name: string;
    turns: number;
    bans: string;
    open: number;
    answers: string;
    trigger: string;
  }[];
};
export type Plan = {
  comparison?: ComparisonSnapshot;
  id: string;
  title: string;
  note: string;
  owner: string;
  date: string;
  scope: Scope;
};
export const PRESET = "2026-05-23T20:00:00Z";
export function preset(c: Catalog): Scope {
  const team =
    c.teams.find((x) => x.id === (c.practice ? "harbor" : "340"))?.id ||
    c.teams[0].id;
  const roster = c.players.filter((x) => x.team === team);
  return {
    team,
    player: roster.find((p) => p.id === "23645")?.id || roster[0].id,
    trigger:
      c.champions.find((x) => x.name === (c.practice ? "Anchor" : "Vi"))?.id ||
      c.champions[0].id,
    cutoff: PRESET,
    excluded_series: c.practice ? null : "2953533",
    patch: null,
    game: null,
    side: null,
    banned: null,
    revision: c.revision,
  };
}
export const art = (name: string, ext = "png") =>
  "/art/" +
  name.toLowerCase().replace(/[^a-z0-9]/g, "") +
  "." +
  ext +
  (process.env.NEXT_PUBLIC_PRACTICE_ONLY === "1" ? ".svg" : "");
export function date(iso: string, year = false) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
}
export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  if (process.env.NEXT_PUBLIC_PRACTICE_ONLY === "1") {
    const { practice } = await import("./practice");
    return (await practice(path, body, signal)) as T;
  }
  const r = await fetch("/api/" + path, {
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!r.ok) {
    const x = await r.json().catch(() => ({}));
    throw new Error(
      typeof x.detail === "string"
        ? x.detail
        : "Could not load local data. Check the API and filters.",
    );
  }
  return r.json();
}
function db(practice: boolean): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(practice ? "warroom-practice" : "warroom", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("plans", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function plans(
  practice: boolean,
  change?: Plan | string,
): Promise<Plan[]> {
  const d = await db(practice);
  try {
    return await new Promise<Plan[]>((resolve, reject) => {
      const tx = d.transaction("plans", change ? "readwrite" : "readonly");
      const s = tx.objectStore("plans");
      if (typeof change === "string") s.delete(change);
      else if (change) s.put(change);
      const all = s.getAll();
      tx.oncomplete = () =>
        resolve(all.result.sort((a, b) => b.date.localeCompare(a.date)));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    d.close();
  }
}
