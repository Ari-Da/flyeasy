import { useSyncExternalStore } from 'react';

/** What is waiting for the user, shown as badges on the Chat and Connect tabs. */
export type TabCounts = { unreadMessages: number; newRequests: number };

const NONE: TabCounts = { unreadMessages: 0, newRequests: 0 };

let counts = NONE;
const listeners = new Set<() => void>();

/** Called wherever chats or requests are fetched, so the badges always agree
 * with the newest list on screen. */
export function setTabCounts(next: Partial<TabCounts>): void {
  counts = { ...counts, ...next };
  listeners.forEach((notify) => notify());
}

export function resetTabCounts(): void {
  setTabCounts(NONE);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTabCounts(): TabCounts {
  return useSyncExternalStore(subscribe, () => counts, () => counts);
}
