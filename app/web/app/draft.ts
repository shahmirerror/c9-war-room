import { useEffect, useRef, useState } from "react";
import { api } from "./data";

export type Side = "home" | "away";
type Turn = { actor: Side; kind: "pick" | "ban" };
export type Lock = Turn & { game: number; turn: number };
export type Game = {
  blue: Side;
  first: Side;
  actions: string[];
  winner: Side | null;
};
export type Series = { best_of: 3 | 5; revision: string; games: Game[] };
export type Reviewed = {
  series: Series;
  states: {
    turns: Turn[];
    locks: Record<string, Lock>;
    score: Record<Side, number>;
    finished: boolean;
  }[];
};
export type Branch = {
  name: string;
  series: Series;
  source?: string;
  parent?: string;
};
type Book = { current: number; branches: Branch[]; game?: number };
export type Example = { id: string; date: string; series: Series };
export const blank = (): Game => ({
  blue: "home",
  first: "home",
  actions: [],
  winner: null,
});
export const sides: Side[] = ["home", "away"];

export function fork(series: Series, index: number, keep: number): Series {
  const game = series.games[index];
  return {
    ...series,
    games: [
      ...series.games.slice(0, index),
      { ...game, actions: game.actions.slice(0, keep), winner: null },
    ],
  };
}

// Save input logs only. Replay the selected branch on every edit and restore.
// A rejected log never replaces the last validated board.
export function useBook(team: string, revision: string) {
  const key = "fearless-v1:" + revision + ":" + team;
  const [open, setOpen] = useState<{
    book: Book;
    review: Reviewed;
    index: number;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [volatile, warn] = useState(false);
  const pending = useRef<AbortController | null>(null);

  async function activate(book: Book, index?: number, save = true) {
    pending.current?.abort();
    const ctrl = new AbortController();
    pending.current = ctrl;
    setBusy(true);
    fail("");
    try {
      const entry = book.branches[book.current];
      const review = await api<Reviewed>("draft", entry.series, ctrl.signal);
      if (ctrl.signal.aborted) return false;
      const game = index ?? review.series.games.length - 1;
      const next = { ...book, game };
      setOpen({ book: next, review, index: game });
      if (save) {
        try {
          localStorage.setItem(key, JSON.stringify(next));
          warn(false);
        } catch {
          warn(true);
        }
      }
      return true;
    } catch (e) {
      if (!ctrl.signal.aborted) fail((e as Error).message);
      return false;
    } finally {
      if (!ctrl.signal.aborted) setBusy(false);
    }
  }
  function start() {
    const initial: Book = {
      current: 0,
      branches: [
        {
          name: "Main line",
          series: { revision, best_of: 3, games: [blank()] },
        },
      ],
    };
    void activate(initial, 0, false);
  }
  useEffect(() => {
    let saved;
    try {
      saved = localStorage.getItem(key);
    } catch {
      warn(true);
    }
    if (saved) {
      try {
        const book: Book = JSON.parse(saved);
        if (
          !book.branches.every(
            (b) => typeof b.name === "string" && b.series.revision === revision,
          ) ||
          !book.branches[book.current]
        )
          throw Error();
        const game = book.game;
        const valid =
          game !== undefined &&
          Number.isInteger(game) &&
          book.branches[book.current].series.games[game];
        void activate(book, valid ? game : undefined, false);
      } catch {
        fail("Could not read this device’s branches.");
      }
    } else start();
    return () => pending.current?.abort();
  }, [key]);
  function view(index: number) {
    if (!open) return;
    const book = { ...open.book, game: index };
    setOpen({ ...open, book, index });
    try {
      localStorage.setItem(key, JSON.stringify(book));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function update(series: Series) {
    if (!open) return;
    const { book } = open;
    const branches = book.branches.map((b, i) =>
      i === book.current ? { ...b, series } : b,
    );
    return activate({ ...book, branches });
  }
  function add(entry: Branch) {
    if (!open) return;
    const branches = [...open.book.branches, entry];
    return activate(
      { current: branches.length - 1, branches },
      entry.source ? 0 : undefined,
    );
  }
  return { open, busy, error, volatile, start, activate, view, update, add };
}
