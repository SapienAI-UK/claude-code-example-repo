import { describe, expect, it } from "vitest";
import { NON_DISRUPTED_SEVERITIES, categorise, compareSeverity, isDisrupted } from "./severity";

describe("Part Closure (severity 5)", () => {
  it("is categorised as severe", () => {
    expect(categorise(5)).toBe("severe");
  });

  it("counts as disrupted", () => {
    expect(isDisrupted(5)).toBe(true);
  });

  it("is not in NON_DISRUPTED_SEVERITIES", () => {
    expect(NON_DISRUPTED_SEVERITIES).not.toContain(5);
  });

  it("sorts as worse than Good Service", () => {
    expect(compareSeverity(5, 10)).toBeLessThan(0);
    expect(compareSeverity(10, 5)).toBeGreaterThan(0);
  });
});

describe("isDisrupted by status", () => {
  const disrupted: [string, number][] = [
    ["Part Closure", 5],
    ["Severe Delays", 6],
    ["Part Closed", 11],
    ["Suspended", 2],
    ["Part Suspended", 3],
    ["Not Running", 16],
    ["Minor Delays", 9],
    ["Reduced Service", 7],
  ];
  const notDisrupted: [string, number][] = [
    ["Good Service", 10],
    ["No Issues", 18],
    ["Information", 19],
    ["Planned Closure", 4],
    ["Closed", 1],
    ["Service Closed", 20],
  ];

  it.each(disrupted)("%s (%i) is disrupted", (_name, severity) => {
    expect(isDisrupted(severity)).toBe(true);
    expect(NON_DISRUPTED_SEVERITIES).not.toContain(severity);
  });

  it.each(notDisrupted)("%s (%i) is not disrupted", (_name, severity) => {
    expect(isDisrupted(severity)).toBe(false);
    expect(NON_DISRUPTED_SEVERITIES).toContain(severity);
  });
});
