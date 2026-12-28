// Headless Chrome for the films and the pictures. Needs google-chrome and
// playwright-core (`npm i --no-save playwright-core`, or PLAYWRIGHT=<path to its index.mjs>).
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright-core");

export async function open(width, height) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (error) => {
    throw error;
  });
  return { browser, page };
}
