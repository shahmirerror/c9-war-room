import { useEffect, useRef, useState, ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Search,
  X,
  Leaf,
  Shield,
  ArrowRight,
  Clock3,
} from "lucide-react";
import { Action, api, art, date, Item, Match, Scope } from "./data";

export function Portrait({
  name,
  lazy = false,
}: {
  name: string;
  lazy?: boolean;
}) {
  return (
    <span className="portrait" aria-hidden>
      {name.slice(0, 2)}
      <img
        key={name}
        src={art(name)}
        loading={lazy ? "lazy" : "eager"}
        alt=""
        onError={(e) => (e.currentTarget.hidden = true)}
      />
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogInner">
        <div className="row between">
          <h2>{title}</h2>
          <button className="iconBtn" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Picker({
  label,
  value,
  items,
  onSelect,
  kind,
}: {
  label: string;
  value: string;
  items: Item[];
  onSelect: (id: string) => void;
  kind: "player" | "team" | "champion";
}) {
  const [open, set] = useState(false),
    [q, search] = useState("");
  const selected = items.find((i) => i.id === value);
  const filtered = items.filter((x) =>
    x.name.toLowerCase().includes(q.toLowerCase()),
  );
  function icon(i: Item) {
    return kind === "champion" ? (
      <Portrait name={i.name} />
    ) : kind === "team" ? (
      i.name === "FlyQuest" ? (
        <span className="leaf">
          <Leaf size={18} />
        </span>
      ) : (
        <Shield />
      )
    ) : null;
  }
  return (
    <div className="field">
      <button
        className="selectButton"
        aria-label={label + " " + selected?.name}
        onClick={() => {
          set(true);
          search("");
        }}
      >
        <span className="label">{label}</span>
        <span className="choice">
          {selected && icon(selected)}
          <span className="ell">{selected?.name}</span>
          <ChevronDown size={15} />
        </span>
      </button>
      {open && (
        <Modal title={"Choose " + label.toLowerCase()} close={() => set(false)}>
          <div className="search">
            <Search size={17} />
            <input
              autoFocus
              aria-label="Search"
              placeholder={"Search " + label.toLowerCase()}
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtered.length) {
                  onSelect(filtered[0].id);
                  set(false);
                }
              }}
            />
          </div>
          <div className="options">
            {filtered.map((x) => (
              <button
                key={x.id}
                className="option"
                onClick={() => {
                  onSelect(x.id);
                  set(false);
                }}
              >
                {icon(x)}
                {x.name}
                {x.id === value && <Check size={16} />}
              </button>
            ))}
            {!filtered.length && <p>No matches</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Timeline({
  match,
  scope,
  close,
}: {
  match: Match;
  scope: Scope;
  close: () => void;
}) {
  const [actions, set] = useState<Action[]>([]),
    [error, fail] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    api<Action[]>("evidence", { ...scope, key: match.key }, ctrl.signal)
      .then(set)
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [scope, match]);
  return (
    <Modal wide title="Draft evidence" close={close}>
      <p>
        {match.event} · {date(match.started, true)} · Game {match.number} ·
        Patch {match.patch}
      </p>
      <div className="fact">
        <Clock3 />
        {match.gap < 0
          ? "Excluded because the player’s champion was locked before the trigger."
          : match.gap === 1
            ? "Immediate reply on the next draft action."
            : "Later lock with " + (match.gap - 1) + " intervening actions."}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="timeline">
        {actions.map((a) => (
          <div
            key={a.seq}
            className={
              "turn " +
              (a.seq === match.trigger_seq
                ? "trigger"
                : a.seq === match.seq
                  ? "response"
                  : "")
            }
          >
            <span>{String(a.seq).padStart(2, "0")}</span>
            <Portrait name={a.name} />
            <b>{a.name}</b>
            <small>{a.kind}</small>
            <span className="ell">{a.team_name}</span>
          </div>
        ))}
      </div>
      <div className="row small">
        <span className="cyan">Trigger #{match.trigger_seq}</span>
        <ArrowRight size={14} />
        <span>Player’s champion #{match.seq}</span>
      </div>
    </Modal>
  );
}
