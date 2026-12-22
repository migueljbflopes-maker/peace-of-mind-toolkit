import { describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("@plausible-analytics/tracker", () => ({ init: vi.fn(), track: send }));

import { startAnalytics, track } from "./track";

describe("Plausible's bounce rate", () => {
  it("a page that only opened is not an engaged visit; an action is", () => {
    startAnalytics("am-i-ready.com");
    track("landing_view");
    track("check_started");
    expect(send).toHaveBeenNthCalledWith(1, "landing_view", expect.objectContaining({ interactive: false }));
    expect(send).toHaveBeenNthCalledWith(2, "check_started", expect.objectContaining({ interactive: true }));
  });
});
