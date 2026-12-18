import { preview } from "vite";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
const dir = process.env.OUT || "captures";
await mkdir(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  for (const [name, width, height] of [
    ["hero", 1440, 900],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text());
        process.exitCode = 1;
      }
    });
    await page.addInitScript(() => {
      window.framesTaken = [];
      new MutationObserver((changes) => {
        if (changes.some((c) => c.attributeName === "data-ready"))
          window.framesTaken.push(performance.now());
      }).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-ready"],
      });
    });
    await page.goto(server.resolvedUrls.local[0]);
    for (const p of (process.env.STEPS || "0 18 35 46 53 65 81 100")
      .split(" ")
      .map(Number)) {
      await page.waitForLoadState("domcontentloaded");
      await page.evaluate(async (p) => {
        scrollTo(
          0,
          ((document.documentElement.scrollHeight - innerHeight) * p) / 100,
        );
        await document.fonts.ready;
      }, p);
      await page.waitForTimeout(830);
      await page.waitForSelector("[data-ready=still]", { timeout: 45000 });
      await page.screenshot({ path: dir + "/" + name + p + ".png" });
      console.log(
        name,
        p,
        await page.evaluate(() => {
          const t = window.framesTaken;
          window.framesTaken = [];
          return { frames: t.length, ms: Math.round(t.at(-1) - t[0]) };
        }),
      );
    }
    await page.getByRole("button", { name: "Pink", exact: true }).click();
    await page.waitForFunction(
      () => document.querySelector("strong").textContent === "Pink",
    );
    await page.locator("#sound").click();
    await page.waitForSelector("[aria-pressed=true]#sound");
    await page.locator("#sound").click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("#home").click();
    await page.waitForFunction(
      () =>
        scrollY === 0 &&
        document.querySelector("main").dataset.ready === "still",
    );
    await page.getByText("Audio", { exact: true }).click();
    await page.waitForFunction(() =>
      document.querySelector("output").textContent.startsWith("06"),
    );
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
