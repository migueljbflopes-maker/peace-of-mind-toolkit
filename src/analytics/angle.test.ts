import { describe, it, expect, beforeEach } from "vitest";
import { ANGLE_STORAGE_KEY, angleOf, currentAngle, rememberAngle } from "./angle";
import { onTrack, track } from "./track";

describe("banner angle (C15e)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("reads only the fixed angles", () => {
    expect(angleOf("?angle=fridge")).toBe("fridge");
    expect(angleOf("?angle=KIT")).toBe("kit");
    expect(angleOf("?angle=hackers&utm_source=ig")).toBe("hackers");
    expect(angleOf("?angle=gov&utm_source=x")).toBe("gov");
    expect(angleOf("?angle=alert")).toBe("alert");
    expect(angleOf("?angle=parents")).toBe("parents");
    expect(angleOf("?angle=blackout2")).toBeNull();
    expect(angleOf("?angle=<script>")).toBeNull();
    expect(angleOf("")).toBeNull();
  });

  it("keeps the angle for the tab and ignores an unknown stored value", () => {
    rememberAngle("?angle=blackout");
    expect(currentAngle()).toBe("blackout");
    sessionStorage.setItem(ANGLE_STORAGE_KEY, "someone@example.com");
    expect(currentAngle()).toBeNull();
  });

  it("adds the angle to every tracked event, and nothing when there is none", () => {
    const seen: Record<string, string | number>[] = [];
    const stop = onTrack((_, props) => seen.push(props));
    track("check_started");
    rememberAngle("?angle=kit");
    track("check_started");
    stop();
    expect(seen[0]).not.toHaveProperty("angle");
    expect(seen[1]).toMatchObject({ angle: "kit" });
  });
});
