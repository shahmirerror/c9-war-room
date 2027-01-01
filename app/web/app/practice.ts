// Browser-only adapter for the fictional fixture exported by tools.build_demo.
import type {
  Catalog,
  Scope,
  Match,
  Action,
  ChampionHistory,
  Result,
} from "./data";
import type { Reviewed, Series, Lock, Example, Side } from "./draft";

type Pick = Action & { champion: string; player: string };
type DemoGame = PickFields & { ended: string; blue: string; actions: Pick[] };
type PickFields = Omit<
  Match,
  "name" | "champion" | "seq" | "side" | "opponent" | "trigger_seq" | "gap"
>;
type Fixture = {
  catalog: Catalog;
  games: DemoGame[];
  order: string;
  types: string;
  replays: Record<string, Example[]>;
};
let fixture: Promise<Fixture> | undefined;

function review(data: Fixture, series: Series): Reviewed {
  const allowed = new Set(data.catalog.champions.map((c) => c.id));
  const carried: Record<string, Lock> = {};
  const score = { home: 0, away: 0 };
  const target = (series.best_of + 1) / 2;
  if (
    ![3, 5].includes(series.best_of) ||
    !series.games.length ||
    series.games.length > series.best_of
  )
    throw Error("Invalid series length.");
  const states = series.games.map(({ first, blue, actions, winner }, index) => {
    const full = actions.length === data.order.length;
    if (
      ![first, blue].every((s) => s === "home" || s === "away") ||
      (winner !== null && winner !== "home" && winner !== "away") ||
      !Array.isArray(actions) ||
      actions.length > data.order.length ||
      Object.values(score).includes(target) ||
      (winner && !full) ||
      (!winner && index < series.games.length - 1)
    )
      throw Error("Invalid game sequence.");
    const locks = { ...carried };
    const turns = [...data.order].map((letter, i) => {
      const actor: Side =
        letter === "A" ? first : first === "home" ? "away" : "home";
      const kind: Lock["kind"] = data.types[i] === "p" ? "pick" : "ban";
      if (i < actions.length) {
        const id = actions[i];
        if (!allowed.has(id) || locks[id])
          throw Error("Champion unavailable in this game.");
        locks[id] = { game: index + 1, turn: i + 1, actor, kind };
        if (kind === "pick") carried[id] = locks[id];
      }
      return { actor, kind };
    });
    if (winner) score[winner]++;
    return {
      turns,
      locks,
      score: { ...score },
      finished: Object.values(score).includes(target),
    };
  });
  return { series, states };
}

function analyze(data: Fixture, s: Scope): Result {
  const history = new Map<string, ChampionHistory>();
  const matches: Match[] = [],
    earlier: Match[] = [];
  let games = 0;
  for (const g of data.games) {
    if (
      g.key[0] === s.excluded_series ||
      Date.parse(g.ended) >= Date.parse(s.cutoff) ||
      (s.patch && g.patch !== s.patch) ||
      (s.game && s.game !== g.number)
    )
      continue;
    const side = g.blue === s.team ? "blue" : "red";
    if (s.side && s.side !== side) continue;
    const pick = g.actions.find(
      (a) => a.team === s.team && a.player === s.player,
    );
    const other = g.actions.find((a) => a.team !== s.team);
    if (!pick || !other) continue;
    games++;
    const { name, champion, seq } = pick;
    const { started, number, patch, key, event } = g;
    const appearance = {
      started,
      number,
      patch,
      side,
      seq,
      opponent: other.team_name,
    };
    const row = history.get(champion) ?? {
      id: champion,
      name,
      games: [] as ChampionHistory["games"],
    };
    row.games.push(appearance);
    history.set(champion, row);
    const trigger = g.actions.find(
      (a) => a.team !== s.team && a.kind === "pick" && a.champion === s.trigger,
    );
    if (!trigger) continue;
    const gap = seq - trigger.seq;
    (gap > 0 ? matches : earlier).push({
      ...appearance,
      key,
      event,
      name,
      champion,
      trigger_seq: trigger.seq,
      gap,
    });
  }
  // Games are exported newest first. Stable sorts keep recency as the tiebreaker.
  const pool = [...new Set(matches.map((m) => m.champion))]
    .map((id) => {
      const rows = matches.filter((m) => m.champion === id);
      return {
        id,
        name: rows[0].name,
        count: rows.length,
        blocked: s.banned === id,
        immediate: rows.filter((m) => m.gap === 1).length,
      };
    })
    .sort((a, b) => Number(a.blocked) - Number(b.blocked) || b.count - a.count);
  const n = matches.length;
  return {
    games,
    history: [...history.values()].sort(
      (a, b) => b.games.length - a.games.length,
    ),
    unknown_end: 0,
    exposures: n + earlier.length,
    n,
    immediate: matches.filter((m) => m.gap === 1).length,
    label: !n
      ? "No matches"
      : n < 3
        ? "Examples only"
        : n < 10
          ? "Limited sample"
          : "Historical sample",
    pool,
    matches,
    earlier,
    recent:
      n >= 3
        ? matches
            .slice(0, 3)
            .reverse()
            .map((m) => m.name)
        : [],
  };
}

export function query(data: Fixture, path: string, body: unknown) {
  const s = body as Scope & { key: string[] };
  if (path === "catalog") return data.catalog;
  if (s.revision !== data.catalog.revision)
    throw Error("Practice data changed. Reload the page.");
  if (path === "draft") return review(data, body as Series);
  if (path === "stress") return analyze(data, s);
  if (path === "replays")
    return (data.replays[s.team] || []).filter(
      (r) =>
        r.id !== s.excluded_series &&
        data.games
          .filter((g) => g.key[0] === r.id)
          .every((g) => Date.parse(g.ended) < Date.parse(s.cutoff)),
    );
  if (path === "evidence") {
    const game = data.games.find((g) =>
      g.key.every((value, i) => value === s.key[i]),
    );
    if (game) return game.actions;
  }
  throw Error("No practice example in this scope.");
}

export async function practice(
  path: string,
  body: unknown,
  signal?: AbortSignal,
) {
  fixture ??= fetch("/practice.json")
    .then(async (r) => {
      if (!r.ok) throw Error("Could not load practice data.");
      const data: Fixture = await r.json();
      if (!data.catalog.practice) throw Error("Invalid practice data.");
      return data;
    })
    .catch((e) => {
      fixture = undefined;
      throw e;
    });
  const data = await fixture;
  signal?.throwIfAborted();
  return query(data, path, body);
}
