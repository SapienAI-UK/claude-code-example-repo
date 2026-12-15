import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";

const render = (severity: number, label: string) =>
  renderToStaticMarkup(createElement(StatusBadge, { severity, label }));

// One severity per category (see CATEGORY_BY_SEVERITY in src/lib/tfl/severity.ts).
const CASES = [
  { category: "good", severity: 10, label: "Good Service" },
  { category: "minor", severity: 9, label: "Minor Delays" },
  { category: "severe", severity: 6, label: "Severe Delays" },
  { category: "suspended", severity: 16, label: "Suspended" },
  { category: "closed", severity: 20, label: "Service Closed" },
];

describe("StatusBadge", () => {
  it.each(CASES)("shows an icon before the label for $category", ({ category, severity, label }) => {
    const html = render(severity, label);
    expect(html).toContain(`data-category="${category}"`);
    expect(html).toMatch(new RegExp(`<svg[^>]*>.*</svg>${label}</span>$`));
  });

  it("hides the icon from assistive technology and draws it in the status colour", () => {
    for (const { severity, label } of CASES) {
      const html = render(severity, label);
      expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
      expect(html).toContain("currentColor");
      expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  it("gives each category a different icon", () => {
    const icons = CASES.map(({ severity, label }) => render(severity, label).match(/<svg.*<\/svg>/)?.[0]);
    expect(new Set(icons).size).toBe(CASES.length);
  });
});
