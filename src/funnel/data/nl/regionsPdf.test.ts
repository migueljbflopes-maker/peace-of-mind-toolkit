import { describe, expect, it, vi } from "vitest";
import { buildRedFolderPdf, textLog } from "../../pdf/redFolderPdf";
import { FIXTURE_CASES, fixtureInput } from "../../pdf/fixtures/render";

// The PC4 table comes from CBS and is filled in separately; these tests give
// it one known postcode so the PDF behaviour does not depend on its contents.
vi.mock("./regions.json", async (importOriginal) => {
  const real = (await importOriginal()) as { default: Record<string, unknown> };
  return { default: { ...real.default, postcodes: { "3581": "utrecht" } } };
});

describe("V2-3 in the PDF", () => {
  const nlB = FIXTURE_CASES.find((c) => c.fixture.id === "B" && c.market === "nl")!;
  const text = (input: Parameters<typeof buildRedFolderPdf>[0]) => textLog(buildRedFolderPdf(input, { compress: false })).map((l) => l.text).join(" ");

  it("without a postcode, or with an unknown one, prints exactly what it printed before", () => {
    const base = fixtureInput(nlB.fixture, "nl");
    const empty = text(base);
    expect(text({ ...base, folder: { ...base.folder, postcode: "0000" } })).toBe(empty);
    expect(empty).toContain("Website of your veiligheidsregio:");
    expect(empty).not.toContain("Local data checked");
  });

  it("with a known postcode, prints the region, its website, the broadcaster with all its frequencies, and the data date", () => {
    const base = fixtureInput(nlB.fixture, "nl");
    const all = text({ ...base, folder: { ...base.folder, postcode: "3581" } });
    expect(all).toContain("Veiligheidsregio Utrecht: vru.nl");
    expect(all).toContain("Radio M Utrecht, the calamity broadcaster: FM 93.1 Lopik · 97.9 Rhenen");
    expect(all).toContain("REGIONAL DISASTER RADIO Radio M Utrecht OUT-OF-AREA");
    expect(all).toMatch(/Local data checked: \d{4}-\d{2}/);
  });

  it.each(FIXTURE_CASES.filter((c) => c.market !== "nl"))("$name: a postcode changes nothing outside the Netherlands", ({ fixture, market }) => {
    const base = fixtureInput(fixture, market);
    expect(text({ ...base, folder: { ...base.folder, postcode: "3581" } })).toBe(text(base));
  });
});
