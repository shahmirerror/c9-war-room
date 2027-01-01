import { useState } from "react";
import {
  ArrowRight,
  Ban,
  ChartNoAxesColumn,
  ChevronRight,
  Clock3,
  GitBranch,
  Layers3,
  Search,
  TriangleAlert,
  Tags as TagIcon,
} from "lucide-react";
import { art, Catalog, ChampionHistory, date, Result, Scope } from "./data";
import type { Lock } from "./draft";
import { assess, Locks, useCoachTags, View, Tags } from "./scouting";
import { Modal, Portrait } from "./ui";

type ScoutProps = {
  result: Result;
  scope: Scope;
  locks: Locks;
  game: number;
  player: string;
  trigger: string;
  coach: ReturnType<typeof useCoachTags>;
};
type PoolProps = ScoutProps & {
  catalog: Catalog;
  team: string;
  branch: string;
  reason: (lock: Lock) => string;
  navigate: (view: View) => void;
  patch: (change: Partial<Scope>) => void;
};

export function DraftWarnings({
  result,
  scope,
  locks,
  game,
  trigger,
  player,
  coach,
  names,
  openPool,
}: ScoutProps & { names: Record<string, string>; openPool: () => void }) {
  const { open, available, denied, selected, invalid, excluded } = assess(
    result,
    locks,
    game,
    scope.trigger,
  );
  const comfort = Object.entries(coach.tags).filter(
    ([id, tag]) => tag === "Comfort" && locks[id] && names[id],
  );
  const alert =
    invalid ||
    denied.length ||
    selected.length ||
    comfort.length ||
    excluded.length;
  return (
    <div className="draftWarnings" aria-live="polite">
      <button className="poolJump" onClick={openPool}>
        <Layers3 size={15} />
        {open.length} / {result.history.length} champions open{" "}
        <ChevronRight size={15} />
      </button>
      {!!alert && (
        <div className="riskNote">
          <strong>
            <TriangleAlert size={15} />
            {invalid
              ? "Trigger unavailable"
              : selected.length
                ? "Observed champion picked"
                : denied.length
                  ? "Response pool reduced"
                  : comfort.length
                    ? "Tagged pick locked"
                    : "Player pool reduced"}
          </strong>
          {invalid ? (
            <p>
              {trigger} cannot be picked by the home team in this game. The
              responses below are historical only.
            </p>
          ) : (
            <>
              {selected.length > 0 && (
                <p>
                  {selected.map((x) => x.name).join(", ")} already picked by the
                  opponent. Player assignment is unknown.
                </p>
              )}
              {!!denied.length && (
                <p>
                  {denied
                    .map((a) => a.name + " (" + a.count + "/" + result.n + ")")
                    .join(", ")}{" "}
                  unavailable.{" "}
                  {available.length
                    ? "Still open · " + available.map((a) => a.name).join(", ")
                    : "No other observed answers are open. This sample does not cover every option."}
                </p>
              )}
              {!denied.length && !selected.length && excluded.length > 0 && (
                <p>
                  {excluded.length} of {result.history.length} champions played
                  by {player} are unavailable to their team.
                </p>
              )}
            </>
          )}
          {comfort.length > 0 && (
            <p>
              Tagged comfort picks locked ·{" "}
              {comfort.map(([id]) => names[id]).join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ChampionPool({
  catalog,
  scope,
  player,
  team,
  trigger,
  result,
  game,
  branch,
  locks,
  reason,
  coach,
  patch,
  navigate,
}: PoolProps) {
  const [query, search] = useState(""),
    [filter, choose] = useState("all"),
    [detail, inspect] = useState<ChampionHistory>();
  const { tags, mark, warning } = coach;
  const { history, games } = result;
  const { open } = assess(result, locks, game, scope.trigger);
  const all = history
    .flatMap((champ) => champ.games.map((g) => ({ champ, g })))
    .sort((a, b) => Date.parse(b.g.started) - Date.parse(a.g.started));
  const patches = [...new Set(all.map((x) => x.g.patch))];
  const term = query.trim().toLowerCase();
  const seen = new Set(history.map((x) => x.id));
  const extra = catalog.champions
    .filter((c) => !seen.has(c.id) && (term || tags[c.id]))
    .map((c) => ({ ...c, games: [] }));
  const rows = [...history, ...extra].filter((c) => {
    if (!c.name.toLowerCase().includes(term)) return false;
    if (filter === "open") return !!c.games.length && !locks[c.id];
    if (filter === "locked") return !!c.games.length && !!locks[c.id];
    if (filter === "tagged") return !!tags[c.id];
    return true;
  });
  const flagged = catalog.champions.filter((c) => tags[c.id]);
  const status = (id: string) => (locks[id] ? reason(locks[id]) : "Open");
  const propose = (id: string) => {
    patch({ banned: id });
    navigate("tester");
  };
  const top = history[0];
  const reply = detail && result.pool.find((x) => x.id === detail.id);
  return (
    <div className="scouting">
      <div className="intelLayout">
        <section
          className="panel poolHero"
          style={{
            backgroundImage: top
              ? "linear-gradient(90deg,#0c1929 4%,#0c1a2aa8 40%,#0a162511 78%),linear-gradient(0deg,#0c1929,transparent 80%),url(" +
                art(top.name, "jpg") +
                ")"
              : undefined,
          }}
        >
          <div className="eyebrow">
            <Layers3 size={15} />
            {team} · {scope.patch ? "Patch " + scope.patch : "All patches"}
          </div>
          <h2>{player}</h2>
          <div className="poolStats">
            <span>
              <b>{games}</b>Player games
            </span>
            <span>
              <b>{history.length}</b>Champions
            </span>
            <span>
              <b>{open.length}</b>Open in G{game}
            </span>
          </div>
        </section>
        <section className="panel recentPool">
          <h3>
            <Clock3 />
            Recent picks
          </h3>
          {games ? (
            <>
              <div className="recentStrip">
                {all.slice(0, 5).map(({ champ, g }, i) => (
                  <button
                    key={i}
                    title={champ.name + " vs " + g.opponent + " · G" + g.number}
                    onClick={() => inspect(champ)}
                  >
                    <Portrait name={champ.name} />
                    <span>{champ.name}</span>
                    <small>{date(g.started)}</small>
                  </button>
                ))}
              </div>
              <p>Newest first · Final champion assignments</p>
            </>
          ) : (
            <p>No eligible games. Try a different cutoff or patch.</p>
          )}
        </section>
      </div>
      <div className="intelLayout">
        <section className="panel poolLedger">
          <div className="ledgerTools">
            <h3>
              <ChartNoAxesColumn />
              Pick history
            </h3>
            <label className="champSearch">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search champion pool"
                placeholder="Search champions"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          </div>
          <div className="poolTabs">
            {(
              [
                ["all", "All"],
                ["open", "Open"],
                ["locked", "Locked"],
                ["tagged", "Coach tags"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={filter === value}
                onClick={() => choose(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="poolLine poolLabels">
            <span>Champion</span>
            <span>Games</span>
            <span>Last played</span>
            <span>Draft status</span>
            <span>Coach tag</span>
          </div>
          {rows.map((c) => (
            <div className="poolLine poolRow" key={c.id}>
              <button
                className="historyName"
                aria-label={"View " + c.name + " history"}
                onClick={() => inspect(c)}
              >
                <Portrait name={c.name} />
                <b>{c.name}</b>
                <ChevronRight size={13} />
              </button>
              {c.games.length ? (
                <>
                  <div className="frequency">
                    <b>
                      {c.games.length} <small>/ {games}</small>
                    </b>
                    <span>
                      <i
                        style={{
                          width: (100 * c.games.length) / games + "%",
                        }}
                      />
                    </span>
                  </div>
                  <div className="lastGame">
                    {date(c.games[0].started, true)}
                    <small>Patch {c.games[0].patch}</small>
                  </div>
                </>
              ) : (
                <span className="unseen">
                  {tags[c.id] ? "Coach only" : "No games in scope"}
                </span>
              )}
              <span className={locks[c.id] ? "taken" : "free"}>
                {status(c.id)}
              </span>
              <select
                aria-label={"Coach tag for " + c.name}
                value={tags[c.id] || ""}
                className={tags[c.id] || ""}
                onChange={(e) =>
                  mark(c.id, e.target.value as Tags[string] | "")
                }
              >
                <option value="">No tag</option>
                <option>Comfort</option>
                <option>Avoid</option>
              </select>
            </div>
          ))}
          {!rows.length && (
            <p className="ledgerBlank">
              {!games
                ? "No eligible games. Check your history filters."
                : filter === "tagged"
                  ? "No matching tags. Use All to find a champion and assign a tag."
                  : "No matches. Try All or a different search."}
            </p>
          )}
        </section>
        <aside className="poolRail">
          <section className="panel">
            <h3>
              <GitBranch />
              Fearless draft
            </h3>
            <div className="branchInfo">
              <b>{branch}</b> · Game {game}
            </div>
            <div className="depthMeter" aria-hidden>
              {history.map((c) => (
                <i key={c.id} className={locks[c.id] ? "used" : ""} />
              ))}
            </div>
            <p>
              {open.length} open · {history.length - open.length} locked by
              picks or bans
            </p>
            <button className="link" onClick={() => navigate("draft")}>
              View draft <ArrowRight size={14} />
            </button>
          </section>
          <section className="panel">
            <h3>
              <TagIcon />
              Coach tags
            </h3>
            <p>
              Mark a comfort pick or a champion to avoid in planning. Search
              under All to tag champions outside the observed pool.
            </p>
            {flagged.map((c) => (
              <button
                key={c.id}
                className="flagRow"
                onClick={() =>
                  inspect(
                    history.find((x) => x.id === c.id) || { ...c, games: [] },
                  )
                }
              >
                <Portrait name={c.name} />
                {c.name}
                <span className={tags[c.id]}>{tags[c.id]}</span>
              </button>
            ))}
            <p>
              Saved on this device for {team} · {player}. Tags never affect
              counts or draft rules.
            </p>
          </section>
          <section className="panel">
            <h3>
              <Layers3 />
              By patch
            </h3>
            <p>Most played champions · games on each patch</p>
            {patches.map((p) => {
              const items = all.filter((x) => x.g.patch === p);
              const counts = new Map<string, number>();
              for (const { champ } of items)
                counts.set(champ.name, (counts.get(champ.name) || 0) + 1);
              const best = Math.max(...counts.values());
              const leaders = [...counts.keys()].filter(
                (k) => counts.get(k) === best,
              );
              return (
                <button
                  key={p}
                  className="patchRow"
                  onClick={() => patch({ patch: p, banned: null })}
                >
                  <b>{p}</b>
                  <span>
                    {leaders.join(", ")}
                    <small>
                      {best} / {items.length} {leaders.length > 1 ? "each" : ""}
                    </small>
                  </span>
                  <ChevronRight size={14} />
                </button>
              );
            })}
            {scope.patch && (
              <button
                className="link"
                onClick={() => patch({ patch: null, banned: null })}
              >
                Show all patches
              </button>
            )}
          </section>
        </aside>
      </div>
      <div className="foot row between">
        <span>
          {catalog.practice ? "Practice" : "GRID"} · {games} eligible games ·{" "}
          {result.unknown_end} missing end times excluded
        </span>
        <span>Before {scope.cutoff.slice(0, 16).replace("T", " ")} UTC</span>
      </div>
      {warning && <p role="alert">{warning}</p>}
      {detail && (
        <Modal
          title={detail.name + " · Pick history"}
          close={() => inspect(undefined)}
        >
          <div className="pickIntro">
            <Portrait name={detail.name} />
            <div>
              <b>
                {player} · {detail.games.length} of {games} games
              </b>
              <small>
                {status(detail.id)}
                {tags[detail.id] ? " · Coach tag · " + tags[detail.id] : ""}
              </small>
            </div>
          </div>
          {detail.games.map((g, i) => (
            <div key={i} className="pastPick">
              <div>
                {date(g.started, true)} · vs {g.opponent}
                <small>
                  Patch {g.patch} · {g.side} side
                </small>
              </div>
              <b>
                G{g.number} · #{g.seq}
              </b>
            </div>
          ))}
          {!detail.games.length && (
            <p>
              No recorded appearances in this scope. A coach tag adds this
              champion to the list without changing the pool size.
            </p>
          )}
          <p>
            {result.n
              ? player +
                " played " +
                detail.name +
                " in " +
                (reply?.count || 0) +
                " of " +
                result.n +
                " later responses to " +
                trigger +
                ". " +
                result.label +
                "."
              : "No later responses to " + trigger + " in this scope."}
          </p>
          {scope.trigger !== detail.id && !locks[detail.id] ? (
            <button className="primary" onClick={() => propose(detail.id)}>
              <Ban size={14} />
              Test {detail.name} ban vs {trigger}
            </button>
          ) : (
            <button className="secondary" onClick={() => navigate("tester")}>
              Open Stress Tester <ArrowRight size={14} />
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
