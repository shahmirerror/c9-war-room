"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  GitBranch,
  Layers3,
  Ban,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Crosshair,
  Database,
  History,
  Info,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
  CalendarDays,
  BookOpen,
  ChartNoAxesColumn,
} from "lucide-react";
import {
  api,
  art,
  Catalog,
  ComparisonSnapshot,
  date,
  Match,
  Plan,
  plans,
  preset,
  PRESET,
  Result,
  Scope,
} from "./data";
import { Modal, Picker, Portrait, Timeline } from "./ui";

import type { View } from "./scouting";
import { DraftWorkspace } from "./workspace";

const storageError =
  "Local storage is unavailable. Print a copy before closing.";
function initialScope(c: Catalog): Scope {
  if (location.hash === "#draft" || location.hash === "#pool") {
    try {
      const saved: Scope = JSON.parse(
        sessionStorage.getItem("draft-scope") || "null",
      );
      if (
        saved?.revision === c.revision &&
        c.teams.some((t) => t.id === saved.team) &&
        c.players.some((p) => p.id === saved.player && p.team === saved.team) &&
        c.champions.some((x) => x.id === saved.trigger) &&
        typeof saved.cutoff === "string" &&
        !isNaN(Date.parse(saved.cutoff))
      )
        return saved;
    } catch {
      /* Use the FlyQuest preset if tab storage is unavailable. */
    }
  }
  return preset(c);
}
function Logo() {
  return (
    <svg viewBox="0 0 46 40" className="logo" fill="currentColor" aria-hidden>
      <path d="M1 18 30 2 20 14l-10 6 8 5-4 5z" />
      <path d="m17 30 6-8-6-3L39 7l-9 12-4 1 4 2-8 11z" />
      <path d="m25 35 8-11 10-11-5 15-9 10z" />
    </svg>
  );
}
export default function Home() {
  const [view, setView] = useState<View>("tester");
  const draft = view === "draft",
    pool = view === "pool";
  useEffect(() => {
    const sync = () =>
      setView(
        location.hash === "#draft"
          ? "draft"
          : location.hash === "#pool"
            ? "pool"
            : "tester",
      );
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function navigate(destination: View) {
    show("");
    location.hash = destination;
    setView(destination);
    window.scrollTo(0, 0);
  }
  const [comparison, attach] = useState<ComparisonSnapshot>();
  const [printNotes, includeNotes] = useState(false);
  const [catalog, setCatalog] = useState<Catalog>(),
    [scope, setScope] = useState<Scope>(),
    [result, setResult] = useState<Result>();
  const [error, fail] = useState(""),
    [storage, storageFail] = useState("");
  const [modal, show] = useState(""),
    [match, inspect] = useState<Match>(),
    [focus, filter] = useState(""),
    [early, toggle] = useState(false);
  const [saved, setSaved] = useState<Plan[]>([]),
    [note, write] = useState(""),
    [owner, assign] = useState(""),
    [current, selectPlan] = useState<Plan>();
  const [title, rename] = useState(""),
    [toast, notify] = useState(""),
    [retry, refresh] = useState(0);
  useEffect(() => {
    api<Catalog>("catalog")
      .then((c) => {
        setCatalog(c);
        setScope(initialScope(c));
        plans(c.practice)
          .then(setSaved)
          .catch(() => storageFail(storageError));
      })
      .catch((e) => fail(e.message));
  }, []);
  useEffect(() => {
    if (!scope || view === "tester") return;
    try {
      sessionStorage.setItem("draft-scope", JSON.stringify(scope));
    } catch {
      /* The board can still run in memory. */
    }
  }, [view, scope]);
  useEffect(() => {
    if (!scope) return;
    const ctrl = new AbortController();
    setResult(undefined);
    fail("");
    api<Result>("stress", scope, ctrl.signal)
      .then((x) => {
        if (!ctrl.signal.aborted) setResult(x);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [scope, retry]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  if (!catalog || !scope)
    return (
      <main className="empty">
        <Logo />
        <h2>C9 War Room</h2>
        <p>{error || "Loading the draft index…"}</p>
        {error && (
          <button className="primary" onClick={() => location.reload()}>
            Retry
          </button>
        )}
      </main>
    );
  const c = catalog,
    s = scope,
    r = result;
  const team = c.teams.find((t) => t.id === s.team)!.name,
    roster = c.players.filter((p) => p.team === s.team);
  const player = roster.find((p) => p.id === s.player)!.name,
    trigger = c.champions.find((x) => x.id === s.trigger)!.name;
  const ban = c.champions.find((x) => x.id === s.banned)?.name;
  const extra = [s.patch, s.side, s.game].filter(Boolean).length;
  const matches =
    r?.matches.filter((m) => !focus || m.champion === focus) || [];
  function patch(change: Partial<Scope>) {
    if (Object.keys(change).some((k) => k !== "banned")) {
      selectPlan(undefined);
      attach(undefined);
      write("");
      assign("");
      rename("");
      includeNotes(false);
    }
    setResult(undefined);
    setScope({ ...s, ...change });
    filter("");
    toggle(false);
  }
  function reset() {
    patch(preset(c));
    selectPlan(undefined);
    write("");
    assign("");
    rename("");
    notify(
      c.practice ? "Practice example restored" : "FlyQuest example restored",
    );
  }
  function load(p: Plan) {
    if (p.scope.revision !== c.revision) {
      show("");
      notify("Saved data revision differs. Rebuild the original snapshot.");
      return;
    }
    navigate("tester");
    patch(p.scope);
    selectPlan(p);
    attach(p.comparison);
    write(p.note);
    assign(p.owner);
    rename(p.title);
    show("");
  }
  async function save() {
    const p = {
      title: title.trim() || player + " vs " + trigger,
      id: current?.id || crypto.randomUUID(),
      date: new Date().toISOString(),
      note,
      owner,
      scope: s,
      comparison,
    };
    try {
      setSaved(await plans(c.practice, p));
      selectPlan(p);
      show("");
      notify("Plan saved on this device");
    } catch {
      storageFail(storageError);
    }
  }
  function prepare(snapshot: ComparisonSnapshot) {
    selectPlan(undefined);
    attach(snapshot);
    includeNotes(false);
    assign("");
    write("");
    rename(
      (team + " · " + player + " vs " + trigger + " · G" + snapshot.game).slice(
        0,
        70,
      ),
    );
    show("save");
  }
  function openSave() {
    includeNotes(false);
    if (!current) rename(player + " vs " + trigger);
    show("save");
  }
  return (
    <>
      <header>
        <div className="container topbar">
          <div className="brand">
            <Logo />
            <strong>
              {!c.practice && "C9 "}
              <span>WAR ROOM</span>
            </strong>
          </div>
          <nav>
            <button
              className={view === "tester" ? "active" : ""}
              onClick={() => navigate("tester")}
            >
              <Crosshair size={17} />
              Stress tester
            </button>
            <button
              className={pool ? "active" : ""}
              onClick={() => navigate("pool")}
            >
              <Layers3 size={17} />
              Champion pool
            </button>
            <button
              className={draft ? "active" : ""}
              onClick={() => navigate("draft")}
            >
              <GitBranch size={17} />
              Fearless draft
            </button>
            <button onClick={() => show("plans")}>
              <Bookmark size={17} />
              Saved plans{saved.length > 0 && <em>{saved.length}</em>}
            </button>
          </nav>
          <button className="status" onClick={() => show("info")}>
            <i />
            {c.practice ? "Synthetic data" : "GRID connected"}
          </button>
          <button
            className="iconBtn help"
            aria-label="How it works"
            onClick={() => show("info")}
          >
            <CircleHelp size={19} />
          </button>
        </div>
      </header>
      <main className="container">
        {c.practice && (
          <div className="practiceNote">
            Practice mode · Fictional teams and drafts
            {process.env.NEXT_PUBLIC_PRACTICE_ONLY === "1" && (
              <a className="watchDemo" href="/demo">
                ▶ Watch demo · 1:35
              </a>
            )}
          </div>
        )}
        <section className="heading row between">
          {pool ? (
            <>
              <h1>Champion Pool</h1>
              <button className="secondary" onClick={() => navigate("draft")}>
                <GitBranch size={15} />
                Open draft <ArrowRight size={14} />
              </button>
            </>
          ) : draft ? (
            <>
              <h1>Fearless Draft</h1>
              <button className="secondary" onClick={() => navigate("tester")}>
                <Crosshair size={16} />
                Stress tester <ArrowRight size={15} />
              </button>
            </>
          ) : (
            <>
              <h1>Draft Stress Tester</h1>
              <div className="row tools">
                <button className="ghost" onClick={reset}>
                  <RotateCcw size={15} />
                  Reset<span className="desktop"> example</span>
                </button>
                <button className="primary" disabled={!r} onClick={openSave}>
                  <BookmarkPlus size={16} />
                  Save plan
                </button>
              </div>
            </>
          )}
        </section>

        <section className="inputs">
          <Picker
            label="Opponent"
            kind="team"
            items={c.teams.filter((t) => !c.practice || t.id !== "studio")}
            value={s.team}
            onSelect={(team) =>
              patch({
                team,
                player: c.practice
                  ? team === "harbor"
                    ? "harbor-Piper"
                    : "summit-Vale"
                  : c.players.find((x) => x.team === team)!.id,
                trigger: c.practice
                  ? team === "harbor"
                    ? "anchor"
                    : "ember"
                  : s.trigger,
                banned: null,
              })
            }
          />
          <Picker
            label="Player"
            kind="player"
            items={roster}
            value={s.player}
            onSelect={(player) => patch({ player, banned: null })}
          />
          {pool ? (
            <button
              className="selectButton poolPatch"
              onClick={() => show("filters")}
            >
              <span className="label">Patch</span>
              <span className="choice">
                {s.patch || "All patches"}
                <ChevronDown size={15} />
              </span>
            </button>
          ) : (
            <Picker
              label="Trigger pick"
              kind="champion"
              items={c.champions}
              value={s.trigger}
              onSelect={(trigger) => patch({ trigger, banned: null })}
            />
          )}
          <button className="selectButton" onClick={() => show("filters")}>
            <span className="label">Cutoff · UTC</span>
            <span className="choice">
              <CalendarDays size={17} />
              {date(s.cutoff, true)}
              <ChevronDown size={15} />
            </span>
          </button>
          <button
            className="secondary filterBtn"
            onClick={() => show("filters")}
          >
            <SlidersHorizontal size={16} />
            Filters{extra > 0 && <em>{extra}</em>}
          </button>
        </section>
        {!!extra && (
          <div className="row tags">
            {[
              s.patch && "Patch " + s.patch,
              s.side && s.side + " side",
              s.game && "Game " + s.game,
            ]
              .filter(Boolean)
              .map((x) => (
                <span key={x}>{x}</span>
              ))}
            <button
              className="link"
              onClick={() => patch({ patch: null, side: null, game: null })}
            >
              Clear filters
            </button>
          </div>
        )}
        {error && (
          <section className="panel pad">
            <p role="alert">{error}</p>
            <button className="secondary" onClick={() => refresh(retry + 1)}>
              Retry
            </button>
          </section>
        )}
        <DraftWorkspace
          key={s.team}
          prepare={prepare}
          viewMode={view}
          catalog={c}
          scope={s}
          result={r}
          team={team}
          player={player}
          trigger={trigger}
          patch={patch}
          navigate={navigate}
        />
        {!draft && !r && !error && (
          <div role="status" className="empty">
            Reviewing earlier drafts…
          </div>
        )}
        {view === "tester" && r && (
          <>
            {comparison && (
              <div className="panel dock">
                <span>
                  Brief comparison · G{comparison.game} ·{" "}
                  {comparison.lines.map((l) => l.name).join(" vs ")}
                </span>
                <button className="link" onClick={openSave}>
                  Review brief <ArrowRight size={14} />
                </button>
              </div>
            )}
            <div className="grid">
              <section className="panel analysis">
                <div
                  className="hero"
                  style={{
                    backgroundImage: "url(" + art(trigger, "jpg") + ")",
                  }}
                >
                  <div className="heroCopy">
                    <span className="eyebrow">
                      <Crosshair size={14} />
                      Matchup analysis
                    </span>
                    <h2>
                      {player} <i>vs</i> {trigger}
                    </h2>
                    <p>
                      {team} <span>·</span>{" "}
                      {s.patch ? "Patch " + s.patch : "All patches"}
                    </p>
                  </div>
                </div>
                <div className="metrics">
                  {[
                    [r.games, "Player games"],
                    [r.exposures, "Opposing " + trigger + " picks"],
                    [r.n, "Later responses"],
                  ].map(([n, label], i) => (
                    <div key={i}>
                      <b>{n}</b>
                      <span>{label}</span>
                      {i < 2 && <ChevronRight size={16} />}
                    </div>
                  ))}
                </div>
                <div className="pool">
                  <div className="row between">
                    <h3>
                      <ChartNoAxesColumn />
                      Response pool
                    </h3>
                    <span className={"sample " + (r.n >= 10 ? "enough" : "")}>
                      <Info size={13} />
                      {r.label}
                    </span>
                  </div>
                  <p>
                    Champions locked for {player} after an opposing {trigger}{" "}
                    pick.
                  </p>
                  <div className="responses">
                    {r.pool.map((a) => (
                      <div
                        key={a.id}
                        className={
                          "answer " +
                          (a.blocked ? "blocked " : "") +
                          (focus === a.id ? "selected" : "")
                        }
                      >
                        <button
                          className="answerMain"
                          aria-label={"Show " + a.name + " matches"}
                          aria-pressed={focus === a.id}
                          onClick={() => {
                            filter(focus === a.id ? "" : a.id);
                            toggle(false);
                          }}
                        >
                          <Portrait name={a.name} />
                          <b>{a.name}</b>
                          <span className="track">
                            <span
                              style={{ width: (100 * a.count) / r.n + "%" }}
                            />
                          </span>
                          <span className="ratio">
                            {a.count} <span>/ {r.n}</span>
                          </span>
                        </button>
                        <button
                          className="ban"
                          aria-pressed={a.blocked}
                          aria-label={
                            (a.blocked ? "Undo ban on " : "Test ban on ") +
                            a.name
                          }
                          title={
                            a.blocked
                              ? "Remove proposed ban"
                              : "Test ban on " + a.name
                          }
                          onClick={() =>
                            patch({ banned: a.blocked ? null : a.id })
                          }
                        >
                          {a.blocked ? <X size={15} /> : <Ban size={15} />}
                        </button>
                      </div>
                    ))}
                    {!r.n && (
                      <div className="empty">
                        No later locks in this scope. Try another trigger or
                        broaden your filters.
                      </div>
                    )}
                  </div>
                  {ban ? (
                    <div className="experiment">
                      <div className="row between">
                        <b>Proposed ban · {ban}</b>
                        <button
                          className="link"
                          onClick={() => patch({ banned: null })}
                        >
                          Undo
                        </button>
                      </div>
                      <button
                        className="link"
                        onClick={() => navigate("draft")}
                      >
                        Try in Fearless draft <ArrowRight size={14} />
                      </button>
                      <p>
                        {r.pool
                          .filter((a) => !a.blocked)
                          .map((a) => a.name)
                          .join(", ") || "No other observed responses"}{" "}
                        {r.pool.length > 1
                          ? "still available in this single-ban test."
                          : ""}{" "}
                        Historical counts stay fixed.
                      </p>
                    </div>
                  ) : (
                    !!r.n && (
                      <div className="tip">
                        <Ban size={14} />
                        Use the ban icon to test one removal at a time.
                      </div>
                    )
                  )}
                </div>
              </section>
              <section className="panel evidence">
                <div className="row between">
                  <h3>
                    <History />
                    Match evidence
                  </h3>
                  {focus ? (
                    <button className="link" onClick={() => filter("")}>
                      Show all <X size={14} />
                    </button>
                  ) : (
                    <span className="tiny">
                      {r.n} {r.n === 1 ? "match" : "matches"}
                    </span>
                  )}
                </div>
                {r.recent.length > 0 && !focus && (
                  <div className="sequence">
                    <div className="label">
                      Last three responses <span>Oldest to newest</span>
                    </div>
                    <div className="sequenceRow">
                      {r.recent.map((n, i) => (
                        <button
                          key={i}
                          onClick={() => inspect(r.matches[2 - i])}
                        >
                          <Portrait name={n} />
                          {n}
                          {i < 2 && <ArrowRight size={16} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="matchTop">
                  <span className="label">
                    {focus ? matches[0]?.name + " games" : "Draft history"}
                  </span>
                  <span>Newest first</span>
                </div>
                {matches.map((m) => (
                  <MatchRow key={m.key.join("/")} match={m} inspect={inspect} />
                ))}
                {!matches.length && (
                  <p>
                    No matching drafts.{" "}
                    {r.games === 0
                      ? "No player games in scope."
                      : r.exposures === 0
                        ? "Opponents never picked this trigger."
                        : "Only earlier locks found."}
                  </p>
                )}
                {!!r.earlier.length && (
                  <>
                    <button
                      className="excluded"
                      aria-expanded={early}
                      onClick={() => toggle(!early)}
                    >
                      <Clock3 size={15} />
                      {r.earlier.length} earlier{" "}
                      {r.earlier.length === 1 ? "lock" : "locks"} excluded{" "}
                      <ChevronDown size={16} />
                    </button>
                    {early && (
                      <div className="earlier">
                        <p>
                          These champions were selected before {trigger} and are
                          excluded from the response count.
                        </p>
                        {r.earlier.map((m) => (
                          <MatchRow
                            key={m.key.join("/")}
                            match={m}
                            inspect={inspect}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
                <button className="explain" onClick={() => show("info")}>
                  <Info size={15} />
                  How responses are counted
                </button>
              </section>
            </div>
            <div className="foot row between">
              <span>
                <Database size={13} />
                {c.practice ? "Synthetic" : "GRID"} ·{" "}
                {c.games.toLocaleString("en-US")} standard drafts ·{" "}
                {c.revision.slice(0, 8)}
              </span>
              <span>
                Before {s.cutoff.slice(0, 16).replace("T", " ")} UTC{" "}
                {s.excluded_series ? "· Target series excluded" : ""}
              </span>
            </div>
          </>
        )}
        <footer>
          {c.practice
            ? "Synthetic practice only. No professional match data."
            : "Independent hackathon project. League of Legends and champion artwork belong to Riot Games. No endorsement by Riot Games or Cloud9."}
        </footer>
      </main>
      {modal === "filters" && (
        <Modal title="History filters" close={() => show("")}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = new FormData(e.currentTarget);
              const cutoff = v.get("before") + ":00Z";
              patch({
                cutoff,
                excluded_series:
                  !c.practice && cutoff === PRESET ? "2953533" : null,
                patch: String(v.get("patch")) || null,
                game: Number(v.get("game")) || null,
                side: String(v.get("side")) || null,
                banned: null,
              });
              show("");
            }}
          >
            <p>
              Only completed feed sessions ending strictly before this time
              qualify.
            </p>
            <label>
              Before (UTC)
              <input
                required
                type="datetime-local"
                name="before"
                defaultValue={s.cutoff.slice(0, 16)}
              />
            </label>
            <label>
              Patch
              <select name="patch" defaultValue={s.patch || ""}>
                <option value="">All patches</option>
                {c.patches.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Game number
              <select name="game" defaultValue={s.game || ""}>
                <option value="">All games</option>
                {[1, 2, 3, 4, 5].map((x) => (
                  <option value={x} key={x}>
                    Game {x}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Opponent side
              <select name="side" defaultValue={s.side || ""}>
                <option value="">Both sides</option>
                <option value="blue">Blue</option>
                <option value="red">Red</option>
              </select>
            </label>
            <button className="primary">Apply filters</button>
          </form>
        </Modal>
      )}
      {modal === "info" && (
        <Modal title="How the tester works" close={() => show("")}>
          <p>
            Choose an opponent, player and hypothetical pick. Each eligible game
            counts once. The team had to lock the player’s eventual champion
            after the other side selected the trigger.
          </p>
          <h4>Read the order</h4>
          <p>
            Immediate means the next draft action. Later means at least one
            intervening action. Final assignments can include swaps. Pick order
            cannot prove intent.
          </p>
          <h4>Check the sample</h4>
          <p>
            One or two matches show examples only. Three to nine carry a limited
            sample warning. Counts describe past drafts. Testing a ban keeps
            those counts intact.
          </p>
          <h4>Champion pool</h4>
          <p>
            Every eligible game counts once, including games without the
            trigger. Comfort and Avoid are your own scouting tags. They never
            change historical counts or draft legality.
          </p>
          <h4>Fearless draft</h4>
          <p>
            Choose the map side and first pick before the opening ban. Both
            teams lose access to earlier picks for the rest of the series. Bans
            reset each game. Select a filled slot to fork before that turn.
            Branches save separately from preparation notes on this browser.
          </p>
          <h4>{c.practice ? "Synthetic practice" : "Local GRID snapshot"}</h4>
          <p>
            {c.games} standard drafts · through {date(c.last, true)} · revision{" "}
            {c.revision.slice(0, 8)}. Games without a known end are excluded (
            {r?.unknown_end || 0} in scope).
          </p>
          {c.practice ? (
            <p>All practice teams, events and assignments are fictional.</p>
          ) : (
            <p>
              The FlyQuest example excludes the May 23 series. Vi is
              hypothetical. Neither team picked Vi in those five games.
            </p>
          )}
        </Modal>
      )}
      {modal === "save" && r && (
        <Modal title="Save preparation plan" close={() => show("")}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <p>
              {team} · {player} vs {trigger} · {r.n} responses ·{" "}
              {ban ? "Test ban on " + ban : "No proposed ban"}
            </p>
            {comparison && (
              <>
                <Brief snapshot={comparison} result={r} trigger={trigger} />
                <p>
                  These snapshots stay fixed as drafts change.{" "}
                  <button
                    type="button"
                    className="link"
                    onClick={() => attach(undefined)}
                  >
                    Detach comparison
                  </button>
                </p>
              </>
            )}
            <label>
              Plan name
              <input
                value={title}
                onChange={(e) => rename(e.target.value)}
                required
                maxLength={70}
              />
            </label>
            <label>
              Owner
              <input
                placeholder="Coach or analyst"
                value={owner}
                onChange={(e) => assign(e.target.value)}
                maxLength={60}
              />
            </label>
            <label>
              Preparation action
              <textarea
                value={note}
                onChange={(e) => write(e.target.value)}
                placeholder="What should the team rehearse?"
                maxLength={400}
              />
            </label>
            <label className="printOption">
              <input
                type="checkbox"
                checked={printNotes}
                onChange={(e) => includeNotes(e.target.checked)}
              />
              Include owner and notes in printout
            </label>
            <p>{storage || "Plans stay in this browser."}</p>
            <div className="row">
              <button className="primary" type="submit">
                <Check size={15} />
                {current ? "Update plan" : "Save locally"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                Print brief
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "plans" && (
        <Modal title="Saved plans" close={() => show("")}>
          <p>{storage || "Plans and notes stay in this browser."}</p>
          {!saved.length && (
            <div className="empty">
              <BookOpen />
              Save a matchup to review it here.
            </div>
          )}
          {saved.map((p) => (
            <div className="saved" key={p.id}>
              <button onClick={() => load(p)}>
                <b>{p.title}</b>
                <small>
                  {p.owner || "Unassigned"} · {date(p.date, true)}
                </small>
              </button>
              <button
                aria-label={"Delete " + p.title}
                className="iconBtn"
                onClick={async () => {
                  if (confirm("Delete this saved plan?")) {
                    try {
                      setSaved(await plans(c.practice, p.id));
                      if (current?.id === p.id) selectPlan(undefined);
                    } catch {
                      storageFail(storageError);
                    }
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Modal>
      )}
      {match && (
        <Timeline scope={s} match={match} close={() => inspect(undefined)} />
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {r && (
        <div className="print">
          <h1>{title || player + " vs " + trigger}</h1>
          <p>
            {team} · {player} · opposing {trigger} · {s.side || "Both sides"} ·{" "}
            {s.patch || "All patches"} ·{" "}
            {s.game ? "Game " + s.game : "All games"}
          </p>
          <p>
            Before {s.cutoff} · {c.practice ? "Synthetic practice" : "GRID"}{" "}
            {c.revision.slice(0, 8)}
          </p>
          <h2>{r.label}</h2>
          <p>
            {r.games} player games, {r.exposures} exposures, {r.n} later
            selections. Pick order does not establish intent.
          </p>
          <p>
            {r.pool.map((x) => x.name + " " + x.count + "/" + r.n).join(" · ")}
          </p>
          <h3>Tester proposal · {ban || "None"}</h3>
          <p>
            Player pool · {r.history.length} champions.{" "}
            {r.history
              .slice(0, 4)
              .map((c) => c.name + " (" + c.games.length + "/" + r.games + ")")
              .join(" · ")}
          </p>
          {comparison && (
            <Brief snapshot={comparison} result={r} trigger={trigger} />
          )}
          {printNotes && (
            <>
              <p>Owner · {owner || "Unassigned"}</p>
              <p>{note}</p>
            </>
          )}
          <h3>Recent evidence</h3>
          {r.matches.slice(0, comparison ? 3 : 5).map((m) => (
            <p key={m.key.join("/")}>
              {date(m.started, true)} · {m.opponent} · Game {m.number} ·{" "}
              {m.name} · #{m.trigger_seq} → #{m.seq}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
function MatchRow({
  match: m,
  inspect,
}: {
  match: Match;
  inspect: (m: Match) => void;
}) {
  return (
    <button className="match" onClick={() => inspect(m)}>
      <Portrait name={m.name} />
      <span>
        <b>{m.name}</b>
        <small>
          vs {m.opponent} · G{m.number}
        </small>
      </span>
      <span className={"badge " + (m.gap === 1 ? "instant" : "")}>
        {m.gap === 1 ? (
          <>
            <Zap size={12} />
            Immediate
          </>
        ) : m.gap < 0 ? (
          "Earlier"
        ) : (
          "Later"
        )}
      </span>
      <span className="date">
        {date(m.started)}
        <small>{m.patch}</small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

function Brief({
  snapshot,
  result,
  trigger,
}: {
  snapshot: ComparisonSnapshot;
  result: Result;
  trigger: string;
}) {
  return (
    <div className="briefSnapshot">
      <h4>Game {snapshot.game} · Draft comparison</h4>
      {snapshot.lines.map((line) => (
        <section key={line.name}>
          <strong>
            {line.name} · {line.turns}/20 turns
          </strong>
          <div>Bans · {line.bans}</div>
          <div>
            {trigger} · {line.trigger} · {line.open}/{result.history.length}{" "}
            player champions open
          </div>
          <div>Open answers · {line.answers}</div>
        </section>
      ))}
    </div>
  );
}
