import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";

function render(severity: number, label: string): string {
  return renderToStaticMarkup(createElement(StatusBadge, { severity, label }));
}

describe("StatusBadge", () => {
  it.each([
    [10, "Good Service", "good"],
    [9, "Minor Delays", "minor"],
    [6, "Severe Delays", "severe"],
    [2, "Suspended", "suspended"],
    [20, "Service Closed", "closed"],
  ])("severity %i shows a decorative %s icon for the %s category and the label", (severity, label, category) => {
    const html = render(severity, label);
    expect(html).toContain(`data-icon="${category}"`);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toContain(label);
  });

  it("keeps the label as the badge's only text", () => {
    const html = render(9, "Minor Delays");
    expect(html.replace(/<[^>]+>/g, "")).toBe("Minor Delays");
  });
});
