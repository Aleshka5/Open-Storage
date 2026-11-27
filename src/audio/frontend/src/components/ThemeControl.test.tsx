import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeControl } from "./ThemeControl";

/** The dropdown control of ADR-0015: one glass pill, a menu of three choices. */
describe("ThemeControl", () => {
  let host: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  function render(preference: "light" | "dark" | "system" = "dark") {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root.render(<ThemeControl preference={preference} onChange={() => {}} />);
    });
  }

  function trigger(): HTMLButtonElement | null {
    return host.querySelector<HTMLButtonElement>(".theme-trigger");
  }

  it("shows the current choice on one glass pill", () => {
    render("light");
    const button = trigger();
    expect(button?.getAttribute("aria-haspopup")).toBe("menu");
    expect(button?.getAttribute("aria-expanded")).toBe("false");
    expect(button?.textContent).toContain("Light");
    expect(host.querySelectorAll(".theme-menu")).toHaveLength(0);
  });

  it("opens a menu of the three choices and closes after a pick", () => {
    render("dark");
    const button = trigger()!;
    act(() => button.click());
    expect(trigger()?.getAttribute("aria-expanded")).toBe("true");
    const items = Array.from(host.querySelectorAll<HTMLButtonElement>("[role='menuitemradio']"));
    expect(items.map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
    expect(items[1]?.getAttribute("aria-checked")).toBe("true");

    act(() => items[0].click());
    expect(host.querySelectorAll(".theme-menu")).toHaveLength(0);
  });
});
