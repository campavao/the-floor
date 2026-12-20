import { describe, expect, it } from "vitest";

import {
  getPresenterPhase,
  isProjectorConnected,
  postDuelBannerText,
  projectorButtonLabel,
  projectorStatusLabel,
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
