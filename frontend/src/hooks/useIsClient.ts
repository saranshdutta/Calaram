import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False while the page is rendered on the server (and during the first
 * browser render), true afterwards. Use it to hold back anything that depends
 * on the real clock, so the server HTML and the browser HTML match.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
