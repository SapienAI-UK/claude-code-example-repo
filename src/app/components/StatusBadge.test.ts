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
  ])("severity %i shows the %s label with the %s icon", (severity, label, category) => {
    const html = render(severity, label);
    expect(html).toContain(`data-icon="${category}"`);
    expect(html).toContain(label);
    expect(html.indexOf("<svg")).toBeLessThan(html.indexOf(label));
  });

  it("hides the icon from assistive technology and draws it in the status colour", () => {
    const html = render(6, "Severe Delays");
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<svg[^>]*stroke="currentColor"/);
  });

  it("gives the icon no text, so the label is the badge's only text", () => {
    const html = render(9, "Minor Delays");
    const text = html.replace(/<[^>]+>/g, "");
    expect(text).toBe("Minor Delays");
  });
});
