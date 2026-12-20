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

export function parseStoredObject(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isStoredObject(raw: string | null): boolean {
  const parsed = parseStoredObject(raw);
  return parsed != null && typeof parsed === "object";
}

/**
 * Demo rounds never write `the-floor-round`, so the stale-message guard only
 * applies while a live game is saved. Live games still ignore leftover
 * SET_CURRENT_ROUND_EXAMPLE messages after Cancel Duel.
 */
export function shouldAcceptRoundExample({
  hasLiveGame,
  hasStoredRound,
}: {
  hasLiveGame: boolean;
  hasStoredRound: boolean;
}): boolean {
  if (!hasLiveGame) return true;
  return hasStoredRound;
}

export function isBlankWindowHref(href: string | null | undefined): boolean {
  return !href || href === "about:blank";
}

export function isProjectorHref(href: string | null | undefined): boolean {
  if (!href) return false;
  try {
    const path = href.startsWith("http")
      ? new URL(href).pathname
      : href.split("?")[0];
    return path === "/projector" || path.startsWith("/projector/");
  } catch {
    return href.includes("/projector");
  }
}

export type ProjectorOpenAction = "focus" | "navigate" | "blocked";

/**
 * Reopening the audience screen must not reload an already-open /projector
 * window, or in-memory duel timers and the current clue reset.
 */
export function decideProjectorOpenAction({
  popupBlocked,
  savedHandleOpen,
  probeHref,
}: {
  popupBlocked: boolean;
  savedHandleOpen: boolean;
  probeHref: string | null;
}): ProjectorOpenAction {
  if (popupBlocked) return "blocked";
  if (savedHandleOpen) return "focus";
  if (isProjectorHref(probeHref)) return "focus";
  return "navigate";
}

export function pendingDuelBannerText({
  challengerName,
  defenderName,
  projectorConnected,
}: {
  challengerName: string;
  defenderName: string;
  projectorConnected: boolean;
}): string {
  if (projectorConnected) {
    return `Duel in progress: ${challengerName} vs ${defenderName}. Restoring round details, or click Cancel Duel / Back to Floor.`;
  }

  return `Duel ready: ${challengerName} vs ${defenderName}. Open Projector to run the audience screen, or click Cancel Duel / Back to Floor.`;
}

export function shouldClearPostDuelWinner({
  postDuelWinner,
  selectedPerson,
  hasProjectorRound,
  awaitingWinnerSelect = false,
}: {
  postDuelWinner: string | null;
  selectedPerson: string | null;
  hasProjectorRound: boolean;
  awaitingWinnerSelect?: boolean;
}): boolean {
  if (!postDuelWinner) return false;
  if (hasProjectorRound) return true;
  if (awaitingWinnerSelect) {
    return false;
  }
  if (!selectedPerson) return true;
  return selectedPerson !== postDuelWinner;
}

export function shouldResetEndGameConfirm({
  hasProjectorRound,
  hasRoundDetails,
}: {
  hasProjectorRound: boolean;
  hasRoundDetails: boolean;
}): boolean {
  return hasProjectorRound || hasRoundDetails;
}

export const POPUP_BLOCKED_NOTICE =
  "Allow pop-ups for this site to open the Audience Screen.";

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
