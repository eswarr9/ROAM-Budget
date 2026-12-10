"use client";

import { useCallback, useSyncExternalStore } from "react";

/*
 * Whether this browser has added the preview ROAM Card. It is kept apart from the
 * ledger on purpose: there is no real card, so nothing goes to cloud storage.
 */
export const CARD_KEY = "roam-card-preview";
const CHANGE = "roam-card-change";

function read(): string | null {
  try {
    return window.localStorage.getItem(CARD_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CARD_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE, onChange);
  };
}

/** `added` is null until the browser has been read, so the page never flashes the wrong state. */
export function useRoamCard() {
  const addedOn = useSyncExternalStore(subscribe, read, () => undefined);
  const write = useCallback((value: string | null): boolean => {
    try {
      if (value === null) window.localStorage.removeItem(CARD_KEY);
      else window.localStorage.setItem(CARD_KEY, value);
    } catch {
      return false;
    }
    window.dispatchEvent(new Event(CHANGE));
    return true;
  }, []);
  return {
    added: addedOn === undefined ? null : addedOn !== null,
    addedOn: addedOn ?? null,
    add: () => write(new Date().toISOString().slice(0, 10)),
    remove: () => write(null),
  };
}
