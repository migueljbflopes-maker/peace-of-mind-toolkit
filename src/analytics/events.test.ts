import { describe, expect, it } from "vitest";
import { analyticsReferrer, analyticsUrl, FUNNEL_EVENTS, utmOf } from "./events";

describe("funnel events", () => {
  it("lists the 11 events of BOARD_DECISIONS section 6", () => {
    expect(FUNNEL_EVENTS).toHaveLength(11);
    expect(new Set(FUNNEL_EVENTS).size).toBe(11);
  });
});

describe("analyticsUrl", () => {
  it("drops a Stripe session id, an unlock token and the hash", () => {
    expect(analyticsUrl("https://am-i-ready.com/success?session_id=cs_test_1&m=nl#x", {})).toBe("https://am-i-ready.com/success");
    expect(analyticsUrl("https://am-i-ready.com/unlock?token=abc", {})).toBe("https://am-i-ready.com/unlock");
  });

  it("keeps UTM parameters from the URL or from the visit", () => {
    expect(analyticsUrl("https://am-i-ready.com/uk?utm_source=google&gclid=1", {})).toBe("https://am-i-ready.com/uk?utm_source=google");
    expect(analyticsUrl("https://am-i-ready.com/preview?token=t", { utm_campaign: "launch" })).toBe(
      "https://am-i-ready.com/preview?utm_campaign=launch",
    );
  });
});

describe("utmOf", () => {
  it("reads only the five UTM keys", () => {
    expect(utmOf("https://x.test/?utm_source=a&utm_medium=b&email=me@x.test")).toEqual({ utm_source: "a", utm_medium: "b" });
  });
});

describe("analyticsReferrer", () => {
  it("drops our own pages (they can carry an unlock token) and keeps only another site's origin", () => {
    expect(analyticsReferrer("https://am-i-ready.com/unlock?token=abc", "https://am-i-ready.com")).toBeNull();
    expect(analyticsReferrer("https://www.google.com/search?q=red+folder", "https://am-i-ready.com")).toBe("https://www.google.com");
    expect(analyticsReferrer(null, "https://am-i-ready.com")).toBeNull();
    expect(analyticsReferrer("not a url", "https://am-i-ready.com")).toBeNull();
  });
});

describe("UTM values", () => {
  it("drops an email address put into a campaign link and caps the length", () => {
    expect(utmOf("https://x.test/?utm_source=me@mail.test&utm_medium=" + "a".repeat(300))).toEqual({ utm_medium: "a".repeat(200) });
    expect(analyticsUrl("https://x.test/?utm_term=me%40mail.test", {})).toBe("https://x.test/");
  });
});
