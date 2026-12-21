import type { ConnectionStatus } from "../../stores/connectionStore";

/**
 * The player card shows once we are in the hall (or briefly reconnecting): never before the join
 * and never while the avatar creator is open, which happens exactly when we are not joined.
 */
export function isPlayerCardVisible(status: ConnectionStatus, displayName: string): boolean {
  return (status === "connected" || status === "reconnecting") && displayName !== "";
}

/** "Hall 2", or "" while the hall number is unknown. */
export function hallLabel(hall: number | undefined): string {
  return hall === undefined ? "" : `Hall ${hall}`;
}
