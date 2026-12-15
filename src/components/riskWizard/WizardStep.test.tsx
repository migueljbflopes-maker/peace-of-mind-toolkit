import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import WizardStep from "./WizardStep";
import { RISK_WIZARD } from "./schema";
import { defaultWizardAnswers } from "./types";

// BOARD_DECISIONS section 2: the label read "Postal code (optional)(optional)".
describe("WizardStep location fields", () => {
  it("says (optional) once for an optional field", () => {
    const step = RISK_WIZARD.sections[0].steps[0];
    render(<WizardStep step={step} answers={defaultWizardAnswers} onUpdateAnswer={() => {}} sectionId="location" />);
    const label = screen.getByText(/^Postal code/).closest("label")!;
    expect(label.textContent).toBe("Postal code(optional)");
    expect(document.body.textContent).not.toContain("(optional)(optional)");
  });
});
