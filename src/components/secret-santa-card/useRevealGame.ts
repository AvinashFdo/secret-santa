"use client";

import { useCallback, useEffect, useReducer } from "react";

export type Phase = "idle" | "cracking" | "revealed" | "error";

/** Recipient data the server returns once a pick is locked in. */
export interface RevealResult {
  recipientName: string;
  /** The recipient's wishes, plain text (may be empty). */
  recipientWishes: string[];
  pickedIndex: number;
}

/** Records the pick on the server and returns the recipient (null = refused).
 *  Identity is resolved on the server, so only the ornament is sent. */
export type RevealFn = (pickedIndex: number) => Promise<RevealResult | null>;

export interface RevealGameState {
  opened: boolean;
  /** Locked in: a pick has been made and can't be changed. */
  hasRevealed: boolean;
  pickedIndex: number | null;
  /** Unknown to the client until the server confirms the pick. */
  recipientName: string | null;
  recipientWishes: string[];
  crackDone: boolean;
  failed: boolean;
}

type Action =
  | { type: "open" }
  | { type: "pick"; index: number }
  | { type: "crackDone" }
  | { type: "revealed"; recipientName: string; recipientWishes: string[] }
  | { type: "failed" };

/** How long the crack animation plays before the recipient is shown. */
const CRACK_MS = 900;

function reducer(state: RevealGameState, action: Action): RevealGameState {
  switch (action.type) {
    case "open":
      return state.opened ? state : { ...state, opened: true };
    case "pick":
      if (!state.opened || state.hasRevealed) return state;
      return { ...state, hasRevealed: true, pickedIndex: action.index };
    case "crackDone":
      return { ...state, crackDone: true };
    case "revealed":
      return { ...state, recipientName: action.recipientName, recipientWishes: action.recipientWishes };
    case "failed":
      return { ...state, failed: true };
  }
}

function initState(initialReveal: RevealResult | null): RevealGameState {
  // A reveal recorded on the server skips straight to the open, revealed card.
  return initialReveal
    ? {
        opened: true,
        hasRevealed: true,
        pickedIndex: initialReveal.pickedIndex,
        recipientName: initialReveal.recipientName,
        recipientWishes: initialReveal.recipientWishes,
        crackDone: true,
        failed: false,
      }
    : { opened: false, hasRevealed: false, pickedIndex: null, recipientName: null, recipientWishes: [], crackDone: false, failed: false };
}

/** The card's rules: open once, pick once, and show the recipient after the crack. */
export function useRevealGame(initialReveal: RevealResult | null, onReveal: RevealFn) {
  const [state, dispatch] = useReducer(reducer, initialReveal, initState);

  useEffect(() => {
    if (!state.hasRevealed || state.crackDone) return;
    const t = setTimeout(() => dispatch({ type: "crackDone" }), CRACK_MS);
    return () => clearTimeout(t);
  }, [state.hasRevealed, state.crackDone]);

  const open = useCallback(() => dispatch({ type: "open" }), []);

  const pick = useCallback(
    (index: number) => {
      if (!state.opened || state.hasRevealed) return;
      dispatch({ type: "pick", index });
      onReveal(index).then(
        (r) =>
          dispatch(r ? { type: "revealed", recipientName: r.recipientName, recipientWishes: r.recipientWishes } : { type: "failed" }),
        () => dispatch({ type: "failed" }),
      );
    },
    [state.opened, state.hasRevealed, onReveal],
  );

  // The result shows only once the crack has played AND the server has answered.
  const phase: Phase = !state.hasRevealed
    ? "idle"
    : state.failed
      ? "error"
      : state.crackDone && state.recipientName !== null
        ? "revealed"
        : "cracking";

  return { state, phase, open, pick };
}
