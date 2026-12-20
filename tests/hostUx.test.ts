import { describe, expect, it } from "vitest";

import {
  getPresenterPhase,
  isProjectorConnected,
  isProjectorHref,
  isStoredObject,
  shouldAcceptRoundExample,
  shouldCloseDemoOnCancel,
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

describe("demo cancel", () => {
  it("stops the demo window when no live game is saved", () => {
    expect(shouldCloseDemoOnCancel(false)).toBe(true);
  });

  it("leaves a live-game projector open when cancelling a duel", () => {
    expect(shouldCloseDemoOnCancel(true)).toBe(false);
  });
});

describe("projector reopen without reload", () => {
  it("recognizes an already-open audience window", () => {
    expect(isProjectorHref("http://localhost:3000/projector")).toBe(true);
    expect(isProjectorHref("/projector")).toBe(true);
  });

  it("treats a new or blank window as not yet on the projector", () => {
    expect(isProjectorHref("about:blank")).toBe(false);
    expect(isProjectorHref(null)).toBe(false);
    expect(isProjectorHref("/presenter")).toBe(false);
  });
});
