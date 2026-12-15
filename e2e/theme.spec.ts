import type { Browser, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addLinkedDeal, column, emptyDatabase, resetToSampleData, stack } from "./helpers";

// The color mode (L1 to L7): the toggle, that the choice is kept, and that dark covers everything.

const APP = `http://127.0.0.1:${stack.webPort}`;
const SECTIONS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];
const SAVED = "accountable-theme";

const DARK_PAGE = "rgb(4, 35, 46)";
const LIGHT_PAGE = "rgb(240, 244, 245)";
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";

const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });
const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });
const theme = (page: Page) => page.evaluate(() => document.documentElement.getAttribute("data-theme"));
const saved = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVED);
const css = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

async function chooseDark(page: Page) {
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
}

/** A browser of its own, so nothing is shared with the page the test started with. */
async function freshPage(browser: Browser, options: { colorScheme?: "dark" | "light" } = {}) {
  const context = await browser.newContext({ baseURL: APP, viewport: { width: 1440, height: 900 }, ...options });
  return { context, page: await context.newPage() };
}

test.describe("the toggle", () => {
  test("starts in light with no saved choice, at the far right of the top bar after the date", async ({ page }) => {
    await page.goto("/");
    await expect(toDark(page)).toBeVisible();
    expect(await theme(page)).toBeNull();
    expect(await css(page, "html", "background-color")).toBe(LIGHT_PAGE);

    const bar = (await page.getByRole("banner").boundingBox())!;
    const date = (await page
      .getByText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/)
      .first()
      .boundingBox())!;
    const toggle = (await toDark(page).boundingBox())!;
    expect(toggle.x).toBeGreaterThan(date.x + date.width);
    expect(bar.x + bar.width - (toggle.x + toggle.width)).toBeLessThan(24);
    expect(toggle.width).toBe(36);
  });

  test("turns the page dark and back, and the label and icon follow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner").locator("svg.lucide-moon")).toBeVisible();
    await chooseDark(page);
    expect(await theme(page)).toBe("dark");
    expect(await css(page, "html", "background-color")).toBe(DARK_PAGE);
    expect(await css(page, "html", "color-scheme")).toBe("dark");
    await expect(page.getByRole("banner").locator("svg.lucide-sun")).toBeVisible();

    await toLight(page).click();
    await expect(toDark(page)).toBeVisible();
    expect(await theme(page)).toBe("light");
    expect(await css(page, "html", "background-color")).toBe(LIGHT_PAGE);
  });

  test("works from the keyboard", async ({ page }) => {
    await page.goto("/");
    await toDark(page).focus();
    await page.keyboard.press("Enter");
    await expect(toLight(page)).toBeFocused();
    expect(await theme(page)).toBe("dark");
  });
});

test.describe("remembering the choice", () => {
  test("holds after a reload, on every section and on a record page opened from its address", async ({
    page,
    request,
  }) => {
    const { deal } = await addLinkedDeal(request, "Theme Check");
    await page.goto("/");
    await chooseDark(page);
    expect(await saved(page)).toBe("dark");

    await page.reload();
    await expect(toLight(page)).toBeVisible();
    expect(await theme(page)).toBe("dark");
    expect(await css(page, "html", "background-color")).toBe(DARK_PAGE);

    for (const address of [...SECTIONS, `/deals/${deal.id}`]) {
      await page.goto(address);
      await expect(toLight(page), address).toBeVisible();
      expect(await theme(page), address).toBe("dark");
    }

    await toLight(page).click();
    expect(await saved(page)).toBe("light");
    await page.reload();
    await expect(toDark(page)).toBeVisible();
    expect(await theme(page)).toBe("light");
  });

  test("a fresh browser starts in light, even after another one chose dark", async ({ browser }) => {
    const first = await freshPage(browser);
    await first.page.goto("/");
    await chooseDark(first.page);
    const second = await freshPage(browser);
    await second.page.goto("/");
    await expect(toDark(second.page)).toBeVisible();
    expect(await theme(second.page)).toBeNull();
    await first.context.close();
    await second.context.close();
  });

  test("a saved value that isn't light or dark opens in light, with no console error", async ({ browser }) => {
    for (const value of ["purple", "DARK", "", "null"]) {
      const { context, page } = await freshPage(browser);
      await context.addInitScript(([key, wrong]) => localStorage.setItem(key, wrong), [SAVED, value]);
      await page.goto("/");
      await expect(toDark(page)).toBeVisible();
      expect(await theme(page), value).toBeNull();
      expect(await css(page, "html", "background-color"), value).toBe(LIGHT_PAGE);
      await context.close();
    }
  });

  test("ignores the device's own setting, both ways", async ({ browser }) => {
    const { context, page } = await freshPage(browser, { colorScheme: "dark" });
    await page.goto("/");
    await expect(toDark(page)).toBeVisible();
    expect(await css(page, "html", "background-color")).toBe(LIGHT_PAGE);

    await chooseDark(page);
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    await expect(toLight(page)).toBeVisible();
    expect(await css(page, "html", "background-color")).toBe(DARK_PAGE);
    await context.close();
  });

  test("a saved dark choice is already on the first paint, before the app's script has run", async ({ browser }) => {
    const { context, page } = await freshPage(browser);
    await context.addInitScript((key) => localStorage.setItem(key, "dark"), SAVED);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const asked = new Promise<void>((resolve) => {
      void page.route(/\/src\/main\.tsx/, async (route) => {
        resolve();
        await held;
        await route.continue();
      });
    });
    const loading = page.goto("/", { waitUntil: "domcontentloaded" });
    // The page has been read and the app's script is on hold, so nothing of the app has drawn yet.
    await asked;

    expect(await page.locator("#root").innerHTML()).toBe("");
    expect(await theme(page)).toBe("dark");
    await expect.poll(() => css(page, "html", "background-color")).toBe(DARK_PAGE);
    expect(await css(page, "html", "color-scheme")).toBe("dark");

    release();
    await loading;
    await expect(toLight(page)).toBeVisible();
    await context.close();
  });

  test("with storage that throws on every read and write, the toggle still works and nothing shows", async ({
    browser,
  }) => {
    const { context, page } = await freshPage(browser);
    await context.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("The operation is insecure.", "SecurityError");
        },
      });
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await chooseDark(page);
    expect(await theme(page)).toBe("dark");
    expect(await css(page, "html", "background-color")).toBe(DARK_PAGE);
    await toLight(page).click();
    await expect(toDark(page)).toBeVisible();
    await context.close();
  });
});

test.describe("on the screens that replace a page", () => {
  test.beforeEach(({ expectConsoleError }) => {
    expectConsoleError(/Failed to load resource|Failed to fetch|ERR_|status of 500|Something went wrong/);
  });

  async function worksHere(page: Page) {
    await chooseDark(page);
    expect(await theme(page)).toBe("dark");
    expect(await css(page, "html", "background-color")).toBe(DARK_PAGE);
    await toLight(page).click();
    await expect(toDark(page)).toBeVisible();
  }

  test("a record that no longer exists", async ({ page }) => {
    await page.goto("/deals/999999");
    await expect(page.getByText("This deal no longer exists")).toBeVisible();
    await worksHere(page);
  });

  test("an address that isn't a page", async ({ page }) => {
    await page.goto("/nowhere");
    await expect(page.getByText("This page no longer exists")).toBeVisible();
    await worksHere(page);
  });

  test("a lost connection", async ({ page }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.goto("/");
    await expect(page.getByRole("alert").first()).toContainText("Can't reach Accountable");
    await worksHere(page);
    await chooseDark(page);
    const message = page.getByRole("alert").first();
    expect(await message.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(255, 255, 255)");
  });

  test("a read that failed", async ({ page }) => {
    await page.route(
      (url) => url.pathname === "/api/deals",
      (route) =>
        route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"Something went wrong."}' }),
    );
    await page.goto("/deals");
    await expect(page.getByRole("button", { name: "Try again" }).first()).toBeVisible();
    await worksHere(page);
  });
});

/** Every piece of HTML text that misses 4.5:1 against what it sits on, by the browser's own colors. */
async function lowContrast(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    // The canvas reads any color the browser does, including the mixed ones.
    const read = (value: string): number[] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000";
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const data = context.getImageData(0, 0, 1, 1).data;
      return [data[0], data[1], data[2], data[3] / 255];
    };
    const over = (top: number[], below: number[]) =>
      [0, 1, 2].map((at) => top[at] * top[3] + below[at] * (1 - top[3])).concat(1);
    const luminance = (color: number[]) => {
      const [r, g, b] = color.slice(0, 3).map((channel) => {
        const unit = channel / 255;
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number[], b: number[]) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (light + 0.05) / (dark + 0.05);
    };
    const behind = (element: Element) => {
      const layers: number[][] = [];
      for (let node: Element | null = element; node; node = node.parentElement) {
        const color = read(getComputedStyle(node).backgroundColor);
        if (color[3] > 0) layers.push(color);
        if (color[3] >= 1) break;
      }
      return layers.reduceRight((below, layer) => over(layer, below), [255, 255, 255, 1]);
    };
    const faded = (element: Element) => {
      for (let node: Element | null = element; node; node = node.parentElement) {
        if (parseFloat(getComputedStyle(node).opacity) < 1) return true;
      }
      return false;
    };
    // The exception from concern 2: small white text on the exact brand Cerulean and Raspberry.
    const WHITE = "255,255,255";
    const EXACT = ["17,138,178", "239,71,111"];

    const problems: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
      if (["SCRIPT", "STYLE"].includes(element.tagName)) continue;
      const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());
      const typed = element instanceof HTMLInputElement && element.value !== "" && !/checkbox|radio/.test(element.type);
      if (!own && !typed) continue;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (box.width < 2 || box.height < 2 || style.visibility !== "visible") continue;
      if (element.closest(":disabled, [aria-disabled='true']") || faded(element)) continue;

      const background = behind(element);
      const text = over(read(style.color), background);
      const key = (color: number[]) => color.slice(0, 3).map(Math.round).join(",");
      if (key(text) === WHITE && EXACT.includes(key(background))) continue;
      const found = ratio(text, background);
      if (found < 4.5) {
        const label = (element.textContent ?? element.getAttribute("value") ?? "").trim().slice(0, 30);
        problems.push(
          `${element.tagName.toLowerCase()} "${label}" rgb(${key(text)}) on rgb(${key(background)}) is ${found.toFixed(2)}:1`,
        );
      }
    }
    return problems;
  });
}

async function walkScreens(page: Page, withData: boolean) {
  const found: string[] = [];
  const addresses = [...SECTIONS];
  if (withData) {
    await page.goto("/deals");
    await expect(page.locator("tbody tr a").first()).toBeVisible();
    const record = await page.locator("tbody tr a").first().getAttribute("href");
    addresses.push(record!);
  }
  for (const address of addresses) {
    await page.goto(address);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    found.push(...(await lowContrast(page)).map((problem) => `${address}: ${problem}`));
  }
  return found;
}

test.describe("dark mode covers everything, in readable colors (L4, L5)", () => {
  test("every piece of text reaches 4.5:1 on the sections and a record page, with sample data", async ({ page }) => {
    resetToSampleData();
    await page.goto("/");
    await chooseDark(page);
    expect(await walkScreens(page, true)).toEqual([]);
  });

  test("and with an empty database, on the empty states", async ({ page }) => {
    emptyDatabase();
    await page.goto("/");
    await chooseDark(page);
    expect(await walkScreens(page, false)).toEqual([]);
  });

  test("the same walk in light mode, as a guard: anything it finds is reported and not fixed here (L3)", async ({
    page,
  }) => {
    resetToSampleData();
    const found = await walkScreens(page, true);
    for (const problem of found)
      test.info().annotations.push({ type: "light mode, already below 4.5:1", description: problem });
    expect(found.length, found.join("\n")).toBe(0);
  });

  test("nothing in a section is left in a light color: no panel, card or table row is white", async ({ page }) => {
    resetToSampleData();
    await page.goto("/");
    await chooseDark(page);
    for (const address of SECTIONS) {
      await page.goto(address);
      await page.waitForLoadState("networkidle");
      const whites = await page.evaluate(() =>
        [...document.body.querySelectorAll<HTMLElement>("*")]
          .filter((element) => {
            const color = getComputedStyle(element).backgroundColor;
            return color === "rgb(255, 255, 255)" || color === "rgb(240, 244, 245)" || color === "rgb(253, 236, 241)";
          })
          .map((element) => `${element.tagName.toLowerCase()} ${element.className}`.slice(0, 80)),
      );
      expect(whites, address).toEqual([]);
    }
  });
});

test.describe("dialogs, pickers and messages in dark mode (L4)", () => {
  test.beforeEach(() => resetToSampleData());

  test("a form dialog, its picker and the dim behind them", async ({ page }) => {
    await page.goto("/deals");
    await chooseDark(page);
    await page.getByRole("button", { name: "Add deal" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BLACK);

    // Sea Mist at 20%, over whatever sits behind it.
    const dim = await dialog.evaluate((element) => {
      const overlay = element.parentElement!;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.fillStyle = getComputedStyle(overlay).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    });
    expect(Math.abs(dim[0] - 205)).toBeLessThanOrEqual(4);
    expect(Math.abs(dim[1] - 216)).toBeLessThanOrEqual(4);
    expect(Math.abs(dim[2] - 219)).toBeLessThanOrEqual(4);
    expect(dim[3]).toBe(51);

    await page.getByRole("combobox", { name: "Organization" }).click();
    const picker = page.getByRole("dialog").last();
    await expect(picker.getByPlaceholder(/^Search /)).toBeVisible();
    expect(await picker.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BLACK);
  });

  test("a delete dialog", async ({ page }) => {
    await page.goto("/organizations");
    await chooseDark(page);
    await page
      .getByRole("button", { name: /^Delete / })
      .first()
      .click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BLACK);
    expect(await dialog.evaluate((element) => getComputedStyle(element).color)).toBe(SEA_MIST);
  });

  test("a message", async ({ page }) => {
    await page.goto("/organizations");
    await chooseDark(page);
    await page
      .getByRole("button", { name: /^Edit / })
      .first()
      .click();
    await page.getByRole("dialog").getByRole("button", { name: /^Save/ }).click();
    const message = page.locator("[data-sonner-toast]").first();
    await expect(message).toContainText("Organization saved.");
    expect(await message.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BLACK);
    expect(await message.evaluate((element) => getComputedStyle(element).color)).toBe(SEA_MIST);
  });

  test("a message in light mode is still Sonner's own white", async ({ page }) => {
    await page.goto("/organizations");
    await page
      .getByRole("button", { name: /^Edit / })
      .first()
      .click();
    await page.getByRole("dialog").getByRole("button", { name: /^Save/ }).click();
    const message = page.locator("[data-sonner-toast]").first();
    await expect(message).toContainText("Organization saved.");
    expect(await message.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
    expect(await message.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(23, 23, 23)");
  });

  test("a dragged card and its landing slot", async ({ page }) => {
    await page.goto("/pipeline");
    await chooseDark(page);
    const first = page.locator("[data-deal]").first();
    const box = (await first.boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
    await page.mouse.move(box.x + 260, box.y + 80, { steps: 10 });
    const slot = page.getByTestId("drop-gap");
    await expect(slot).toBeVisible();
    expect(await slot.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(42, 80, 92)");
    await page.mouse.up();
  });
});

test.describe("switching keeps everything where it was (L6)", () => {
  test.beforeEach(() => resetToSampleData());

  test("a table's search, sort and page, and the address", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("searchbox").fill("a");
    await page.getByRole("button", { name: "Industry" }).click();
    await expect(page.getByRole("columnheader", { name: /Industry/ })).toHaveAttribute("aria-sort", "ascending");
    await expect(page.locator("tbody tr").first()).toBeVisible();
    const address = page.url();
    const rows = await page.locator("tbody tr").allInnerTexts();

    await chooseDark(page);
    expect(page.url()).toBe(address);
    await expect(page.getByRole("searchbox")).toHaveValue("a");
    expect(await page.locator("tbody tr").allInnerTexts()).toEqual(rows);
  });

  test("an open dialog and what was typed in it", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Typed before the switch");
    // The dialog is modal, so a person can't reach the toggle. The page can still be switched under it.
    await page
      .getByRole("button", { name: "Switch to dark mode", includeHidden: true })
      .evaluate((button) => button.click());
    expect(await theme(page)).toBe("dark");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByLabel("Name")).toHaveValue("Typed before the switch");
  });

  test("a scrolled panel, and the revenue line, which isn't drawn again", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
    await page.waitForTimeout(1800);

    const list = page.locator("ul.overflow-y-auto").last();
    await list.evaluate((element) => (element.scrollTop = 60));
    const before = await list.evaluate((element) => element.scrollTop);
    expect(before).toBeGreaterThan(0);
    await page
      .locator(".recharts-line-curve")
      .first()
      .evaluate((line) => ((window as never as { __line: Element }).__line = line));

    await chooseDark(page);
    const after = await page.evaluate(() => ({
      same: document.querySelector(".recharts-line-curve") === (window as never as { __line: Element }).__line,
      stroke: getComputedStyle(document.querySelector(".recharts-line-curve")!).stroke,
      dash: document.querySelector(".recharts-line-curve")!.getAttribute("stroke-dasharray"),
    }));
    expect(after.same).toBe(true);
    expect(after.stroke).toBe(SEA_MIST);
    expect(await list.evaluate((element) => element.scrollTop)).toBe(before);
  });
});

test.describe("the Won stage swaps its two colors, and nothing else changes (L4)", () => {
  test.beforeEach(() => resetToSampleData());

  async function colors(page: Page) {
    await page.goto("/pipeline");
    await expect(page.locator("[data-deal]").first()).toBeVisible();
    const head = (stage: string) =>
      column(page, stage)
        .locator("> div")
        .first()
        .evaluate((element) => ({
          fill: getComputedStyle(element).backgroundColor,
          text: getComputedStyle(element).color,
        }));
    const out = { won: await head("won"), new: await head("new"), lost: await head("lost") };
    await page.goto("/deals");
    const chip = page.locator("td span").filter({ hasText: /^Won$/ }).first();
    await expect(chip).toBeVisible();
    const chipColors = await chip.evaluate((element) => ({
      fill: getComputedStyle(element).backgroundColor,
      text: getComputedStyle(element).color,
    }));
    await page.goto("/");
    const funnel = page.getByRole("region", { name: "Sales funnel" });
    await expect(funnel.locator("svg path").first()).toBeVisible();
    const segment = await funnel
      .locator('path[fill="var(--color-won-fill)"]')
      .first()
      .evaluate((element) => getComputedStyle(element).fill);
    return { ...out, chip: chipColors, segment };
  }

  test("Midnight with Sea Mist text in light, Sea Mist with Midnight text in dark", async ({ page }) => {
    const light = await colors(page);
    expect(light.won).toEqual({ fill: MIDNIGHT, text: SEA_MIST });
    expect(light.chip).toEqual({ fill: MIDNIGHT, text: SEA_MIST });
    expect(light.segment).toBe(MIDNIGHT);

    await chooseDark(page);
    const dark = await colors(page);
    expect(dark.won).toEqual({ fill: SEA_MIST, text: MIDNIGHT });
    expect(dark.chip).toEqual({ fill: SEA_MIST, text: MIDNIGHT });
    expect(dark.segment).toBe(SEA_MIST);

    expect(dark.new).toEqual(light.new);
    expect(dark.lost).toEqual(light.lost);
  });
});
