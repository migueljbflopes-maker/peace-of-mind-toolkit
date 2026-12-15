/**
 * Conversion sprint C1: the app is English only (src/config/flags.ts).
 * A Portuguese browser, a stored "pt" choice or a "pt" profile must not
 * switch the language, and the profile is never read.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";

const net = vi.hoisted(() => ({ calls: [] as string[] }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: async () => {
        net.calls.push("auth.getUser");
        return { data: { user: { id: "u1" } } };
      },
      onAuthStateChange: () => {
        net.calls.push("auth.onAuthStateChange");
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from: (table: string) => {
      net.calls.push(`from ${table}`);
      throw new Error("no database call expected");
    },
  },
}));

import { LocaleProvider, useLocale } from "./useLocale";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { FLAGS, FORCED_LOCALE } from "@/config/flags";

let setLocaleFromTest: ((l: "en" | "pt") => Promise<void> | void) | undefined;

function Probe() {
  const { locale, setLocale, t } = useLocale();
  setLocaleFromTest = setLocale;
  return (
    <>
      <p data-testid="locale">{locale}</p>
      <p data-testid="login">{t.nav.login}</p>
    </>
  );
}

describe("English-only app (FLAGS.languageSwitcher = false)", () => {
  beforeEach(() => {
    net.calls.length = 0;
    localStorage.clear();
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-PT");
  });

  it("the flags pin the app to English", () => {
    expect(FLAGS.languageSwitcher).toBe(false);
    expect(FORCED_LOCALE).toBe("en");
  });

  it("a Portuguese browser with a stored 'pt' choice still gets English strings", () => {
    localStorage.setItem("resilient_locale", "pt");
    render(
      <LocaleProvider forceLocale={FORCED_LOCALE}>
        <Probe />
      </LocaleProvider>,
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("login")).toHaveTextContent("Log in");
  });

  it("setLocale does nothing and the profile is never read or written", async () => {
    render(
      <LocaleProvider forceLocale={FORCED_LOCALE}>
        <Probe />
      </LocaleProvider>,
    );
    await act(async () => {
      await setLocaleFromTest?.("pt");
    });
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(localStorage.getItem("resilient_locale")).toBeNull();
    expect(net.calls).toEqual([]);
  });

  it("the language switcher renders nothing", () => {
    const { container } = render(
      <LocaleProvider forceLocale={FORCED_LOCALE}>
        <LanguageSwitcher />
      </LocaleProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
