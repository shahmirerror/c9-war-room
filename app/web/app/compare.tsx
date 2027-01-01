import { useEffect, useState } from "react";
import { api, Result, ComparisonSnapshot } from "./data";
import { Branch, Reviewed, Side } from "./draft";
import { Portrait } from "./ui";

export function Comparison({
  branches,
  current,
  active,
  index,
  teams,
  names,
  result,
  triggerId,
  player,
  prepare,
}: {
  prepare: (snapshot: ComparisonSnapshot) => void;
  branches: Branch[];
  current: number;
  active: Reviewed;
  index: number;
  teams: Record<Side, string>;
  names: Record<string, string>;
  result?: Result;
  triggerId: string;
  player: string;
}) {
  const trigger = names[triggerId];
  const parent = branches.findIndex((b) => b.name === branches[current].parent);
  const [reference, choose] = useState(
    parent >= 0 && parent !== current
      ? parent
      : current === 0
        ? 1
        : current - 1,
  );
  const [other, setOther] = useState<Reviewed>();
  const [error, fail] = useState("");
  const [game, view] = useState(index);
  const [all, toggle] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fail("");
    api<Reviewed>("draft", branches[reference].series, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setOther(data);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [reference, branches]);
  const columns = [other, active];
  const common = other && Math.min(other.states.length, active.states.length);
  const g = Math.min(game, (common || 1) - 1);
  function snapshot(): ComparisonSnapshot {
    if (!other || !result) throw Error("Comparison is still loading.");
    return {
      game: g + 1,
      lines: [other, active].map((c, i) => {
        const { locks, turns } = c.states[g];
        const { actions } = c.series.games[g];
        const lock = locks[triggerId];
        const bans = actions.flatMap((id, j) =>
          turns[j].kind === "ban"
            ? [teams[turns[j].actor] + " " + names[id]]
            : [],
        );
        return {
          name: branches[i ? current : reference].name,
          turns: actions.length,
          bans: bans.join(" · ") || "None",
          open: result.history.filter((x) => !locks[x.id]).length,
          answers:
            result.pool
              .filter((x) => !locks[x.id])
              .map((x) => x.name)
              .join(", ") || "None observed",
          trigger: lock
            ? "G" + lock.game + " " + teams[lock.actor] + " " + lock.kind
            : "open",
        };
      }),
    };
  }
  const actions = columns.map((c) => c?.series.games[g].actions || []);
  return (
    <>
      <div className="compareTools">
        <label>
          Compare with
          <select
            value={reference}
            onChange={(e) => {
              setOther(undefined);
              choose(Number(e.target.value));
            }}
          >
            {branches.map(
              (b, i) =>
                i !== current && (
                  <option key={i} value={i}>
                    {b.name}
                  </option>
                ),
            )}
          </select>
        </label>
        <label>
          Shared game
          <select value={g} onChange={(e) => view(Number(e.target.value))}>
            {Array.from({ length: common || 1 }, (_, i) => (
              <option value={i} key={i}>
                Game {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !other ? (
        <p>Validating branch…</p>
      ) : (
        <>
          <p>
            {player} after {trigger} · {result?.n ?? "…"} historical responses.
            Availability uses each board through its last action in this game.
            {actions[0].length !== actions[1].length &&
              " One branch has more turns. Pending actions can still change the comparison."}
          </p>
          <div className="compareGrid">
            {[other, active].map((c, i) => {
              const branch = branches[i ? current : reference],
                state = c.states[g],
                line = c.series.games[g];
              const lock = state.locks[triggerId];
              const open = result?.pool.filter((x) => !state.locks[x.id]);
              const released = Object.keys(
                (i ? other : active).states[g].locks,
              ).filter((id) => !state.locks[id]);
              return (
                <section key={i} className="compareCard">
                  <span className="label">
                    {i ? "Active" : "Reference"} · BO{c.series.best_of}
                  </span>
                  <h3>{branch.name}</h3>
                  <small>
                    {teams[line.blue]} blue · {teams[line.first]} first pick
                  </small>
                  <small>
                    {line.actions.length}/20 actions ·{" "}
                    {line.winner ? teams[line.winner] + " won" : "Undecided"}
                  </small>
                  <b>
                    {trigger} ·{" "}
                    {lock
                      ? "G" +
                        lock.game +
                        " " +
                        teams[lock.actor] +
                        " " +
                        lock.kind
                      : "open"}
                  </b>
                  {result && (
                    <small>
                      {result.history.filter((x) => !state.locks[x.id]).length}/
                      {result.history.length} player champions open
                    </small>
                  )}
                  <b>Open answers · {open?.length ?? "…"}</b>
                  <div>
                    {!open
                      ? "Evidence unavailable"
                      : open
                          .map(
                            (a) =>
                              a.name + " (" + a.count + "/" + result?.n + ")",
                          )
                          .join(", ") || "None observed"}
                  </div>
                  <b>Only open here</b>
                  <div>
                    {released.map((id) => names[id]).join(", ") || "None"}
                  </div>
                </section>
              );
            })}
          </div>
          <button
            type="button"
            className="primary briefButton"
            disabled={!result}
            onClick={() => prepare(snapshot())}
          >
            Prepare brief
          </button>
          <div className="row between diffHead">
            <h3>{all ? "Draft order" : "Changed turns"}</h3>
            <button className="link" onClick={() => toggle(!all)}>
              {all ? "Changes only" : "All turns"}
            </button>
          </div>
          {active.states[g].turns.map((t, j) => {
            const changed =
              actions[0][j] !== actions[1][j] ||
              other.states[g].turns[j].actor !== t.actor;
            if (!all && !changed) return null;
            return (
              <div
                key={j}
                className={"compareGrid diffRow " + (changed ? "changed" : "")}
              >
                {[other, active].map((c, i) => {
                  const name = names[actions[i][j]];
                  return (
                    <div key={i}>
                      {name && <Portrait name={name} />}
                      <div>
                        <small>
                          #{j + 1} · {teams[c.states[g].turns[j].actor]}{" "}
                          {t.kind}
                        </small>
                        <strong>{name || "Pending"}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
          {!all &&
            JSON.stringify(actions[0]) === JSON.stringify(actions[1]) &&
            other.series.games[g].first === active.series.games[g].first && (
              <p>No turn differences in this game.</p>
            )}
        </>
      )}
    </>
  );
}
