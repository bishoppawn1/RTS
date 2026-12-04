// Run against a served checkout with Playwright installed and Chromium available.
// Each isolated browser context represents a different commander.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkLobby() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling"],
  });
  const pages = [];
  const errors = [];
  async function commander() {
    const page = await browser.newPage({ viewport: { width: 980, height: 780 } });
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(process.argv[2] || "http://127.0.0.1:8000/");
    await page.click("#multiplayer");
    pages.push(page);
    return page;
  }
  try {
    const host = await commander();
    await host.click("#createLobby");
    await host.locator("#room").waitFor();
    const code = await host.locator("#roomCode").innerText();
    assert.match(code, /^[A-Z2-9]{6}$/);
    for (let n = 1; n <= 4; n++) {
      const guest = await commander();
      await guest.fill("#joinCode", code.toLowerCase());
      await guest.click("#joinForm button");
      if (n === 4) await guest.getByText("This lobby is full.").waitFor();
      else await host.locator("#roomCount").getByText((n + 1) + "/4").waitFor();
    }
    if (process.argv[3] === "versus") {
      await host.click("#deployRoom");
      const guest = pages[2];
      await guest.waitForFunction(() => versus.match?.time > 0);
      const pad = await guest.evaluate(() => {
        const r = document.getElementById("vsMap").getBoundingClientRect();
        const p = new Painter(null, Math.min((r.width - 16) / 64, (r.height - 32) / 34), r.width / 2, r.height / 2 + 6);
        const pad = versus.match.entities.find(o => o.type === "helipad" && o.seat === 2);
        const [x, y] = p.screen(pad.x, pad.y, .65);
        return [r.left + x, r.top + y];
      });
      await guest.mouse.click(...pad);
      await guest.getByRole("button", {name: /Basin bomber/}).click();
      for (const page of pages.slice(0, 4))
        await page.waitForFunction(() => versus.match.entities.some(o => o.seat === 2 && o.queue?.[0]?.type === "bomber"));
      await guest.click("#vsBuild");
      await guest.getByRole("button", {name: /Oil well/}).click();
      const field = await guest.evaluate(() => {
        const r = document.getElementById("vsMap").getBoundingClientRect();
        const p = new Painter(null, Math.min((r.width - 16) / 64, (r.height - 32) / 34), r.width / 2, r.height / 2 + 6);
        const field = versus.match.deposits[2 * 4 + 1];
        const [x,y] = p.screen(field.x,field.y);
        return [r.left+x,r.top+y];
      });
      await guest.mouse.click(...field);
      for (const page of pages.slice(0, 4)) {
        await page.waitForFunction(() => versus.match.stats[2].oilDelivered > 0, null, {timeout: 90000});
        assert.equal(await page.evaluate(() => versus.match.stats[0].oilDelivered), 0);
      }
      for (const page of pages.slice(1, 4)) {
        await page.click("#vsLobby");
        await page.click("#leaveRoom");
      }
      await host.getByText("Victory! Your HQ is the last standing.").waitFor();
      assert.deepEqual(errors, []);
      return;
    }
    await pages[2].click("#leaveRoom");
    await host.locator("#roomCount").getByText("3/4").waitFor();
    await host.selectOption("#lobbyMode", "coop");
    await host.click("#deployRoom");
    const guest = pages[1];
    await guest.waitForFunction(() => coop.running && sim.time > 0);
    await guest.click("#openBuild");
    await guest.click('#buildCards button[data-type="barracks"]');
    const site = await guest.evaluate(() => {
      const rect = canvas.getBoundingClientRect();
      for (let x = -9; x < 10; x++) {
        for (let y = -8; y < 8; y++) {
          const plot = sim.footprint("barracks", { x, y });
          if (!plot.valid) continue;
          const [a, b] = field.p.screen(plot.x, plot.y);
          if (document.elementFromPoint(rect.left + a, rect.top + b) === canvas)
            return [rect.left + a, rect.top + b];
        }
      }
    });
    assert.ok(site, "a visible build site is required");
    await guest.mouse.click(...site);
    for (const page of [host, guest, pages[3]])
      await page.waitForFunction(() => sim.facilities.some(b => b.type === "barracks" && b.team === "ally"));
    const late = pages[4];
    await late.click("#joinForm button");
    await late.getByText("The match has already started.").waitFor();
    await host.click("#multiplayer");
    await host.click("#leaveRoom");
    await guest.getByText("The host closed the connection.").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
checkLobby().catch(error => { console.error(error); process.exitCode = 1; });
