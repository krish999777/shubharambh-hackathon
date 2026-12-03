import { describe, expect, it } from "vitest";
import {
  inferBenefitType,
  inferStudentAndOccupations,
  parseApplicationMode,
  parseCategories,
  parseDocumentsRequired,
  parseJsonStringArray,
} from "../src/utils/normalizers.js";

describe("normalizers", () => {
  it("parses compound categories without splitting internal commas", () => {
    const parsed = parseCategories(
      "Agriculture,Rural & Environment, Banking,Financial Services and Insurance, Science, IT & Communications"
    );
    expect(parsed).toEqual([
      "Agriculture, Rural & Environment",
      "Banking, Financial Services and Insurance",
      "Science, IT & Communications",
    ]);
  });

  it("parses JSON string arrays and cleans null values", () => {
    expect(parseJsonStringArray('["SC","ST","OBC"]')).toEqual(["SC", "ST", "OBC"]);
    expect(parseJsonStringArray("[]")).toEqual([]);
    expect(parseJsonStringArray("null")).toEqual([]);
  });

  it("derives application mode and occupation tags cleanly", () => {
    expect(parseApplicationMode("[Online - via CSC]\nStep 1...")).toBe("Online - via CSC");
    expect(parseApplicationMode("[Offline]\nVisit nearest office")).toBe("Offline");

    const inferred = inferStudentAndOccupations(
      "Post Matric Scholarship for SC Students",
      "Financial assistance for college students",
      "Student must be enrolled in UG/PG",
      ["Education & Learning"]
    );
    expect(inferred.isStudentScheme).toBe(true);
    expect(inferred.occupationTags).toContain("Student");
  });

  it("extracts documents list and benefit types", () => {
    expect(
      parseDocumentsRequired("- Aadhaar Card\n- Income Certificate<br>- Bank Passbook")
    ).toEqual(["Aadhaar Card", "Income Certificate", "Bank Passbook"]);

    expect(
      inferBenefitType("Merit Award", "Monthly scholarship of Rs 1500", ["Education & Learning"])
    ).toBe("Scholarship & Stipend");
  });
});
