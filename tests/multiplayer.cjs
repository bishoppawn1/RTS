// Run against a served checkout with Playwright installed and Chromium available.
// Each isolated browser context represents a different commander.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkLobby() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [
      "--disable-features=WebRtcHideLocalIpsWithMdns",
      "--disable-background-timer-throttling",
    ],
  });
  const pages = [];
  const errors = [];
  async function placeBuilding(guest, type) {
    await guest.click('#buildCards [data-type="' + type + '"]');
    const plot = await guest.evaluate(type => {
      const rect = canvas.getBoundingClientRect();
      for (let dx = -8; dx <= 8; dx++)
        for (let dy = -8; dy <= 8; dy++) {
          const p = sim.footprint(type, {x: sim.hq.x + dx, y: sim.hq.y + dy});
          if (!p.valid) continue;
          const [x,y] = field.p.screen(p.x,p.y);
          if (document.elementFromPoint(rect.left+x, rect.top+y) === canvas)
            return [rect.left+x, rect.top+y];
        }
    }, type);
    assert(plot);
    await guest.mouse.click(...plot);
  }
  async function commander() {
    const page = await browser.newPage({ viewport: { width: 980, height: 780 } });
    page.on("pageerror", (error) => errors.push(error.message));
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
    const withAI = process.argv[3] === "ai";
    const capacity = withAI || ["duel","openSeats"].includes(process.argv[3]) ? 2 : 4;
    if (withAI) {
      assert(await host.locator("#deployRoom").isDisabled());
      await host.click("#addAI");
      assert(await host.locator("#deployRoom").isEnabled());
      await host.click("#removeAI");
    }
    for (let n = 1; n <= (capacity === 2 ? 1 : 4); n++) {
      const guest = await commander();
      await guest.fill("#joinCode", code.toLowerCase());
      await guest.click("#joinForm button");
      if (n === 4) await guest.getByText("This lobby is full.").waitFor();
      else
        await host
          .locator("#roomCount")
          .getByText(n + 1 + "/4")
          .waitFor();
    }
    if (process.argv[3] === "openSeats") {
      await host.selectOption("#roomFaction", "guild");
      await pages[1].selectOption("#roomFaction", "farwatch");
      await host.locator("#roomRoster").getByText(/Farwatch/).waitFor();
      await host.selectOption("#versusMap","faultGates");
      assert(await host.locator("#deployRoom").isEnabled());
      await host.click("#deployRoom");
      for (const page of pages) {
        await page.waitForFunction(()=>versus.match?.operationId==="faultGates" && sim.time>0);
        assert.deepEqual(await page.evaluate(()=>sim.players.map(p=>!!p.ai)),[false,false]);
        assert.deepEqual(await page.evaluate(()=>sim.players.map(p=>p.hq.faction)),["guild","farwatch"]);
        await page.click("#openBuild");
        assert.deepEqual(await page.evaluate(() => sim.players.map((_, seat) =>
          sim.units.filter(u => u.seat === seat).map(u => [u.type, u.maxHp]))), [[["truck",70]],[["truck",90]]]);
        const special = page === host ? "forge" : "observatory";
        await page.locator('#buildCards [data-type="' + special + '"]').waitFor();
        assert.equal(await page.locator('#buildCards [data-type="siegeBattery"]').count(), page === host ? 0 : 1);
      }
      const guest = pages[1];
      for (const type of ["siegeBattery", "observatory"]) {
        if (await guest.locator("#buildMenu").isHidden()) await guest.click("#openBuild");
        await placeBuilding(guest, type);
        for (const page of pages)
          await page.waitForFunction(type => sim.facilities.some(b => b.seat === 1 && b.type === type), type);
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if (withAI) {
      const guest = pages[1];
      assert(await host.locator("#deployRoom").isEnabled());
      await host.selectOption("#versusMap","foothold");
      await guest.getByText("2/2",{exact:true}).first().waitFor();
      assert(await host.locator("#addAI").isDisabled());
      assert(await host.locator("#deployRoom").isEnabled());
      await host.selectOption("#versusMap","crownSound");
      await host.click("#addAI");
      await host.click("#addAI");
      await guest.getByText("Commander 4 · AI · Ironclad", {exact:true}).waitFor();
      assert(await host.locator("#addAI").isDisabled());
      assert(await guest.locator("#addAI").isHidden());
      await host.selectOption("#lobbyMode","coop");
      await guest.waitForFunction(()=>document.getElementById("roomCount").textContent==="2/4");
      await host.selectOption("#lobbyMode","versus");
      await host.click("#addAI");
      await host.click("#addAI");
      await host.click("#deployRoom");
      for (const [seat,page] of pages.entries()) {
        await page.waitForFunction(()=>versus.match?.operationId==="crownSound" && sim.time>8);
        const state = await page.evaluate(()=>[sim.seat,sim.players.map(p=>!!p.ai),
          sim.facilities.filter(f=>f.type==="factory" && f.seat>=2).length,
          sim.sites.filter(s=>s.type==="oil" && s.seat>=2).length]);
        assert.deepEqual(state,[seat,[false,false,true,true],2,2]);
      }
      await guest.click("#multiplayer");
      await guest.click("#leaveRoom");
      await host.waitForFunction(()=>!sim.players[1].alive && sim.players[3].alive && !sim.finished);
      assert.deepEqual(errors,[]);
      return;
    }
    if (["versus", "duel"].includes(process.argv[3])) {
      const map = capacity === 4 ? "crownSound" : "tidewater";
      await host.selectOption("#versusMap", map);
      const guest = pages[1],
        clients = pages.slice(0, capacity);
      await guest.waitForFunction(map => document.querySelector("#versusMap").value === map,map);
      await host.click("#deployRoom");
      for (const page of clients) {
        await page.waitForFunction(map => versus.match?.operationId === map && sim.time > 0,map);
        assert(await page.evaluate(() => selected[0] === sim.hq && !sim.spotted(sim.enemy)));
      }
      // Build the first production facility through the HUD before training.
      assert.deepEqual(await guest.evaluate(() => sim.structures.filter(b => b.team === "ally" && b.built)
        .map(b => b.type).sort()), ["hq","metal","refinery"]);
      await guest.click("#openBuild");
      await placeBuilding(guest, "barracks");
      await guest.waitForFunction(() => sim.facilities.some(b => b.seat === 1 && b.type === "barracks" && b.built));
      const barracks = await guest.evaluate(() => {
        const obj = sim.facilities.find((o) => o.type === "barracks" && o.team === "ally");
        field.center(obj);
        field.render(selected, null, null, null, null);
        const [x, y, w, h] = obj.labelRect,
          r = canvas.getBoundingClientRect();
        return [r.left + x + w / 2, r.top + y + h / 2];
      });
      await guest.mouse.click(...barracks);
      await guest.click('#cards [data-type="gunner"]');
      for (const page of clients)
        await page.waitForFunction(() =>
          sim.facilities.some((b) => b.seat === 1 && b.queue?.some((j) => j.type === "gunner")),
        );
      await guest.click("#openBuild");
      for (const type of [
        "armory",
        "avionicsLab",
        "pylon",
        "turret",
        "shipyard",
        "navalBureau",
        "seaTurret",
      ])
        assert.equal(await guest.locator('#buildCards [data-type="' + type + '"]').count(), 1);
      await guest.click('#buildCards [data-type="oil"]');
      const site = await guest.evaluate(() => {
        const obj = sim.sites.find(
          (s) => s.type === "oil" && sim.spotted(s) && sim.canPlace(s, "oil"),
        );
        field.center(obj);
        field.render(selected, mode, null, null, null);
        const [x, y, w, h] = obj.labelRect,
          r = canvas.getBoundingClientRect();
        return [r.left + x + w / 2, r.top + y + h / 2];
      });
      await guest.mouse.click(...site);
      for (const page of clients)
        await page.waitForFunction(() => sim.players[1].counters.oilDelivered > 0, null, {
          timeout: 90000,
        });
      await guest.click("#vsArmy");
      assert(
        await guest.evaluate(() => selected.length >= 1 && selected.every((o) => o.seat === 1 && o.type !== "truck")),
      );
      for (const page of clients.slice(1)) {
        await page.click("#multiplayer");
        await page.click("#leaveRoom");
      }
      await host.getByText("Victory! Your HQ is the last standing.").waitFor();
      assert.deepEqual(errors, []);
      return;
    }
    await pages[2].click("#leaveRoom");
    await host.locator("#roomCount").getByText("3/4").waitFor();
    await host.selectOption("#lobbyMode", "coop");
    await host.selectOption("#roomFaction", "guild");
    await pages[1].waitForFunction(() => {
      const picker = document.querySelector("#roomFaction");
      return picker.disabled && picker.value === "guild";
    });
    await host.click("#deployRoom");
    const guest = pages[1];
    await guest.waitForFunction(() => coop.running && sim.time > 0);
    assert.equal(await guest.evaluate(() => sim.hq.faction), "guild");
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
      await page.waitForFunction(() =>
        sim.facilities.some((b) => b.type === "barracks" && b.team === "ally"),
      );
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
checkLobby().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
