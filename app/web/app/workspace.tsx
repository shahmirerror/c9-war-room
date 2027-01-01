import { useEffect, useState } from "react";
import {
  ArrowRight,
  Ban,
  Check,
  Columns2,
  Crosshair,
  GitFork,
  History,
  LockKeyhole,
  Plus,
  Search,
  Undo2,
  Trophy,
  Trash2,
} from "lucide-react";
import { api, Catalog, date, Result, Scope, ComparisonSnapshot } from "./data";
import {
  blank,
  Example,
  fork,
  Game,
  Lock,
  Side,
  sides,
  useBook,
} from "./draft";
import { ChampionPool, DraftWarnings } from "./pool";
import { useCoachTags, type View } from "./scouting";
import { Comparison } from "./compare";
import { Modal, Portrait } from "./ui";

type Props = {
  prepare: (snapshot: ComparisonSnapshot) => void;
  viewMode: View;
  catalog: Catalog;
  scope: Scope;
  result?: Result;
  team: string;
  player: string;
  trigger: string;
  patch: (change: Partial<Scope>) => void;
  navigate: (destination: View) => void;
};

function ReplayList({
  scope,
  team,
  load,
  busy,
}: {
  scope: Scope;
  team: string;
  load: (ex: Example) => void;
  busy: boolean;
}) {
  const [examples, set] = useState<Example[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    api<Example[]>("replays", scope, ctrl.signal)
      .then((x) => {
        if (!ctrl.signal.aborted) set(x);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [scope]);
  return (
    <>
      <p>
        Complete {scope.revision.startsWith("practice-") ? "Studio" : "Cloud9"}{" "}
        vs {team} series before {date(scope.cutoff, true)} (UTC), excluding the
        target series. Player, patch, side and game filters apply only to the
        Stress Tester.
      </p>
      {!examples ? (
        <p>{error || "Reviewing series…"}</p>
      ) : examples.length === 0 ? (
        <p>
          No eligible series. Start a new draft or choose a different opponent.
        </p>
      ) : (
        examples.map((ex) => (
          <button
            disabled={busy}
            key={ex.id}
            className="replayChoice"
            onClick={() => load(ex)}
          >
            <History size={16} />
            <b>{date(ex.date, true)}</b> BO{ex.series.best_of} ·{" "}
            {ex.series.games.length} games <ArrowRight size={15} />
          </button>
        ))
      )}
    </>
  );
}

export function DraftWorkspace({
  prepare,
  viewMode,
  catalog,
  scope,
  result,
  team,
  player,
  trigger,
  patch,
  navigate,
}: Props) {
  const coach = useCoachTags(scope);
  const visible = viewMode === "draft";
  const { open, error, volatile, busy, update, activate, view, add, start } =
    useBook(scope.team, catalog.revision);
  const [query, search] = useState(""),
    [locked, showLocks] = useState(false);
  const [modal, show] = useState(""),
    [title, rename] = useState(""),
    [best, format] = useState<3 | 5>(3),
    [keep, retain] = useState(0);
  const names = Object.fromEntries(
    catalog.champions.map((x) => [x.id, x.name]),
  );
  const sourceLabel = catalog.practice ? "Practice" : "GRID";
  const teams = {
    home: catalog.practice
      ? "Studio"
      : scope.team === "47351"
        ? "Practice team"
        : "C9",
    away: team,
  };
  if (!open)
    return viewMode === "tester" ? null : (
      <div className="panel pad">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="secondary" onClick={start}>
              Start fresh in memory
            </button>
          </>
        ) : (
          "Checking draft order…"
        )}
      </div>
    );
  const { book, review, index } = open;
  const { branches, current } = book;
  const branch = branches[current],
    { series } = review,
    game = series.games[index],
    state = review.states[index];
  const { turns, locks, score, finished } = state;
  const count = game.actions.length,
    next = turns[count];
  const mutable = index === series.games.length - 1 && !branch.source;
  const drafting = mutable && !game.winner && !!next;
  const showBan = scope.banned && names[scope.banned];
  const pool =
    result?.pool
      .slice()
      .sort((a, b) => Number(!!locks[a.id]) - Number(!!locks[b.id])) || [];
  const available = pool.filter((a) => !locks[a.id]);
  function reason(lock: Lock) {
    return (
      "G" +
      lock.game +
      " · " +
      teams[lock.actor] +
      " " +
      lock.kind +
      " #" +
      lock.turn
    );
  }
  if (viewMode === "pool")
    return result ? (
      <ChampionPool
        key={scope.player}
        {...{
          catalog,
          scope,
          player,
          team,
          trigger,
          result,
          patch,
          navigate,
          locks,
          reason,
          coach,
        }}
        branch={branch.name}
        game={index + 1}
      />
    ) : null;
  if (!visible) {
    if (!count && !index) return null;
    return (
      <div className="dock panel">
        <span>
          <strong>
            {branch.name} · G{index + 1}
          </strong>{" "}
          {result && (
            <>
              {available.length}/{pool.length} observed answers open on board
              {pool.some((a) => locks[a.id]) && (
                <small>
                  {pool
                    .filter((a) => locks[a.id])
                    .map((a) => a.name + " · " + reason(locks[a.id]))
                    .join(" / ")}
                </small>
              )}
            </>
          )}
        </span>
        <button className="link" onClick={() => navigate("draft")}>
          Return to draft <ArrowRight size={14} />
        </button>
      </div>
    );
  }
  function clear() {
    search("");
    showLocks(false);
    show("");
  }
  function openFork(at: number) {
    retain(at);
    rename(uniqueName("Line " + (branches.length + 1)));
    show("Fork branch");
  }
  function uniqueName(base: string) {
    let name = base,
      i = 2;
    while (branches.some((b) => b.name === name))
      name = base + " (" + i++ + ")";
    return name;
  }
  async function edit(change: Partial<Game>) {
    if (!mutable || busy) return;
    if (
      await update({
        ...series,
        games: [...series.games.slice(0, index), { ...game, ...change }],
      })
    )
      clear();
  }
  async function commit(id: string) {
    if (!drafting || locks[id] || busy) return;
    await edit({ actions: [...game.actions, id] });
  }
  async function undo() {
    if (game.winner) await edit({ winner: null });
    else if (count) await edit({ actions: game.actions.slice(0, -1) });
    else if (
      index &&
      (await update({ ...series, games: series.games.slice(0, index) }))
    )
      clear();
  }
  function slot(i: number) {
    const turn = turns[i],
      id = game.actions[i],
      name = names[id],
      active = count === i;
    const label =
      "#" +
      (i + 1) +
      " " +
      teams[turn.actor] +
      " " +
      turn.kind +
      " " +
      (name || "");
    return (
      <button
        key={i}
        type="button"
        disabled={!id || busy}
        title={name ? label + " · Fork or inspect" : label}
        aria-label={label}
        onClick={() => openFork(i)}
        className={
          "draftSlot " +
          turn.kind +
          (active ? " now" : "") +
          (name ? " filled" : "")
        }
      >
        {name ? (
          <Portrait name={name} />
        ) : (
          <span>
            {turn.kind === "ban" ? <Ban size={15} /> : <Plus size={18} />}
          </span>
        )}
        <small>{i + 1}</small>
        {turn.kind === "pick" && (
          <b>{name || (active ? "Pick now" : "Pick")}</b>
        )}
      </button>
    );
  }
  function sideCard(side: Side) {
    const slots = (kind: string) =>
      turns.map((t, i) =>
        t.actor === side && t.kind === kind ? slot(i) : null,
      );
    return (
      <section
        key={side}
        className={"teamCard " + (game.blue === side ? "blue" : "red")}
      >
        <div className="teamTitle">
          <i />
          <strong>{teams[side]}</strong>
          <span>{game.blue === side ? "Blue" : "Red"} side</span>
          {game.first === side && <em>First pick</em>}
        </div>
        <div className="pickSlots">{slots("pick")}</div>
        <div className="banSlots">
          <span className="label">Bans</span>
          {slots("ban")}
        </div>
      </section>
    );
  }
  const term = query.trim().toLowerCase();
  const matches = catalog.champions.filter((x) =>
    x.name.toLowerCase().includes(term),
  );
  const filtered = matches.filter((x) => !!locks[x.id] === locked);
  const restricted = !locked && term ? matches.filter((x) => locks[x.id]) : [];
  const duplicate = branches.some(
    (b) => b.name.toLowerCase() === title.trim().toLowerCase(),
  );
  const proposed = scope.banned;
  const canApply =
    drafting &&
    next.kind === "ban" &&
    next.actor === "home" &&
    proposed &&
    !locks[proposed];
  const carried = Object.values(locks).filter((l) => l.game < index + 1).length;
  const triggerLock = locks[scope.trigger];
  const canTrigger =
    drafting && next.kind === "pick" && next.actor === "home" && !triggerLock;
  const canFork = modal === "Fork branch";
  return (
    <div className="draftArea">
      <div className="draftBar">
        <div className="draftGroup">
          <select
            aria-label="Active branch"
            disabled={busy}
            value={current}
            onChange={async (e) => {
              if (await activate({ ...book, current: Number(e.target.value) }))
                clear();
            }}
          >
            {branches.map((b, i) => (
              <option value={i} key={i}>
                {b.name}
              </option>
            ))}
          </select>
          {branches.length > 1 && (
            <button
              disabled={busy}
              className="iconBtn"
              aria-label="Delete branch"
              onClick={() => show("Delete branch")}
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              rename(uniqueName("Series " + (branches.length + 1)));
              format(series.best_of);
              show("New series");
            }}
          >
            <Plus size={15} />
            New series
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => show("Load " + sourceLabel + " replay")}
          >
            <History size={15} />
            Load replay
          </button>
        </div>
        <div className="draftGroup">
          <button
            className="secondary"
            disabled={busy || !mutable || (!count && !index)}
            onClick={undo}
          >
            <Undo2 size={15} />
            Undo
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => openFork(count)}
          >
            <GitFork size={15} />
            Fork
          </button>
          <button
            className="primary"
            disabled={busy || branches.length < 2}
            title="Create a second branch to compare"
            onClick={() => show("Compare branches")}
          >
            <Columns2 size={15} />
            Compare
          </button>
        </div>
      </div>
      {error && !modal && <p role="alert">{error}</p>}
      {volatile && (
        <p role="alert">
          Browser storage unavailable. Changes are in memory only.
        </p>
      )}
      <div className="draftLayout">
        <div className="draftLeft">
          <section className="panel seriesBoard">
            <div className="scoreBar">
              <select
                aria-label="Series format"
                value={series.best_of}
                disabled={busy || !!count || !!index || !mutable}
                onChange={(e) =>
                  update({
                    ...series,
                    best_of: Number(e.target.value) as 3 | 5,
                  })
                }
              >
                <option value="3">BO3</option>
                <option value="5">BO5</option>
              </select>
              <div className="gameTabs">
                {Array.from({ length: series.best_of }, (_, i) => (
                  <button
                    key={i}
                    disabled={busy || !series.games[i]}
                    aria-pressed={i === index}
                    onClick={() => {
                      view(i);
                      clear();
                    }}
                  >
                    G{i + 1}
                  </button>
                ))}
              </div>
              <span className="score">
                {teams.home}{" "}
                <b>
                  {score.home} – {score.away}
                </b>{" "}
                {team}
              </span>
            </div>
            <div className="teamGrid">{sides.map(sideCard)}</div>
            {drafting && !count && (
              <div className="draftSettings">
                <label>
                  {teams.home} side
                  <select
                    aria-label="Map side"
                    disabled={busy}
                    value={game.blue}
                    onChange={(e) => edit({ blue: e.target.value as Side })}
                  >
                    <option value="home">Blue</option>
                    <option value="away">Red</option>
                  </select>
                </label>
                <label>
                  First pick
                  <select
                    aria-label="First pick"
                    disabled={busy}
                    value={game.first}
                    onChange={(e) => edit({ first: e.target.value as Side })}
                  >
                    {sides.map((side) => (
                      <option key={side} value={side}>
                        {teams[side]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {!drafting && (
              <div className="outcome">
                {game.winner ? (
                  <>
                    <Trophy size={17} />
                    <strong>
                      {teams[game.winner]} won{" "}
                      {finished ? "the series" : "game " + (index + 1)}
                    </strong>
                  </>
                ) : (
                  <strong>Who won game {index + 1}?</strong>
                )}
                {!mutable ? (
                  <button className="secondary" onClick={() => openFork(0)}>
                    Fork from this game
                  </button>
                ) : game.winner ? (
                  !finished && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          await update({
                            ...series,
                            games: [...series.games, blank()],
                          })
                        )
                          clear();
                      }}
                    >
                      Start game {index + 2} <ArrowRight size={15} />
                    </button>
                  )
                ) : (
                  sides.map((s) => (
                    <button
                      key={s}
                      className="secondary"
                      disabled={busy}
                      onClick={() => edit({ winner: s })}
                    >
                      {teams[s]} win
                    </button>
                  ))
                )}
              </div>
            )}
          </section>
          {branch.source && (
            <p className="draftHint">
              {sourceLabel} replay · Series {branch.source} · Select any action
              to fork before it.
            </p>
          )}
          <section className="panel championPanel">
            <div className="turnBar">
              <div aria-live="polite">
                {drafting ? (
                  <>
                    <span className="label">Turn {count + 1} / 20</span>
                    <h3>
                      {teams[next.actor]} {next.kind}
                    </h3>
                  </>
                ) : (
                  <h3>Champion pool</h3>
                )}
              </div>
              <label className="champSearch">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search champions"
                  aria-label="Search champions"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            <div className="poolTabs">
              <button aria-pressed={!locked} onClick={() => showLocks(false)}>
                Available ·{" "}
                {catalog.champions.length - Object.keys(locks).length}
              </button>
              <button aria-pressed={locked} onClick={() => showLocks(true)}>
                <LockKeyhole size={13} />
                Locked · {Object.keys(locks).length}
              </button>
              <span>{carried} from prior games</span>
            </div>
            <div
              className={"champGrid" + (locked ? " lockList" : "")}
              key={String(locked) + query}
            >
              {filtered.map((c) => (
                <button
                  key={c.id}
                  disabled={busy || !drafting || locked}
                  aria-label={
                    locked
                      ? c.name + " · " + reason(locks[c.id])
                      : "Lock " + c.name
                  }
                  onClick={() => commit(c.id)}
                >
                  <Portrait name={c.name} lazy />
                  <span>
                    {c.name}
                    {locked && <small>{reason(locks[c.id])}</small>}
                  </span>
                </button>
              ))}
              {restricted.map((x) => (
                <p className="lockWarning" key={x.id}>
                  <LockKeyhole size={13} /> {x.name} · {reason(locks[x.id])}
                </p>
              ))}
              {!filtered.length && !restricted.length && (
                <p>
                  {query
                    ? "No matches in this tab."
                    : "No locked champions yet."}
                </p>
              )}
            </div>
          </section>
        </div>
        <aside className="panel scout">
          <div className="scoutHead">
            <span className="eyebrow">
              <Crosshair size={15} />
              Draft Stress Tester
            </span>
            <h2>
              <Portrait name={trigger} />
              {player} <span>vs</span> {trigger}
            </h2>
            <p>
              {triggerLock
                ? trigger + " · " + reason(triggerLock)
                : "Hypothetical trigger · " + trigger + " is open"}
            </p>
            {canTrigger && (
              <button
                className="link"
                disabled={busy}
                onClick={() => commit(scope.trigger)}
              >
                Pick {trigger} <ArrowRight size={14} />
              </button>
            )}
          </div>
          <div className="scoutBody">
            {result ? (
              <>
                <DraftWarnings
                  {...{ scope, result, locks, trigger, player, names, coach }}
                  game={index + 1}
                  openPool={() => navigate("pool")}
                />
                <div className="row between">
                  <b>{result.n} later responses</b>
                  <small>{result.label}</small>
                </div>
                <p>
                  {available.length} of {pool.length} observed champions open
                </p>
                {pool.map((a) => (
                  <div
                    key={a.id}
                    className={"draftAnswer" + (locks[a.id] ? " closed" : "")}
                  >
                    <Portrait name={a.name} />
                    <div>
                      <b>{a.name}</b>
                      {coach.tags[a.id] && (
                        <small>Coach · {coach.tags[a.id]}</small>
                      )}
                      <small>
                        {locks[a.id] ? reason(locks[a.id]) : "Open"}
                      </small>
                    </div>
                    <span>
                      {a.count} / {result.n}
                    </span>
                    {drafting &&
                      !locks[a.id] &&
                      ((next.actor === "home" && next.kind === "ban") ||
                        (next.actor === "away" && next.kind === "pick")) && (
                        <button
                          className="link"
                          disabled={busy}
                          aria-label={next.kind + " " + a.name}
                          onClick={() => commit(a.id)}
                        >
                          {next.kind}
                        </button>
                      )}
                  </div>
                ))}
                {!pool.length && (
                  <p>Try another trigger or broaden the history filters.</p>
                )}
                {showBan && proposed && (
                  <div className="proposal">
                    <b>Tester proposal · {showBan}</b>
                    {canApply ? (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => commit(proposed)}
                      >
                        Apply ban
                      </button>
                    ) : (
                      <p>
                        {locks[proposed]
                          ? reason(locks[proposed])
                          : "Apply on a " + teams.home + " ban turn."}
                      </p>
                    )}
                  </div>
                )}
                <p>Locks change availability. Historical counts stay fixed.</p>
              </>
            ) : (
              <p>Waiting for match evidence…</p>
            )}
            <button className="secondary" onClick={() => navigate("tester")}>
              Inspect evidence <ArrowRight size={14} />
            </button>
          </div>
          <div className="draftHelp">
            <h4>
              <LockKeyhole size={14} />
              Fearless rules
            </h4>
            <p>
              Each pick locks that champion for both teams for the rest of the
              series. Bans reset next game.
            </p>
            <p>Select a filled slot to fork before it or test a pick.</p>
          </div>
        </aside>
      </div>
      <div className="foot row between">
        <span>
          <Check size={14} />
          {volatile ? "In memory" : "Autosaved on this device"} ·{" "}
          {branches.length} {branches.length === 1 ? "branch" : "branches"} for{" "}
          {team}
        </span>
        <span>
          {sourceLabel} · {catalog.champions.length} observed champions · Before{" "}
          {scope.cutoff.slice(0, 16).replace("T", " ")} UTC
        </span>
      </div>
      {modal && (
        <Modal
          title={modal}
          close={() => show("")}
          wide={modal === "Compare branches"}
        >
          {error && <p role="alert">{error}</p>}
          {modal === "Compare branches" && (
            <Comparison
              {...{
                branches,
                current,
                teams,
                names,
                result,
                triggerId: scope.trigger,
                player,
                index,
              }}
              prepare={(snapshot) => {
                show("");
                prepare(snapshot);
              }}
              active={review}
            />
          )}
          {modal === "Load " + sourceLabel + " replay" && (
            <ReplayList
              scope={scope}
              team={team}
              busy={busy}
              load={async (ex) => {
                const existing = branches.findIndex((b) => b.source === ex.id);
                if (
                  existing >= 0
                    ? await activate({ ...book, current: existing }, 0)
                    : await add({
                        name: uniqueName(
                          sourceLabel + " · " + date(ex.date, true),
                        ),
                        series: ex.series,
                        source: ex.id,
                      })
                )
                  clear();
              }}
            />
          )}
          {modal === "Delete branch" && (
            <>
              <p>
                Remove “{branch.name}” from this browser? Other branches will
                stay intact.
              </p>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  if (
                    await activate({
                      branches: branches.filter((_, i) => i !== current),
                      current: 0,
                    })
                  )
                    clear();
                }}
              >
                Remove branch
              </button>
            </>
          )}
          {(canFork || modal === "New series") && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!title.trim() || duplicate || busy) return;
                if (
                  await add({
                    name: title.trim(),
                    parent: canFork ? branch.name : undefined,
                    series: canFork
                      ? fork(series, index, keep)
                      : {
                          best_of: best,
                          games: [blank()],
                          revision: catalog.revision,
                        },
                  })
                )
                  clear();
              }}
            >
              <label>
                Branch name
                <input
                  required
                  maxLength={45}
                  value={title}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              {duplicate && <p role="alert">Choose a different branch name.</p>}
              {canFork ? (
                <>
                  <label>
                    Game {index + 1} · Start editing
                    <select
                      value={keep}
                      onChange={(e) => retain(Number(e.target.value))}
                    >
                      {game.actions.map((id, i) => (
                        <option value={i} key={i}>
                          Before #{i + 1} · {teams[turns[i].actor]}{" "}
                          {turns[i].kind} {names[id]}
                        </option>
                      ))}
                      <option value={count}>
                        {count ? "After #" + count : "Before the opening ban"}
                      </option>
                    </select>
                  </label>
                  <p>
                    Keep earlier games and {keep} actions in game {index + 1}.
                    Rebuild the rest in the new branch. “{branch.name}” stays
                    intact.
                  </p>
                  {turns[keep]?.kind === "pick" &&
                    turns[keep].actor === "home" &&
                    game.actions[keep] && (
                      <p>
                        <button
                          className="link"
                          type="button"
                          onClick={() => {
                            patch({
                              trigger: game.actions[keep],
                              banned: null,
                            });
                            show("");
                          }}
                        >
                          <Crosshair size={15} />
                          Test {names[game.actions[keep]]} as trigger without
                          forking
                        </button>
                      </p>
                    )}
                </>
              ) : (
                <label>
                  Format
                  <select
                    value={best}
                    onChange={(e) => format(Number(e.target.value) as 3 | 5)}
                  >
                    <option value="3">Best of 3</option>
                    <option value="5">Best of 5</option>
                  </select>
                </label>
              )}
              <button
                className="primary"
                disabled={busy || duplicate || !title.trim()}
              >
                {canFork ? "Create branch" : "Start series"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
