import { useState, useEffect } from "react";
import type { Result, Scope } from "./data";
import type { Lock } from "./draft";

export type Tags = Record<string, "Comfort" | "Avoid">;
export type Locks = Record<string, Lock>;
export type View = "draft" | "tester" | "pool";

// Coach opinions follow the player on this team across patches and branches.
// Keep them independent of both the evidence and the rules engine.
export function useCoachTags(scope: Scope) {
  const key = ["coach-v1", scope.team, scope.player].join(":");
  const [cache, setCache] = useState<Record<string, Tags>>({});
  const [warning, warn] = useState("");
  const tags = cache[key] || {};
  useEffect(() => {
    if (cache[key]) return;
    let saved: Tags = {};
    try {
      saved = Object.fromEntries(
        Object.entries(JSON.parse(localStorage.getItem(key) || "{}")).filter(
          ([, v]) => v === "Comfort" || v === "Avoid",
        ),
      ) as Tags;
    } catch {
      warn(
        "Could not load local tags. Changes will stay in memory if storage is unavailable.",
      );
    }
    setCache((previous) => ({ ...previous, [key]: saved }));
  }, [key, cache]);
  function mark(id: string, tag: Tags[string] | "") {
    const next = { ...tags };
    if (tag) next[id] = tag;
    else delete next[id];
    setCache({ ...cache, [key]: next });
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn("");
    } catch {
      warn("Coach tags are in memory only. Browser storage is unavailable.");
    }
  }
  return { tags, mark, warning };
}

export function assess(
  result: Result,
  locks: Locks,
  game: number,
  triggerId: string,
) {
  const open = result.history.filter((c) => !locks[c.id]);
  const observed = result.pool;
  const available = observed.filter((a) => !locks[a.id]);
  const onTeam = (l?: Lock) =>
    l?.game === game && l.actor === "away" && l.kind === "pick";
  const selected = observed.filter((a) => onTeam(locks[a.id]));
  const denied = observed.filter((a) => locks[a.id] && !onTeam(locks[a.id]));
  const trigger = locks[triggerId];
  const invalid =
    trigger &&
    !(
      trigger.game === game &&
      trigger.actor === "home" &&
      trigger.kind === "pick"
    );
  const excluded = result.history.filter(
    (c) => locks[c.id] && !onTeam(locks[c.id]),
  );
  return { open, available, selected, denied, invalid, excluded };
}
