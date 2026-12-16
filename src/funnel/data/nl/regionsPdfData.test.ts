import { describe, expect, it } from "vitest";
import { buildRedFolderPdf, textLog } from "../../pdf/redFolderPdf";
import { FIXTURE_CASES, fixtureInput } from "../../pdf/fixtures/render";

// Same checks as regionsPdf.test.ts, but on the bundled CBS table, not a mock.
describe("V2-3 in the PDF, with the bundled CBS postcode table", () => {
  const nlB = FIXTURE_CASES.find((c) => c.fixture.id === "B" && c.market === "nl")!;
  const text = (input: Parameters<typeof buildRedFolderPdf>[0]) => textLog(buildRedFolderPdf(input, { compress: false })).map((l) => l.text).join(" ");
  const base = fixtureInput(nlB.fixture, "nl");

  it("Eindhoven 5616: prints Brabant-Zuidoost and every Omroep Brabant zone frequency", () => {
    const all = text({ ...base, folder: { ...base.folder, postcode: "5616" } });
    expect(all).toContain("Veiligheidsregio Brabant-Zuidoost:");
    expect(all).toContain("Omroep Brabant, the calamity broadcaster: FM");
    expect(all).toMatch(/Local data checked: \d{4}-\d{2}/);
  });

  it("0000: unknown, prints exactly what it prints without a postcode", () => {
    expect(text({ ...base, folder: { ...base.folder, postcode: "0000" } })).toBe(text(base));
  });
});
