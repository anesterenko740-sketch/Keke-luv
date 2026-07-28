"use client";

import * as React from "react";

import { COOKIES } from "@/lib/content";

export type CartLine = { slug: string; qty: number };

type CartState = { lines: CartLine[]; hydrated: boolean };

type Action =
  | { type: "add"; slug: string; qty?: number }
  | { type: "remove"; slug: string }
  | { type: "setQty"; slug: string; qty: number }
  | { type: "clear" }
  | { type: "hydrate"; lines: CartLine[] };

const STORAGE_KEY = "kukis.cart.v1";
const MAX_QTY = 99;

function reducer(state: CartState, action: Action): CartState {
  switch (action.type) {
    case "hydrate":
      return { lines: action.lines, hydrated: true };
    case "add": {
      const qty = action.qty ?? 1;
      const existing = state.lines.find((line) => line.slug === action.slug);
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((line) =>
            line.slug === action.slug
              ? { ...line, qty: Math.min(MAX_QTY, line.qty + qty) }
              : line,
          ),
        };
      }
      return { ...state, lines: [...state.lines, { slug: action.slug, qty }] };
    }
    case "setQty": {
      if (action.qty <= 0) {
        return { ...state, lines: state.lines.filter((line) => line.slug !== action.slug) };
      }
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.slug === action.slug ? { ...line, qty: Math.min(MAX_QTY, action.qty) } : line,
        ),
      };
    }
    case "remove":
      return { ...state, lines: state.lines.filter((line) => line.slug !== action.slug) };
    case "clear":
      return { ...state, lines: [] };
  }
}

type CartContextValue = {
  lines: CartLine[];
  count: number;
  total: number;
  hydrated: boolean;
  isOpen: boolean;
  lastAdded: string | null;
  add: (slug: string, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
};

const CartContext = React.createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(reducer, { lines: [], hydrated: false });
  const [isOpen, setOpen] = React.useState(false);
  const [lastAdded, setLastAdded] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
      const valid = Array.isArray(parsed)
        ? parsed.filter(
            (line) =>
              line &&
              typeof line.slug === "string" &&
              Number.isFinite(line.qty) &&
              COOKIES.some((cookie) => cookie.slug === line.slug),
          )
        : [];
      dispatch({ type: "hydrate", lines: valid });
    } catch {
      dispatch({ type: "hydrate", lines: [] });
    }
  }, []);

  React.useEffect(() => {
    if (!state.hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines));
    } catch {
      /* приватный режим — молча продолжаем без сохранения */
    }
  }, [state.lines, state.hydrated]);

  const total = React.useMemo(
    () =>
      state.lines.reduce((sum, line) => {
        const cookie = COOKIES.find((item) => item.slug === line.slug);
        return cookie ? sum + cookie.price * line.qty : sum;
      }, 0),
    [state.lines],
  );

  const count = React.useMemo(
    () => state.lines.reduce((sum, line) => sum + line.qty, 0),
    [state.lines],
  );

  const add = React.useCallback((slug: string, qty = 1) => {
    dispatch({ type: "add", slug, qty });
    setLastAdded(slug);
    window.setTimeout(() => setLastAdded((current) => (current === slug ? null : current)), 1400);
  }, []);

  const value = React.useMemo<CartContextValue>(
    () => ({
      lines: state.lines,
      hydrated: state.hydrated,
      count,
      total,
      isOpen,
      lastAdded,
      add,
      setQty: (slug, qty) => dispatch({ type: "setQty", slug, qty }),
      remove: (slug) => dispatch({ type: "remove", slug }),
      clear: () => dispatch({ type: "clear" }),
      open: () => setOpen(true),
      close: () => setOpen(false),
    }),
    [state.lines, state.hydrated, count, total, isOpen, lastAdded, add],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart должен вызываться внутри <CartProvider>");
  return ctx;
}
