import { describe, expect, it } from "vitest";

import {
  decideProjectorOpenAction,
  getPresenterPhase,
  isProjectorConnected,
  isStoredObject,
  pendingDuelBannerText,
  POPUP_BLOCKED_NOTICE,
  postDuelBannerText,
  projectorButtonLabel,
  projectorStatusLabel,
  shouldAcceptRoundExample,
  shouldClearPostDuelWinner,
  shouldResetEndGameConfirm,
  shouldShowSiteNav,
} from "../app/hostUx";

describe("projector presence", () => {
  it("treats a recent heartbeat as connected", () => {
    expect(isProjectorConnected(1_000, 2_000, 2_500)).toBe(true);
  });

  it("treats a missing or stale heartbeat as not open", () => {
    expect(isProjectorConnected(null, 2_000, 2_500)).toBe(false);
    expect(isProjectorConnected(1_000, 4_000, 2_500)).toBe(false);
  });

  it("labels status and the open/reopen action", () => {
    expect(projectorStatusLabel(true)).toBe("Projector: Connected");
    expect(projectorStatusLabel(false)).toBe("Projector: Not open");
    expect(projectorButtonLabel(false)).toBe("Open Projector");
    expect(projectorButtonLabel(true)).toBe("Reopen Projector");
  });
});

describe("presenter phase", () => {
  it("prefers duel, then floor, then setup", () => {
    expect(
      getPresenterPhase({ roundActive: true, liveGameActive: true })
    ).toBe("Duel");
    expect(
      getPresenterPhase({ roundActive: false, liveGameActive: true })
    ).toBe("Floor");
    expect(
      getPresenterPhase({ roundActive: false, liveGameActive: false })
    ).toBe("Setup");
  });
});

describe("site navigation", () => {
  it("hides the nav on the audience and demo screens", () => {
    expect(shouldShowSiteNav("/projector")).toBe(false);
    expect(shouldShowSiteNav("/demo")).toBe(false);
    expect(shouldShowSiteNav("/demo/round")).toBe(false);
  });

  it("shows the nav on host and marketing pages", () => {
    expect(shouldShowSiteNav("/")).toBe(true);
    expect(shouldShowSiteNav("/presenter")).toBe(true);
    expect(shouldShowSiteNav("/categories")).toBe(true);
    expect(shouldShowSiteNav("/community")).toBe(true);
    expect(shouldShowSiteNav("/about")).toBe(true);
  });
});

describe("post-duel banner", () => {
  it("names the winner and the two next actions", () => {
    expect(postDuelBannerText("Zoey")).toBe(
      "Zoey won. Challenge a highlighted neighbor, or click Go Back to Floor."
    );
  });
});

describe("demo rounds vs live-game stale messages", () => {
  it("accepts a demo SET_CURRENT_ROUND_EXAMPLE without the-floor-round", () => {
    expect(
      shouldAcceptRoundExample({ hasLiveGame: false, hasStoredRound: false })
    ).toBe(true);
  });

  it("accepts live-game round updates while a round is stored", () => {
    expect(
      shouldAcceptRoundExample({ hasLiveGame: true, hasStoredRound: true })
    ).toBe(true);
  });

  it("ignores stale live-game messages after Cancel Duel clears the round", () => {
    expect(
      shouldAcceptRoundExample({ hasLiveGame: true, hasStoredRound: false })
    ).toBe(false);
  });

  it("treats saved JSON objects as present and invalid storage as absent", () => {
    expect(isStoredObject('{"data":[]}')).toBe(true);
    expect(isStoredObject(null)).toBe(false);
    expect(isStoredObject("undefined")).toBe(false);
    expect(isStoredObject("not-json")).toBe(false);
  });
});

describe("projector reopen without reload", () => {
  it("focuses an already-open saved projector handle", () => {
    expect(
      decideProjectorOpenAction({
        popupBlocked: false,
        savedHandleOpen: true,
        probeHref: "http://localhost:3000/projector",
      })
    ).toBe("focus");
  });

  it("focuses a named /projector window instead of navigating it again", () => {
    expect(
      decideProjectorOpenAction({
        popupBlocked: false,
        savedHandleOpen: false,
        probeHref: "http://localhost:3000/projector",
      })
    ).toBe("focus");
  });

  it("navigates only when the named window is new or blank", () => {
    expect(
      decideProjectorOpenAction({
        popupBlocked: false,
        savedHandleOpen: false,
        probeHref: "about:blank",
      })
    ).toBe("navigate");
    expect(
      decideProjectorOpenAction({
        popupBlocked: false,
        savedHandleOpen: false,
        probeHref: null,
      })
    ).toBe("navigate");
  });

  it("reports a blocked popup instead of failing silently", () => {
    expect(
      decideProjectorOpenAction({
        popupBlocked: true,
        savedHandleOpen: false,
        probeHref: null,
      })
    ).toBe("blocked");
    expect(POPUP_BLOCKED_NOTICE).toMatch(/pop-ups/i);
  });
});

describe("mid-duel recovery", () => {
  it("asks the host to open the projector when the audience screen is closed", () => {
    expect(
      pendingDuelBannerText({
        challengerName: "Zoey",
        defenderName: "Rachel",
        projectorConnected: false,
      })
    ).toBe(
      "Duel ready: Zoey vs Rachel. Open Projector to run the audience screen, or click Cancel Duel / Back to Floor."
    );
  });

  it("says the duel is in progress when the projector is already connected", () => {
    expect(
      pendingDuelBannerText({
        challengerName: "Zoey",
        defenderName: "Rachel",
        projectorConnected: true,
      })
    ).toBe(
      "Duel in progress: Zoey vs Rachel. Restoring round details, or click Cancel Duel / Back to Floor."
    );
  });
});

describe("post-duel winner banner clearing", () => {
  it("keeps the banner while the winner stays selected", () => {
    expect(
      shouldClearPostDuelWinner({
        postDuelWinner: "Zoey",
        selectedPerson: "Zoey",
        hasProjectorRound: false,
      })
    ).toBe(false);
  });

  it("does not clear while waiting for the winner to be auto-selected", () => {
    expect(
      shouldClearPostDuelWinner({
        postDuelWinner: "Rachel",
        selectedPerson: "Zoey",
        hasProjectorRound: false,
        awaitingWinnerSelect: true,
      })
    ).toBe(false);
  });

  it("clears the banner when the projector selects someone else", () => {
    expect(
      shouldClearPostDuelWinner({
        postDuelWinner: "Zoey",
        selectedPerson: "Nolan",
        hasProjectorRound: false,
      })
    ).toBe(true);
  });

  it("clears the banner when selection is cleared or a new duel starts", () => {
    expect(
      shouldClearPostDuelWinner({
        postDuelWinner: "Zoey",
        selectedPerson: null,
        hasProjectorRound: false,
      })
    ).toBe(true);
    expect(
      shouldClearPostDuelWinner({
        postDuelWinner: "Zoey",
        selectedPerson: "Zoey",
        hasProjectorRound: true,
      })
    ).toBe(true);
  });
});

describe("end game confirmation reset", () => {
  it("clears an open End Game prompt when a duel begins", () => {
    expect(
      shouldResetEndGameConfirm({
        hasProjectorRound: true,
        hasRoundDetails: false,
      })
    ).toBe(true);
    expect(
      shouldResetEndGameConfirm({
        hasProjectorRound: false,
        hasRoundDetails: true,
      })
    ).toBe(true);
  });

  it("leaves the prompt alone on the floor", () => {
    expect(
      shouldResetEndGameConfirm({
        hasProjectorRound: false,
        hasRoundDetails: false,
      })
    ).toBe(false);
  });
});
