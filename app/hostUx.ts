export const PRESENCE_CHANNEL = "the-floor-presence";
export const PROJECTOR_HEARTBEAT_MS = 1000;
export const PROJECTOR_PRESENCE_TIMEOUT_MS = 2500;

export const PRESENCE_MESSAGE_TYPE = {
  HEARTBEAT: "PROJECTOR_HEARTBEAT",
  BYE: "PROJECTOR_BYE",
  PING: "PRESENTER_PING",
} as const;

export type PresenterPhase = "Setup" | "Floor" | "Duel";

export function isProjectorConnected(
  lastSeenAt: number | null,
  now: number,
  timeoutMs: number = PROJECTOR_PRESENCE_TIMEOUT_MS
): boolean {
  return lastSeenAt != null && now - lastSeenAt < timeoutMs;
}

export function projectorStatusLabel(connected: boolean): string {
  return connected ? "Projector: Connected" : "Projector: Not open";
}

export function projectorButtonLabel(connected: boolean): string {
  return connected ? "Reopen Projector" : "Open Projector";
}

export function getPresenterPhase({
  roundActive,
  liveGameActive,
}: {
  roundActive: boolean;
  liveGameActive: boolean;
}): PresenterPhase {
  if (roundActive) return "Duel";
  if (liveGameActive) return "Floor";
  return "Setup";
}

export function shouldShowSiteNav(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  return !(
    pathname === "/projector" ||
    pathname.startsWith("/projector/") ||
    pathname === "/demo" ||
    pathname.startsWith("/demo/")
  );
}

export function postDuelBannerText(winnerName: string): string {
  return `${winnerName} won. Challenge a highlighted neighbor, or click Go Back to Floor.`;
}
