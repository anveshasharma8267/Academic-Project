import { describe, expect, it } from "vitest";
import { getConcernVisual, getStatusBadgeClass } from "../lib/utils";

describe("FemSense AI UI helpers", () => {
  it("never labels green concern status as medically safe or disease-free", () => {
    const green = getConcernVisual("no_major_warning_signs_reported");
    expect(green.label).toBe("No Major Warning Signs Reported");
    expect(green.label.toLowerCase()).not.toContain("safe");
    expect(green.label.toLowerCase()).not.toContain("disease-free");
  });

  it("maps all five required concern categories", () => {
    expect(getConcernVisual("further_evaluation_recommended").dotClass).toContain("amber");
    expect(getConcernVisual("prompt_medical_evaluation").dotClass).toContain("orange");
    expect(getConcernVisual("urgent_medical_attention").dotClass).toContain("red");
    expect(getConcernVisual("insufficient_information").dotClass).toContain("slate");
  });

  it("maps workflow statuses cleanly", () => {
    expect(getStatusBadgeClass("APPROVED")).toContain("emerald");
    expect(getStatusBadgeClass("PENDING")).toContain("amber");
    expect(getStatusBadgeClass("REJECTED")).toContain("red");
    expect(getStatusBadgeClass("DRAFT")).toContain("slate");
  });
});
