const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const sources = ["maps", "sim", "art", "world", "navigation", "checkpoint"].map(
  (name) => fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8"),
);
const runtime = vm.createContext({});
for (const source of sources) vm.runInContext(source, runtime);
const {
  Battle,
  TYPES,
  Navigation,
  generateTerrain,
  Painter,
  radarProjection,
  inWater,
  islandRegion,
  waterBanks,
  Field,
  packCheckpoint,
  unpackCheckpoint,
} = vm.runInContext(
  "({Battle, TYPES, Navigation, generateTerrain, Painter, radarProjection, inWater, islandRegion, waterBanks, Field, packCheckpoint, unpackCheckpoint})",
  runtime,
);
function game(operation, layout) {
  const b = new Battle(operation, "standard", layout);
  b.nav = new Navigation(b, generateTerrain(b).things);
  return b;
}
function advance(b, seconds) {
  for (let i = 0; i < Math.ceil(seconds * 20); i++) b.tick(0.05);
}
function plot(b, type, near = b.hq) {
  const legal = [];
  for (let col = -9; col < 10; col++)
    for (let row = -7; row < 9; row++) {
      const fp = b.footprint(type, { x: col + 0.5, y: row });
      if (fp.valid) legal.push(fp);
    }
  assert(legal.length, "a legal footprint must exist");
  return legal.sort(
    (a, c) =>
      Math.hypot(near.x - a.x, near.y - a.y) -
      Math.hypot(near.x - c.x, near.y - c.y),
  )[0];
}
test("refineries exchange one affordable batch without recording a delivery", () => {
  const b = game("tidewater");
  const refinery = b.refineries()[0];
  const sea = b.build(plot(b, "seaRefinery"), "seaRefinery");
  assert(sea);
  b.metal = 60;
  assert.equal(b.exchange(sea, "buyOil"), false);
  assert.equal(b.exchange(b.hq, "buyOil"), false);
  assert.equal(b.exchange(b.refineries("enemy")[0], "buyOil"), false);
  assert.equal(b.exchange(refinery, "unknown"), false);
  assert(b.exchange(refinery, "buyOil"));
  assert.equal(b.metal, 0);
  assert.equal(b.oil, 20);
  assert.equal(b.exchange(refinery, "buyOil"), false);
  b.updateBuildings(TYPES.seaRefinery.buildTime);
  assert(b.exchange(sea, "buyMetal"));
  assert.equal(b.metal, 40);
  assert.equal(b.oil, 0);
  assert.equal(b.exchange(refinery, "buyMetal"), false);
  assert.equal(b.stats.ally.oilDelivered, 0);
  assert.equal(b.stats.ally.metalDelivered, 0);
  assert.equal(b.oilDelivered, false);
  const view = {camera:{x:0,y:0,zoom:1}, selection:[refinery]};
  const saved = unpackCheckpoint(packCheckpoint(b,view)).battle;
  assert.equal(saved.metal,40);
  assert.equal(saved.oil,0);
});

test("Versus exchanges spend only the issuing commander's stockpile", () => {
  const m = versusGame(2, "fourCorners");
  const first = m.refineries()[0];
  const initial = {metal:m.metal, oil:m.oil};
  m.forSeat(1, () => {
    assert.equal(m.exchange(first,"buyOil"),false);
    assert(m.exchange(m.refineries()[0],"buyOil"));
    assert.equal(m.metal,initial.metal-60);
    assert.equal(m.oil,initial.oil+20);
  });
  assert.equal(m.metal,initial.metal);
  assert.equal(m.oil,initial.oil);
});

test("grid construction reserves the footprint and grants exactly one truck at completion", () => {
  const b = game(),
    site = plot(b, "refinery");
  assert.equal(b.build({ x: 15, y: 15 }, "refinery"), null);
  assert.equal(b.build(b.hq, "refinery"), null);
  assert.equal(b.metal, 420);
  const refinery = b.build(site, "refinery");
  assert(refinery);
  assert.equal(b.metal, 270);
  assert.equal(b.build(site, "refinery"), null);
  advance(b, 9.9);
  assert(!refinery.built);
  assert(!b.units.some((u) => u.depot === refinery));
  advance(b, 0.2);
  const trucks = b.units.filter((u) => u.depot === refinery);
  assert.equal(trucks.length, 1);
  const truck = trucks[0];
  assert.equal(truck.job.type, "metal");
  let delivered = false;
  for (let i = 0; i < 2000 && !delivered; i++) {
    const cargo = truck.cargo,
      metal = b.metal;
    b.tick(0.05);
    if (cargo && !truck.cargo) {
      assert(b.metal >= metal + cargo);
      const dock = b.exitPoint(refinery);
      assert(Math.hypot(truck.x - dock.x, truck.y - dock.y) < 0.35);
      delivered = true;
    }
  }
  assert(delivered);
  assert.equal(b.units.filter((u) => u.depot === refinery).length, 1);
  const second = b.build(plot(b, "refinery"), "refinery");
  advance(b, 10.1);
  assert(second.built);
  assert.equal(
    b.units.filter((u) => u.type === "truck" && u.depot === second).length,
    1,
  );
});
test("independent timed production, resource assignments, exclusive loading, and rallies", () => {
  const b = game();
  b.metal = 2000;
  const refinery = b.refineries()[0];
  const well = b.sites.find((s) => s.type === "oil");
  assert.equal(b.build(well, "metal"), null);
  assert(b.build(well, "oil"));
  const barracks = b.build(plot(b, "barracks"), "barracks"),
    factory = b.build(plot(b, "factory"), "factory");
  assert(barracks && factory);
  assert(!b.train(barracks, "infantry"));
  assert(!b.train(factory, "truck"));
  advance(b, 14.1);
  assert(well.built && factory.built && barracks.built);
  assert(!b.train(b.hq, "infantry"));
  assert(!b.train(barracks, "tank"));
  assert(!b.train(factory, "infantry"));
  assert(!b.train(factory, "tank"));
  const rally = { x: 1.65, y: 0.05 };
  b.setRally(factory, rally);
  b.setRally(barracks, rally);
  assert(b.train(barracks, "infantry"));
  assert(b.train(factory, "truck"));
  advance(b, 4.05);
  const infantry = b.units.find(
    (u) => u.team === "ally" && u.type === "infantry",
  );
  assert(infantry);
  assert.equal(infantry.goal, barracks.rally);
  const trucks = b.units.filter((u) => u.team === "ally" && u.type === "truck");
  assert.equal(trucks.length, 2);
  assert.equal(trucks[1].goal, factory.rally);
  trucks.forEach((u) => b.command([u], well, well));
  let loaded = false,
    delivered = false;
  for (let i = 0; i < 4000; i++) {
    const oil = b.oil;
    b.tick(0.05);
    assert(well.reserve <= 160 && well.reserve >= 0);
    assert(trucks.filter((u) => u.job === well && u.progress > 0).length <= 1);
    assert(trucks.every((u) => u.cargo <= 60));
    loaded ||= trucks.some((u) => u.cargoType === "oil" && u.cargo);
    if (b.oil > oil) {
      const dock = b.exitPoint(refinery);
      assert(trucks.some((u) => Math.hypot(u.x - dock.x, u.y - dock.y) < 0.35));
      delivered = true;
    }
    if (b.oil >= 55) break;
  }
  assert(loaded && delivered);
  const oil = b.oil,
    metal = b.metal;
  assert(b.train(factory, "tank"));
  assert.equal(b.oil, oil - 55);
  assert.equal(b.metal, metal - 180);
  advance(b, 8.05);
  assert.equal(
    b.units.filter((u) => u.type === "tank" && u.sourceId === factory.id).length,
    1,
  );
});
test("a Move order bypasses enemies while Attack Move engages and resumes", () => {
  for (const kind of ["move", "attackMove"]) {
    const b = new Battle();
    b.units = [];
    const tank = b.spawn("tank", { x: 0, y: 0 }),
      foe = b.spawn("infantry", { x: 2, y: 1 }, "enemy");
    foe.cool = 100; // Isolate acquisition as the unit passes a contact.
    const destination = { x: 8, y: 0 };
    b.command([tank], destination, null, kind);
    advance(b, 3);
    if (kind === "move") {
      assert.equal(foe.hp, foe.maxHp);
      assert(tank.x > 2);
    } else {
      assert(foe.hp < foe.maxHp);
      assert(tank.goal);
      assert.equal(tank.x, 0);
    }
    advance(b, 18);
    assert.equal(tank.goal, null);
    assert(Math.abs(tank.x - 8) < 0.05);
  }
});
test("nearby selection includes friendly units of all types and excludes distant units", () => {
  const b = new Battle();
  b.units = [];
  const a = b.spawn("tank", b.hq),
    c = b.spawn("truck", { x: b.hq.x + 4, y: b.hq.y });
  b.spawn("infantry", { x: b.hq.x + 6, y: b.hq.y });
  b.spawn("infantry", b.hq, "enemy");
  assert.equal(b.nearbyUnits(b.hq).length, 2);
  assert(b.nearbyUnits(a).includes(c));
});
test("tactical map and field project, pick, and orient the same world points", () => {
  const field = new Painter(null, 47, 381, 197);
  field.cx = 3;
  field.cy = -4;
  const radar = radarProjection(170, 88);
  for (const [x, y] of [
    [-8, 9],
    [1, 1],
    [3, -4],
    [14, -12],
    [-55, -71],
    [55, 39],
    [36, 22],
    [-6, -44],
  ]) {
    const ground = radar.groundPoint(...radar.screen(x, y));
    assert(Math.hypot(ground.x - x, ground.y - y) < 1e-9);
    const fieldPoint = field.groundPoint(...field.screen(x, y));
    assert(Math.hypot(ground.x - fieldPoint.x, ground.y - fieldPoint.y) < 1e-9);
  }
  const corners = [
    [0, 0],
    [760, 0],
    [760, 394],
  ].map(([x, y]) => {
    const p = field.groundPoint(x, y);
    return radar.screen(p.x, p.y);
  });
  assert(Math.abs(corners[0][1] - corners[1][1]) < 1e-9);
  assert(Math.abs(corners[1][0] - corners[2][0]) < 1e-9);
});

test("both sides start with one working mine, one refinery and one assigned truck", () => {
  const b = game();
  for (const team of ["ally", "enemy"]) {
    const mines = b.sites.filter(
      (s) => s.team === team && s.built && s.type === "metal",
    );
    const refineries = b.refineries(team);
    const trucks = b.units.filter((u) => u.team === team && u.type === "truck");
    assert.equal(mines.length, 1);
    assert.equal(refineries.length, 1);
    assert.equal(trucks.length, 1);
    assert.equal(trucks[0].job, mines[0]);
    assert.equal(trucks[0].depot, refineries[0]);
    b.assign(
      trucks[0],
      b.sites.find((s) => s.team !== team && s.built),
    );
    assert.equal(trucks[0].job, mines[0]);
  }
  assert.equal(b.objective(), "Build an oil well");
});

test("group production buys one unit per click at the first available finish time", () => {
  const b = game();
  b.metal = 2500;
  const factories = Array.from({ length: 3 }, () => b.build(plot(b, "factory"), "factory"));
  b.updateBuildings(14);
  b.oil = 55;
  const before = b.metal;
  assert(b.train(factories, "tank"));
  assert.equal(b.metal, before - 180);
  assert.equal(b.oil, 0);
  assert(!b.train(factories, "tank"));
  assert.deepEqual(factories.map(f => f.queue.length), [1, 0, 0]);
  for (let i = 0; i < 2; i++) assert(b.train(factories, "truck"));
  assert.deepEqual(factories.map(f => f.queue.length), [1, 1, 1]);
  factories[2].queue[0].left = 0.5;
  assert(b.train(factories, "truck"));
  assert.equal(factories[2].queue.length, 2);
  b.metal = 3000;
  while (factories[0].queue.length < 5) assert(b.train(factories[0], "truck"));
  while (factories.some(f => f.queue.length < 5)) assert(b.train(factories, "truck"));
  const balance = b.metal;
  assert(!b.train(factories, "truck"));
  assert.equal(b.metal, balance);
});

test("northern base funds construction, delivers both resources and sends trained units to HQ", () => {
  const b = game();
  let deliveredMetal = false,
    deliveredOil = false,
    trainedTank = false;
  const openingTank = b.units.find(
    (u) => u.team === "enemy" && u.type === "tank",
  );
  for (let i = 0; i < 7800 && !b.end; i++) {
    const loaded = b.units
      .filter((u) => u.team === "enemy" && u.type === "truck" && u.cargo)
      .map((u) => [u, u.cargoType]);
    b.tick(0.05);
    for (const [u, type] of loaded)
      if (!u.cargo) {
        assert.equal(u.depot.team, "enemy");
        assert(u.job === null || u.job.team === "enemy");
        if (type === "oil") deliveredOil = true;
        else deliveredMetal = true;
      }
    trainedTank ||= b.units.some(
      (u) =>
        u.team === "enemy" &&
        ["lightTank", "tank", "heavyTank"].includes(u.type) &&
        u !== openingTank &&
        u.raiding,
    );
  }
  assert(deliveredMetal && deliveredOil);
  assert(trainedTank);
  assert.equal(b.end, "Headquarters lost");
  for (const type of ["barracks", "factory"])
    assert(
      b.facilities.some(
        (f) => f.team === "enemy" && f.type === type && f.built,
      ),
    );
  const enemyFactory = b.facilities.find(
    (f) => f.team === "enemy" && f.type === "factory",
  );
  assert(!b.train(enemyFactory, "tank"));
  assert.equal(b.oil, 0);
});
test("specialists gain their target bonuses and field medics heal friendly infantry only", () => {
  function hit(type, targetType) {
    const b = new Battle();
    b.units = [];
    const shooter = b.spawn(type, { x: 5, y: 3 }),
      target = b.spawn(targetType, { x: 6, y: 3 }, "enemy");
    b.tick(0.05);
    return target.maxHp - target.hp;
  }
  assert(hit("rocketeer", "tank") > hit("rocketeer", "infantry"));
  assert(hit("gunner", "infantry") > hit("gunner", "tank"));
  const b = new Battle();
  b.units = [];
  const p = { x: 4, y: 4 },
    medic = b.spawn("medic", p),
    friend = b.spawn("rocketeer", p),
    tank = b.spawn("tank", p),
    enemy = b.spawn("infantry", p, "enemy");
  friend.hp -= 3;
  tank.hp -= 10;
  enemy.hp -= 10;
  tank.cool = friend.cool = enemy.cool = 5;
  b.tick(0.05);
  assert.equal(friend.hp, friend.maxHp);
  assert.equal(tank.hp, tank.maxHp - 10);
  assert.equal(enemy.hp, enemy.maxHp - 10);
  assert(medic.cool > 0);
});

test("both factories produce three armor classes with distinct costs, speed, and strength", () => {
  const b = game();
  b.nextDecision = Infinity;
  for (const team of ["ally", "enemy"]) {
    const stock = b.stock(team);
    stock.metal = 2400;
    stock.oil = 600;
    if (team === "enemy") b.enemyConstruction("factory");
    const factory =
      team === "ally"
        ? b.build(plot(b, "factory"), "factory")
        : b.facilities.find((s) => s.type === "factory" && s.team === team);
    assert(factory);
    b.updateBuildings(14);
    const metal = stock.metal,
      oil = stock.oil;
    for (const type of ["lightTank", "tank", "heavyTank"])
      assert(b.train(factory, type, team));
    assert.equal(stock.metal, metal - 580);
    assert.equal(stock.oil, oil - 175);
    assert.equal(factory.queue.map((j) => j.left).join(","), "6,8,13");
    for (const t of [6, 8, 13]) b.updateBuildings(t);
    const [light, medium, heavy] = ["lightTank", "tank", "heavyTank"].map(
      (type) => b.units.find((u) => u.team === team && u.type === type),
    );
    assert(light.hp < medium.hp && medium.hp < heavy.hp);
  }
  for (const [type, hit] of [
    ["lightTank", 17],
    ["tank", 32],
    ["heavyTank", 55],
  ]) {
    const duel = new Battle();
    duel.units = [];
    const tank = duel.spawn(type, { x: 6, y: 4 }),
      rocket = duel.spawn("rocketeer", { x: 7, y: 4 }, "enemy");
    duel.tick(0.05);
    assert.equal(tank.maxHp - tank.hp, 42);
    assert.equal(rocket.maxHp - rocket.hp, hit);
  }
  const race = new Battle();
  race.units = [];
  const runners = ["lightTank", "tank", "heavyTank"].map((type) =>
    race.spawn(type, { x: 5, y: 4 }),
  );
  for (const u of runners) race.command([u], { x: 10, y: 4 }, null, "move");
  advance(race, 1);
  assert(runners[0].x > runners[1].x && runners[1].x > runners[2].x);
});
test("a solo scout car covers a ten-tile Foothold route in under 3.5 seconds", () => {
  const b = game();
  const scout = b.spawn("scoutCar", { x: -8.5, y: 0.5 });
  const destination = { x: -8.5, y: 10.5 };
  b.command([scout], destination, null, "move");
  advance(b, 3.45);
  assert.equal(scout.goal, null);
  assert(Math.hypot(scout.x - destination.x, scout.y - destination.y) < 0.25);
});
test("a sustained northern economy fields light and heavy armor in attack waves", () => {
  const b = game();
  b.hq.hp = b.hq.maxHp = 20000;
  const initialTank = b.units.find(
    (u) => u.team === "enemy" && u.type === "tank",
  );
  const seen = new Set();
  for (let i = 0; i < 12000 && seen.size < 3; i++) {
    b.tick(0.05);
    for (const u of b.units)
      if (
        u !== initialTank &&
        u.team === "enemy" &&
        u.raiding &&
        ["lightTank", "tank", "heavyTank"].includes(u.type)
      )
        seen.add(u.type);
  }
  assert.equal(seen.size, 3);
});

test("both armies fire to the displayed reach and hold fire just outside it", () => {
  for (const [type, reach] of Object.entries({
    infantry: 4.6,
    gunner: 5,
    rocketeer: 6.7,
    lightTank: 5.4,
    tank: 6.3,
    heavyTank: 7,
  })) {
    for (const team of ["ally", "enemy"]) {
      const b = new Battle();
      b.units = [];
      const shooter = b.spawn(type, { x: 7, y: 12 }, team);
      const foe = b.spawn(
        "truck",
        { x: 7 + reach + 0.03, y: 12 },
        team === "ally" ? "enemy" : "ally",
      );
      foe.hold = true;
      b.tick(0.05);
      assert.equal(foe.hp, foe.maxHp);
      foe.x -= 0.06;
      b.tick(0.05);
      assert(foe.hp < foe.maxHp, type + " should engage at its new range");
      assert.equal(shooter.x, 7);
    }
  }
});

test("helipads launch aircraft that fly direct routes across water and land", () => {
  const b = game();
  b.nextDecision = Infinity;
  b.metal = 600;
  b.oil = 200;
  const pad = b.build(plot(b, "helipad"), "helipad");
  assert(pad && !b.train(pad, "helicopter"));
  b.updateBuildings(12);
  const water = { x: 13, y: 0 };
  assert.equal(b.nav.cost[b.nav.cell(water)], 0);
  b.setRally(pad, water);
  assert.equal(pad.rally.x, water.x);
  assert(b.train(pad, "helicopter"));
  assert.equal(b.metal, 235);
  assert.equal(b.oil, 110);
  b.updateBuildings(10);
  const heli = b.units.find((u) => u.type === "helicopter");
  assert.equal(heli.x, pad.x);
  advance(b, 16);
  assert.equal(heli.goal, null);
  assert(Math.hypot(heli.x - water.x, heli.y - water.y) < 0.05);
  b.command([heli], { x: 17, y: 0 }, null, "move");
  advance(b, 2);
  assert(Math.abs(heli.x - 17) < 0.05);
});
test("aircraft engage and are vulnerable only to weapons that can reach them", () => {
  for (const [type, damage] of [
    ["tank", 0],
    ["heavyTank", 0],
    ["infantry", 8],
    ["rocketeer", 32],
    ["gunner", 5],
    ["helicopter", 20],
  ]) {
    const b = new Battle();
    b.units = [];
    const ground = b.spawn(type, { x: 5, y: 9 });
    const air = b.spawn("helicopter", { x: 6, y: 9 }, "enemy");
    b.tick(0.05);
    assert.equal(air.maxHp - air.hp, damage, type);
    assert.equal(ground.maxHp - ground.hp, 20);
    if (damage) assert(b.shots.some((shot) => shot.tz > 1));
  }
});
test("the northern base finances and sends a helicopter from its own helipad", () => {
  const b = game();
  b.hq.hp = b.hq.maxHp = 50000;
  let flyer;
  for (let i = 0; i < 20000 && !flyer; i++) {
    b.tick(0.05);
    flyer = b.units.find(
      (u) => u.team === "enemy" && u.type === "helicopter" && u.raiding,
    );
  }
  assert(
    b.facilities.some(
      (s) => s.team === "enemy" && s.type === "helipad" && s.built,
    ),
  );
  assert(flyer);
});

test("rebuilding navigation reserves construction and restores the exact terrain after loss", () => {
  const b = game();
  const initial = Array.from(b.nav.cost);
  const factory = b.build(plot(b, "factory"), "factory");
  const center = b.nav.cell(factory);
  assert(initial[center] > 0);
  assert.equal(b.nav.cost[center], 0);
  const underConstruction = Array.from(b.nav.cost);
  b.nav.rebuild();
  assert.deepEqual(Array.from(b.nav.cost), underConstruction);
  b.hit(b.enemy, factory, 1, b.enemy, 1);
  b.removeDestroyedStructures();
  assert.deepEqual(Array.from(b.nav.cost), initial);
});
test("a hauler must reach the loading bay, and a blocked route cannot complete remotely", () => {
  const b = game();
  b.nextDecision = Infinity;
  const truck = b.units.find((u) => u.team === "ally" && u.type === "truck");
  const origin = { x: truck.x, y: truck.y };
  const mine = truck.job;
  b.nav.cost.fill(0);
  b.nav.cost[b.nav.cell(truck)] = 1;
  b.nav.cost[b.nav.cell({ x: mine.x + 2, y: mine.y + 0.5 })] = 1;
  b.nav.version++;
  for (let i = 0; i < 100; i++) b.route(truck, 0.05);
  assert.equal(truck.cargo, 0);
  assert.equal(mine.loader, null);
  assert.equal(
    b.move(truck, { x: mine.x + 1.55, y: mine.y + 0.55 }, 0.05, 1.25),
    false,
  );
  assert(Math.hypot(truck.x - origin.x, truck.y - origin.y) < 0.05);
  b.nav.rebuild();
  // Leave the two nearby destinations clear for this precision movement check.
  b.units = [truck];
  const point = { x: 2, y: 3.4 };
  b.command([truck], point, null, "move");
  advance(b, 20);
  b.command([truck], { x: 2.19, y: 3.44 }, null, "move");
  advance(b, 1);
  assert(Math.hypot(truck.x - 2.19, truck.y - 3.44) < 0.05);
});

test("shipyards require twelve clear water tiles within reach and deploy paid boats into navigable water", () => {
  const inland = game();
  inland.oil = 100;
  assert.equal(inland.build({ x: 13, y: 0 }, "shipyard"), null);
  const b = game("tidewater");
  b.nextDecision = Infinity;
  assert(!b.facilities.some((b) => b.type === "shipyard"));
  for (const team of ["ally", "enemy"]) {
    const account = b.stock(team);
    account.metal = 1000;
    account.oil = 200;
    const y = team === "ally" ? -3 : Math.round(b.enemy.y);
    assert.equal(b.build({ x: 3.5, y }, "shipyard", team), null);
    assert.equal(b.build({ x: 17.5, y }, "shipyard", team), null);
    const port = b.build({ x: team === "ally" ? 7 : b.enemy.x - 8, y }, "shipyard", team);
    assert(port);
    assert.equal(b.build(port, "shipyard", team), null);
    assert(!b.nav.waterCost[b.nav.cell(port)]);
    assert(!b.train(port, "patrolBoat", team));
    b.updateBuildings(12);
    assert(!b.train(port, "tank", team));
    assert(b.train(port, "patrolBoat", team));
    b.updateBuildings(8);
    const boat = b.units.find(
      (u) => u.team === team && u.type === "patrolBoat",
    );
    assert(boat && b.nav.waterCost[b.nav.cell(boat)]);
    assert.equal(account.metal, 695);
    assert.equal(account.oil, 135);
    // Exercise routing without a previously deployed boat starting a fight.
    for (const unit of b.units) unit.cool = 1e6;
    const at = { x: 13, y: -4 };
    b.command([boat], at, null, "move");
    for (let i = 0; i < 2000 && boat.goal; i++) {
      b.tick(0.05);
      assert(b.nav.waterCost[b.nav.cell(boat)], "boats stay in the bay");
    }
    assert(Math.hypot(boat.x - at.x, boat.y - at.y) < 0.05);
    b.command([boat], { x: -6, y: -4 }, null, "move");
    for (let i = 0; i < 2000 && boat.goal; i++) b.tick(0.05);
    assert.equal(boat.goal, null);
    assert(b.nav.waterCost[b.nav.cell(boat)]);
    assert(boat.x > 2);
    port.hp = 0;
    b.removeDestroyedStructures();
    assert(!b.facilities.includes(port));
    assert(b.nav.waterCost[b.nav.cell(port)]);
    b.command([boat], { x: port.x + (team === "ally" ? 8 : -8), y: port.y }, null, "move");
    for (let i = 0; i < 1000 && boat.goal; i++) b.tick(0.05);
    assert(b.footprint("shipyard", port, team).valid);
  }
});
test("both coastal starting economies function and northern patrol boats reach firing distance of HQ", () => {
  const b = game("tidewater");
  b.hq.hp = b.hq.maxHp = 30000;
  // Leave the sea lane undefended while checking northern deployment and supplies.
  for (const u of b.units.filter(u => u.team === "ally")) u.cool = 1e6;
  const well = b.sites.find((s) => s.type === "oil" && s.team === "ally");
  assert(b.build(well, "oil"));
  let fired = false,
    enemyBoat = false;
  for (let i = 0; i < 15000 && !fired; i++) {
    b.tick(0.05);
    const boat = b.units.find(
      (u) => u.raiding && u.type === "patrolBoat" && u.team === "enemy",
    );
    if (boat) {
      enemyBoat = true;
      fired ||= b.shots.some(
        (s) =>
          s.x === boat.x &&
          s.y === boat.y &&
          s.tx === b.hq.x &&
          s.ty === b.hq.y,
      );
    }
  }
  assert(b.oilDelivered, "the coastal oil well can supply the player");
  assert(enemyBoat, "northern shipyard launched a patrol boat");
  assert(fired, "the naval lane reaches the player's HQ");
});

test("canceling a queued or active order refunds only the chosen producer and job", () => {
  const b = game();
  b.nextDecision = Infinity;
  b.metal = 1600;
  b.oil = 600;
  const a = b.build(plot(b, "factory"), "factory"),
    c = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  for (const f of [a, c]) {
    assert(b.train(f, "lightTank"));
    assert(b.train(f, "heavyTank"));
  }
  const [front, back] = a.queue,
    balance = [b.metal, b.oil];
  b.updateBuildings(3);
  assert.equal(b.cancelProduction(a, c.queue[1]), null);
  assert.equal(b.cancelProduction(a, back, "enemy"), null);
  assert.deepEqual(Object.values(b.cancelProduction(a, back)), [295, 95]);
  assert.equal(a.queue[0], front);
  assert.deepEqual(Object.values(b.cancelProduction(a, front)), [52, 12]);
  assert.equal(b.cancelProduction(a, front), null);
  assert.equal(a.queue.length, 0);
  assert.equal(c.queue.length, 2);
  assert.deepEqual([b.metal, b.oil], [balance[0] + 347, balance[1] + 107]);
  const completed = c.queue[0];
  b.updateBuildings(3);
  assert.equal(b.cancelProduction(c, completed), null);
  assert.equal(c.queue[0].type, "heavyTank");
});

test("a factory repairs one arrived vehicle at a time using its owner's metal", () => {
  const b = game();
  b.nextDecision = Infinity;
  b.metal = 1500;
  const f = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  b.units = [];
  const point = b.exitPoint(f);
  const heavy = b.spawn("heavyTank", point),
    light = b.spawn("lightTank", point);
  heavy.hp -= 19;
  light.hp -= 16;
  assert(b.requestRepair(heavy, f));
  assert(b.requestRepair(heavy, f));
  assert(b.requestRepair(light, f));
  assert.equal(f.repairLine.length, 2);
  assert(!b.requestRepair(b.spawn("infantry", point), f));
  const stock = b.metal;
  b.tick(0.25);
  assert.equal(heavy.hp, heavy.maxHp - 11);
  assert.equal(light.hp, light.maxHp - 16);
  assert.equal(b.metal, stock - 1);
  b.metal = 0;
  advance(b, 1);
  assert.equal(heavy.hp, heavy.maxHp - 11);
  assert.equal(b.metal, 0);
  b.metal = 8;
  advance(b, 5);
  assert.equal(b.metal, 4);
  assert.equal(heavy.hp, heavy.maxHp);
  assert.equal(light.hp, light.maxHp);
  assert.equal(f.repairLine.length, 0);
});
test("air, sea, and cargo repairs use compatible stations, preserve loads and release interrupted bays", () => {
  const b = game("tidewater");
  b.nextDecision = Infinity;
  b.metal = 2000;
  b.oil = 500;
  const pad = b.build(plot(b, "helipad"), "helipad"),
    port = b.build(plot(b, "shipyard"), "shipyard");
  const f = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  const air = b.spawn("helicopter", pad),
    boat = b.spawn("patrolBoat", b.exitPoint(port)),
    truck = b.units.find((u) => u.type === "truck" && u.team === "ally");
  const enemy = b.spawn("helicopter", { x: -18, y: 16 }, "enemy");
  for (const u of [air, boat, truck, enemy]) u.hp -= 12;
  assert(!b.requestRepair(air, f));
  assert(!b.requestRepair(boat, pad));
  assert(!b.requestRepair(enemy, pad));
  assert(b.requestRepair(air));
  assert(b.requestRepair(boat));
  assert.equal(air.service, pad);
  assert.equal(boat.service, port);
  truck.cargo = 12;
  truck.cargoType = "oil";
  const route = truck.job;
  assert(b.requestRepair(truck));
  assert.equal(truck.service, f);
  b.tick(0.05);
  assert.equal(truck.cargo, 12);
  assert.equal(truck.job, route);
  assert.equal(truck.hp, truck.maxHp - 12);
  b.command([truck], b.hq, null, "move");
  assert.equal(truck.service, null);
  assert(!f.repairLine.includes(truck));
  pad.hp = 0;
  b.removeDestroyedStructures();
  assert.equal(air.service, null);
  assert.equal(air.hp, air.maxHp - 12);
  advance(b, 3);
  assert.equal(boat.hp, boat.maxHp);
});

test("orders follow waypoints in sequence, patrol both legs, and stop immediately", () => {
  const b = new Battle();
  b.nextDecision = Infinity;
  b.units = [];
  const u = b.spawn("lightTank", { x: 6, y: 8 });
  b.command([u], { x: 9, y: 8 }, null, "move");
  b.command([u], { x: 9, y: 11 }, null, "attackMove", true);
  assert.equal(u.waypoints.length, 1);
  advance(b, 1);
  assert(u.x > 7 && u.y === 8);
  advance(b, 4);
  assert.equal(u.goal, null);
  assert(Math.abs(u.x - 9) < 0.05 && Math.abs(u.y - 11) < 0.05);
  b.command([u], { x: 12, y: 11 }, null, "patrol");
  advance(b, 2.4);
  assert(u.patrol.returning);
  assert(u.x < 12 && u.x > 10);
  advance(b, 2.4);
  assert(!u.patrol.returning && u.x > 9);
  b.stopUnits([u]);
  const x = u.x;
  advance(b, 3);
  assert.equal(u.x, x);
  assert.equal(u.goal, null);
  assert.equal(u.patrol, null);
  const truck = b.spawn("truck", { x: 3, y: 4 });
  truck.cargo = 20;
  truck.cargoType = "oil";
  b.stopUnits([truck]);
  advance(b, 2);
  assert.equal(truck.x, 3);
  assert.equal(truck.cargo, 20);
  b.assign(truck, b.sites[0]);
  advance(b, 1);
  assert.notEqual(truck.x, 3);
});
test("group orders center their formation and a producer keeps reinforcements individually selectable", () => {
  const b = new Battle();
  b.nextDecision = Infinity;
  b.units = [];
  const squad = Array.from({ length: 5 }, (_, i) =>
    b.spawn("lightTank", { x: 6 + i * 0.2, y: 8 }),
  );
  b.command(squad, { x: 10, y: 9 }, null, "move");
  const mean = squad.reduce((sum, u) => sum + u.goal.x, 0) / squad.length;
  assert(Math.abs(mean - 10) < 0.001);
  for (const [i, a] of squad.entries())
    for (const c of squad.slice(i + 1))
      assert(Math.hypot(a.goal.x - c.goal.x, a.goal.y - c.goal.y) > 1);
  const f = b.make("factory", { x: 0, y: 0 });
  const reinforcements = Array.from({ length: 5 }, () => b.deploy(f, "tank"));
  advance(b, 4);
  for (const [i, a] of reinforcements.entries())
    for (const c of reinforcements.slice(i + 1))
      assert(Math.hypot(a.x - c.x, a.y - c.y) > 0.85);
});

test("saved groups retain living friendly units or matching completed producers", () => {
  const b = game(),
    tank = b.spawn("tank", b.hq),
    truck = b.units.find((u) => u.type === "truck" && u.team === "ally");
  assert(b.saveGroup(0, [tank, truck, truck]));
  assert.equal(b.groupMembers(0).length, 2);
  assert(!b.saveGroup(0, [b.enemy]));
  assert(!b.saveGroup(0, [b.hq, tank]));
  truck.hp = 0;
  b.tick(0.05);
  assert.equal(b.groupMembers(0).length, 1);
  assert.equal(b.groupMembers(0)[0], tank);
  const f = b.build(plot(b, "factory"), "factory");
  assert(!b.saveGroup(1, [f]));
  b.updateBuildings(14);
  assert(b.saveGroup(1, [f]));
  f.hp = 0;
  b.removeDestroyedStructures();
  assert.equal(b.groupMembers(1).length, 0);
  assert.equal(new Battle().groupMembers(0).length, 0);
});

test("attack readiness depends on units available at any game time", () => {
  for (const [pressure, needed] of [
    ["relaxed", 6],
    ["standard", 4],
    ["veteran", 3],
  ]) {
    const b = new Battle("foothold", pressure);
    assert.equal(b.metal, b.enemyStock.metal);
    b.time = 10000;
    b.enemyTurn();
    assert(!b.units.some((u) => u.raiding));
    b.time = 1;
    for (let n = 0; n < needed; n++) b.spawn("infantry", b.enemy, "enemy");
    b.enemyTurn();
    assert(b.units.some((u) => u.raiding));
    assert.equal(b.alert.label, "Enemy force approaching");
  }
});
test("combat alerts prioritize HQ and after-action figures count actual deliveries, production and losses", () => {
  const b = game();
  b.nextDecision = Infinity;
  advance(b, 20);
  assert(b.stats.ally.metalDelivered > 0 && b.stats.enemy.metalDelivered > 0);
  assert.equal(b.metal, 420 + b.stats.ally.metalDelivered);
  assert.equal(b.stats.ally.produced, 0);
  const f = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  b.train(f, "truck");
  b.updateBuildings(4);
  assert.equal(b.stats.ally.produced, 1);
  const attacker = b.spawn(
    "heavyTank",
    { x: b.hq.x + 0.5, y: b.hq.y },
    "enemy",
  );
  b.command([attacker], b.hq, b.hq);
  b.tick(0.05);
  assert.equal(b.alert.label, "Command HQ under attack");
  b.warn("Hauler under attack", b.sites[0], 2, 7);
  assert.equal(b.alert.label, "Command HQ under attack");
  attacker.hp = 0;
  b.tick(0.05);
  assert.equal(b.stats.enemy.lost, 1);
  advance(b, 7.1);
  assert.equal(b.alert, null);
  assert.equal(b.stats.enemy.lost, 1);
});
test("a barracks opening can win the inland and legacy western coast fronts with earned resources", () => {
  for (const map of ["foothold", "tidewater"]) {
    const b = game(map, map === "tidewater" ? 4 : undefined);
    const barracks = b.build(plot(b, "barracks"), "barracks");
    const mine = b.sites.find(s => s.type === "metal" && s.team === "ally" && !s.built);
    assert(b.build(mine, "metal"));
    assert(b.build(plot(b, "refinery", mine), "refinery"));
    let fort, second;
    const sent = new Set(),
      lineup = map === "foothold" ? ["breacher", "rocketeer", "breacher", "medic"] : ["rocketeer", "rocketeer", "gunner", "medic"];
    let produced = 0,
      nextPush = 0;
    // Allow reinforcements time to cross the expanded front between pushes.
    for (let i = 0; b.time < 12 * 60 && !b.end; i++) {
      if (i % 30 === 0) {
        if (!fort && b.canBuy("turret"))
          fort = b.build(plot(b, "turret", b.sites[0]), "turret");
        if (fort && !second && b.metal >= 170) second = b.build(plot(b, "barracks"), "barracks");
        for (const producer of [barracks, second].filter(Boolean))
          if (b.train(producer, lineup[produced % 4])) produced++;
        const reserves = map === "foothold" ? b.units.filter(u => u.team === "ally" && u.type === "rocketeer").slice(0,6) : [];
        const army = b.units.filter(
          (u) => u.team === "ally" && u.type !== "truck" && !sent.has(u.id) && !reserves.includes(u),
        );
        if (army.length >= (map === "foothold" ? 20 : 16) && b.time >= nextPush) {
          army.forEach((u) => sent.add(u.id));
          if (map === "foothold") {
            // Keep a home guard and send breachers around the main road.
            b.command(army, {x:b.enemy.x-10, y:(b.enemy.y+b.hq.y)/2}, null, "move");
            b.command(army, b.enemy, null, "move", true);
          } else b.command(army, b.enemy, null, "attackMove");
          nextPush = b.time + (map === "foothold" ? 45 : 55);
        }
      }
      if (map === "foothold" && i % 60 === 0 && b.spotted(b.enemy)) {
        const attackers = b.units.filter(u => sent.has(u.id) && u.order !== b.enemy &&
          Math.hypot(u.x-b.enemy.x,u.y-b.enemy.y) < 15);
        if (attackers.length) b.command(attackers,b.enemy,b.enemy);
      }
      b.tick(0.05);
    }
    assert.equal(b.end, "Sector secured", map);
    assert(b.stats.ally.produced >= 4);
    assert(b.stats.ally.metalDelivered > 0);
  }
});

test("checkpoints keep both maps, entity references and future economy in sync", () => {
  for (const id of ["foothold", "tidewater"]) {
    const b = game(id);
    advance(b, 67);
    const truck = b.units.find((u) => u.team === "ally" && u.type === "truck");
    b.saveGroup(0, [truck]);
    const view = { camera: { x: 3, y: -4, zoom: id === "foothold" ? 0.2 : 1.4 }, selection: [truck] };
    const packed = packCheckpoint(b, view);
    const { battle: loaded, camera, selection } = unpackCheckpoint(packed);
    assert.equal(loaded.groupMembers(0)[0], selection[0]);
    assert.equal(
      selection[0].job,
      loaded.sites.find((s) => s.id === truck.job.id),
    );
    assert.equal(packCheckpoint(loaded, { camera, selection }), packed);
    advance(b, 75);
    advance(loaded, 75);
    assert.equal(
      packCheckpoint(loaded, { camera, selection }),
      packCheckpoint(b, view),
    );
  }
});
test("incompatible checkpoints and missing entity references are rejected", () => {
  const b = game(),
    view = { camera: { x: 0, y: 0, zoom: 1 }, selection: [] };
  const raw = JSON.parse(packCheckpoint(b, view));
  assert.throws(() => unpackCheckpoint("broken"));
  assert.throws(() => unpackCheckpoint(JSON.stringify({ ...raw, version: 0 })));
  assert.throws(() =>
    unpackCheckpoint(JSON.stringify({ ...raw, units: [{ ref: 999999 }] })),
  );
});

test("restoring a serviced tank reconnects the bay and preserves paid factory orders", () => {
  const b = game();
  b.metal = 1200;
  b.oil = 300;
  const factory = b.build(plot(b, "factory"), "factory");
  advance(b, 14.1);
  const tank = b.spawn("heavyTank", b.exitPoint(factory));
  tank.hp = 170;
  assert(b.requestRepair(tank, factory));
  assert(b.train(factory, "lightTank"));
  assert(b.train(factory, "tank"));
  advance(b, 1.3);
  const saved = unpackCheckpoint(
    packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [factory, tank],
    }),
  );
  const [station, heavy] = saved.selection;
  assert.equal(heavy.service, station);
  assert.equal(station.repairLine[0], heavy);
  assert.equal(station.queue[0].left, factory.queue[0].left);
  const expected = b.cancelProduction(factory, factory.queue[1]);
  assert.deepEqual(
    saved.battle.cancelProduction(station, station.queue[1]),
    expected,
  );
  advance(saved.battle, 20);
  assert.equal(heavy.hp, heavy.maxHp);
  assert.equal(station.queue.length, 0);
  assert.equal(station.repairLine.length, 0);
});

test("wheel zoom holds the same map point under the cursor across zoom levels", () => {
  const field = Object.assign(Object.create(Field.prototype), {
    cx: 2,
    cy: -4,
    zoom: 1,
  });
  const screen = () => {
    const p = new Painter(null, 40 * field.zoom, 500, 300);
    p.cx = field.cx;
    p.cy = field.cy;
    return p;
  };
  const anchor = screen().groundPoint(724, 361);
  for (const delta of [0.1, 0.4, 1, -0.8, -1]) {
    field.zoomBy(delta, anchor);
    const [x, y] = screen().screen(anchor.x, anchor.y);
    assert(Math.abs(x - 724) < 1e-8 && Math.abs(y - 361) < 1e-8);
  }
  assert.equal(field.zoom, 0.2);
  const cx = field.cx,
    cy = field.cy;
  field.zoomBy(0.1);
  assert.equal(field.cx, cx);
  assert.equal(field.cy, cy);
});

test("a tank's turret engages a side target without turning its tracks", () => {
  for (const type of ["lightTank", "tank", "heavyTank"]) {
    const b = new Battle();
    const u = b.spawn(type, { x: 8, y: 8 });
    u.angle = 0;
    const foe = b.spawn("infantry", { x: 8, y: 12 }, "enemy");
    b.tick(0.05);
    assert.equal(u.angle, 0);
    assert.equal(u.aimAngle, Math.PI / 2);
    assert(foe.hp < foe.maxHp);
    const shot = b.shots.find((s) => s.source === type);
    assert(shot && shot.duration > shot.life && shot.ty === foe.y);
    b.command([u], { x: 10, y: 8 }, null, "move");
    b.tick(0.05);
    assert(u.x > 8 && u.aimAngle === u.angle);
  }
});

test("specialists prefer effective in-range targets and honor explicit focus fire", () => {
  for (const [type, counter, other] of [
    ["rocketeer", "tank", "infantry"],
    ["gunner", "infantry", "lightTank"],
  ]) {
    const b = new Battle();
    b.units = [];
    const unit = b.spawn(type, { x: 9, y: 10 });
    const decoy = b.spawn(other, { x: 10, y: 10 }, "enemy");
    const match = b.spawn(counter, { x: 12, y: 10 }, "enemy");
    decoy.cool = match.cool = 100;
    b.tick(0.05);
    assert(match.hp < match.maxHp);
    assert.equal(decoy.hp, decoy.maxHp);
    b.command([unit], decoy, decoy);
    unit.cool = 0;
    const hp = match.hp;
    b.tick(0.05);
    assert(decoy.hp < decoy.maxHp);
    assert.equal(match.hp, hp);
  }
});
test("the northern barracks pays for a local counter and can hold it for defense", () => {
  for (const [incoming, count, response, cost] of [
    ["helicopter", 1, "rocketeer", 75],
    ["tank", 2, "rocketeer", 75],
    ["infantry", 3, "gunner", 65],
  ]) {
    const b = game();
    b.enemyConstruction("barracks");
    b.updateBuildings(8);
    const barracks = b.facilities.find(
      (s) => s.team === "enemy" && s.type === "barracks",
    );
    const group = Array.from({ length: count }, () =>
      b.spawn(incoming, { x: b.enemy.x + 12, y: b.enemy.y }),
    );
    b.enemyStock.metal = cost;
    b.enemyTurn();
    assert.equal(barracks.queue.length, 0);
    group.forEach((u) => (u.x = b.enemy.x + 7));
    b.enemyStock.metal = cost - 1;
    b.enemyTurn();
    assert.equal(barracks.queue.length, 0);
    b.enemyStock.metal = cost;
    b.enemyTurn();
    assert.equal(barracks.queue[0].type, response);
    assert.equal(b.enemyStock.metal, 0);
    b.enemyTurn();
    assert.equal(barracks.queue.length, 1);
    b.updateBuildings(6);
    const guard = b.units.find(
      (u) => u.team === "enemy" && u.type === response,
    );
    for (let i = 0; i < 4; i++) b.spawn("infantry", b.enemy, "enemy");
    b.enemyTurn();
    assert(!guard.raiding);
    assert(b.units.some((u) => u.raiding));
  }
});

test("refinery dispatch can release a dedicated hauler to automatic collection without losing cargo", () => {
  const b = game();
  b.nextDecision = 1e9;
  const t = b.units.find((u) => u.team === "ally" && u.type === "truck");
  const well = b.sites.find((s) => s.team === "ally" && s.type === "oil");
  assert.equal(b.assign(t, well), false);
  b.build(well, "oil");
  b.updateBuildings(8);
  t.cargo = 18;
  t.cargoType = "metal";
  assert(b.assign(t, well));
  assert.equal(t.job, well);
  const before = b.stats.ally.metalDelivered;
  advance(b, 10);
  assert(b.stats.ally.metalDelivered >= before + 18);
  assert(b.assign(t, null));
  assert.equal(t.manual, false);
  assert.equal(t.job, null);
  b.sites[0].reserve = 0;
  well.reserve = 100;
  t.cargo = 0;
  b.route(t, 0.05);
  assert.equal(t.job, well);
  assert.equal(
    b.assign(
      t,
      b.sites.find((s) => s.team === "enemy"),
    ),
    false,
  );
});

test("coastal monitors are paid shipyard units, prefer structures, and independently engage aircraft", () => {
  const b = game("tidewater");
  b.nextDecision = 1e9;
  b.metal = 1000;
  b.oil = 400;
  const port = b.build(plot(b, "shipyard"), "shipyard");
  b.updateBuildings(12);
  const m = b.metal,
    o = b.oil;
  assert(b.train(port, "monitor"));
  assert.equal(b.metal, m - 230);
  assert.equal(b.oil, o - 85);
  b.updateBuildings(13.9);
  assert(!b.units.some((u) => u.type === "monitor"));
  b.updateBuildings(0.2);
  const ship = b.units.find((u) => u.type === "monitor");
  assert(ship && b.nav.waterCost[b.nav.cell(ship)]);
  ship.x = b.enemy.x - 7;
  ship.y = b.enemy.y;
  const fighter = b.spawn("helicopter", { x: ship.x + 1, y: ship.y }, "enemy");
  const small = b.spawn("patrolBoat", { x: ship.x + 2, y: ship.y }, "enemy");
  b.tick(0.05);
  assert.equal(b.enemy.hp, b.enemy.maxHp - 70);
  assert.equal(fighter.hp, fighter.maxHp - TYPES.monitor.airDefense.damage);
  assert.equal(small.hp, small.maxHp);
  b.command([ship], small, small);
  ship.cool = 0;
  b.tick(0.05);
  assert.equal(small.hp, small.maxHp - 30);
  assert.equal(fighter.hp, fighter.maxHp - TYPES.monitor.airDefense.damage);
  ship.hp -= 30;
  assert(b.requestRepair(ship, port));
});
test("every ship can prioritize airborne enemies while keeping its orders and weapon cooldown", () => {
  const b = game("tidewater");
  b.nextDecision = Infinity;
  for (const type of TYPES.shipyard.produces) {
    for (const team of ["ally", "enemy"]) {
      b.units = [];
      const foe = team === "ally" ? "enemy" : "ally";
      const ship = b.spawn(type, { x: 10, y: -12 }, team);
      const plane = b.spawn("helicopter", { x: 12, y: -12 }, foe);
      const closer = b.spawn("helicopter", { x: 11, y: -12 }, foe);
      const friendly = b.spawn("helicopter", { x: 10, y: -12 }, team);
      const surface = b.spawn("landingShip", { x: 13, y: -12 }, foe);
      for (const unit of [plane, closer, friendly, surface]) {
        unit.cool = 10;
        unit.aaReadyAt = b.time + 10;
      }
      ship.holdingPosition = true;
      if (TYPES[type].damage) ship.order = surface;
      ship.cool = 10;
      b.command([ship], plane, plane);
      assert.equal(ship.aaFocusId, plane.id);
      b.tick(0.05);
      assert.equal(plane.maxHp - plane.hp, TYPES[type].airDefense.damage, type);
      assert.equal(closer.hp, closer.maxHp);
      assert.equal(friendly.hp, friendly.maxHp);
      assert(ship.holdingPosition && ship.cool > 9);
      if (TYPES[type].damage) assert.equal(ship.order, surface);
      b.tick(0.05);
      assert.equal(plane.maxHp - plane.hp, TYPES[type].airDefense.damage);
    }
  }
});
test("a sustained northern shipyard builds and deploys its heavy coastal unit", () => {
  const b = game("tidewater");
  b.hq.hp = b.hq.maxHp = 100000;
  let monitor;
  for (let i = 0; i < 13500 && !monitor; i++) {
    b.tick(0.1);
    monitor = b.units.find(
      (u) => u.team === "enemy" && u.type === "monitor" && u.raiding,
    );
  }
  assert(
    monitor,
    "the northern navy fields its monitor from delivered resources",
  );
  assert(b.nav.waterCost[b.nav.cell(monitor)]);
  assert(b.stats.enemy.oilDelivered >= 85);
});

test("a captured midfield extractor extends nearby construction only for its current owner", () => {
  for (const id of ["foothold", "tidewater"]) {
    const b = game(id);
    assert(
      b.nav.size === 449 &&
        Math.hypot(b.hq.x - b.enemy.x, b.hq.y - b.enemy.y) > 45,
    );
    const column = b.nav.route(b.spawn("scoutCar", {x:2.2,y:3.9}), b.enemy);
    if (b.operation.oppositeShore) assert.equal(column.length, 0);
    else assert(column.length > 65);
    const p = { x: -24, y: -33 };
    assert(Math.abs(b.nav.position(b.nav.cell(p)).y - p.y) < 0.01);
    const site = b.sites.find((s) => s.contested);
    assert(
      b.canPlace(site, site.type, "ally") &&
        b.canPlace(site, site.type, "enemy"),
    );
    assert(b.build(site, "metal", "ally"));
    assert(!b.canPlace(site, "metal", "enemy"));
    b.updateBuildings(7);
    site.hp = 0;
    b.removeDestroyedStructures();
    assert.equal(site.team, "neutral");
    assert(b.build(site, "metal", "enemy"));
    assert.equal(site.team, "enemy");
    b.updateBuildings(7);
    for (const team of ["ally", "enemy"]) {
      let available = false;
      for (let x = site.x - 2; x < site.x + 4 && !available; x++)
        for (let y = site.y - 3; y < site.y + 3 && !available; y++)
          available = b.footprint("barracks", { x, y }, team).valid;
      assert.equal(available, team === "enemy");
    }
  }
});

test("field mechanics repair nearby friendly armor using real metal and obey move orders", () => {
  const b = new Battle();
  b.units = [];
  b.metal = 1;
  const unit = b.spawn("mechanic", { x: 6, y: 5 }),
    tank = b.spawn("heavyTank", { x: 7, y: 5 });
  const infantry = b.spawn("infantry", unit),
    air = b.spawn("helicopter", unit);
  tank.hp -= 20;
  infantry.hp -= 35;
  air.hp -= 40;
  b.tick(0.05);
  assert.equal(tank.hp, tank.maxHp - 15);
  assert.equal(b.metal, 0);
  assert.equal(infantry.hp, infantry.maxHp - 35);
  assert.equal(air.hp, air.maxHp - 40);
  advance(b, 2);
  assert.equal(tank.hp, tank.maxHp - 15);
  b.metal = 10;
  const before = unit.x;
  b.command([unit], { x: 12, y: 5 }, null, "move");
  b.tick(0.05);
  assert(unit.x > before);
  assert.equal(b.metal, 10);
});

test("transports preserve a squad across a checkpoint, reject water, and land it on distinct clear cells", () => {
  const b = game("tidewater");
  b.nextDecision = 1e8;
  b.units = [];
  const start = { x: -10, y: -10 },
    carrier = b.spawn("transport", start);
  const troops = Array.from({ length: 7 }, (_, i) =>
    b.spawn(i % 2 ? "mechanic" : "infantry", {
      x: start.x + (i === 6 ? 1.9 : 0.65 * Math.cos((i * Math.PI) / 3)),
      y: start.y + (i === 6 ? 0 : 0.65 * Math.sin((i * Math.PI) / 3)),
    }),
  );
  troops[0].hp = 38;
  b.saveGroup(0, [troops[0], troops[1]]);
  const hostile = b.spawn("medic", start, "enemy"),
    tank = b.spawn("lightTank", { x: start.x - 1.8, y: start.y });
  assert(b.airlift(carrier, start, "pickup"));
  advance(b, 0.15);
  assert.equal(carrier.passengers.length, 6);
  assert(
    b.units.includes(hostile) &&
      b.units.includes(tank) &&
      b.units.includes(troops[6]),
  );
  assert(!b.units.includes(troops[0]));
  assert.equal(b.groupMembers(0).length, 0);
  assert(!b.airlift(carrier, start, "pickup"));
  const water = b.nav.position(b.nav.waterCost.findIndex((v) => v > 0));
  assert(!b.airlift(carrier, water, "unload"));
  const land = b.nav.snap({ x: -18, y: -24 });
  assert(b.airlift(carrier, land, "unload"));
  advance(b, 1);
  assert.equal(carrier.passengers.length, 6);
  const {
    battle: restored,
    selection: [helicopter],
  } = unpackCheckpoint(
    packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [carrier],
    }),
  );
  assert.equal(helicopter.mission, "unload");
  advance(restored, 12);
  assert.equal(helicopter.passengers.length, 0);
  const squad = restored.groupMembers(0);
  assert.equal(squad.length, 2);
  assert.equal(squad[0].hp, 38);
  const landed = restored.units.filter((u) =>
    troops.slice(0, 6).some((t) => t.id === u.id),
  );
  assert.equal(landed.length, 6);
  assert.equal(new Set(landed.map((u) => restored.nav.cell(u))).size, 6);
  for (const u of landed)
    assert(
      restored.landingGround(u) && Math.hypot(u.x - land.x, u.y - land.y) < 2,
    );
});

test("airlift cancellation, obstructed landings and transport losses preserve passenger accounting", () => {
  const b = game();
  b.nextDecision = 1e8;
  const start = b.nav.snap({ x: -10, y: -10 }),
    carrier = b.spawn("transport", start),
    passenger = b.spawn("medic", start);
  b.airlift(carrier, start, "pickup");
  b.stopUnits([carrier]);
  advance(b, 0.2);
  assert(b.units.includes(passenger));
  b.airlift(carrier, start, "pickup");
  advance(b, 0.2);
  assert(!b.units.includes(passenger));
  const land = b.nav.snap({ x: -9, y: -10 });
  assert(b.airlift(carrier, land, "unload"));
  b.nav.cost[b.nav.cell(land)] = 0;
  advance(b, 1.5);
  assert.equal(carrier.passengers[0], passenger);
  const before = b.stats.ally.lost;
  carrier.hp = 0;
  advance(b, 0.15);
  assert.equal(passenger.hp, 0);
  assert.equal(b.stats.ally.lost, before + 2);
});

test("existing producers train their expanded paid roster and launch in the correct movement domain", () => {
  for (const [building, roster] of Object.entries({
    factory: [
      ["scoutCar", 70, 0, 5],
      ["flakCarrier", 145, 35, 9],
    ],
    helipad: [
      ["transport", 155, 50, 10],
      ["interceptor", 160, 65, 10],
      ["strikeJet", 220, 85, 13],
      ["bomber", 260, 95, 18],
    ],
    shipyard: [
      ["torpedoBoat", 140, 40, 8],
      ["tender", 135, 25, 9],
    ],
  })) {
    const b = game("tidewater");
    b.metal = 2000;
    b.oil = 1000;
    const site = b.build(plot(b, building), building);
    assert(site && !b.train(site, roster[0][0]));
    b.updateBuildings(15);
    for (const [type, metal, oil, seconds] of roster) {
      const balance = [b.metal, b.oil];
      assert(b.train(site, type));
      assert.deepEqual(
        [b.metal, b.oil],
        [balance[0] - metal, balance[1] - oil],
      );
      b.updateBuildings(seconds);
      const unit = b.units.find((u) => u.type === type && u.sourceId === site.id);
      assert(unit && b.canService(unit, site));
      if (building === "shipyard") assert(b.nav.waterCost[b.nav.cell(unit)]);
      if (building === "factory") assert(b.landingGround(unit));
      if (building === "helipad") assert.equal(unit.x, site.x);
    }
  }
});

test("new specialists acquire their counters and fleet tenders spend metal only on allied hulls", () => {
  for (const [type, target, alternate, damage] of [
    ["scoutCar", "infantry", "tank", 13],
    ["flakCarrier", "helicopter", "tank", 30],
    ["interceptor", "transport", "infantry", 36],
    ["strikeJet", "heavyTank", "interceptor", 72],
    ["torpedoBoat", "patrolBoat", "infantry", 44],
  ]) {
    const b = game();
    b.units = [];
    b.nextDecision = 1e8;
    const at = { x: -18, y: -15 };
    b.spawn(type, at);
    const other = b.spawn(alternate, { x: -17, y: -15 }, "enemy");
    const victim = b.spawn(target, { x: -16, y: -15 }, "enemy");
    b.tick(0.05);
    assert.equal(other.hp, other.maxHp);
    assert.equal(victim.hp, victim.maxHp - damage);
  }
  const b = game("tidewater");
  b.units = [];
  b.nextDecision = 1e8;
  const at = { x: 18, y: -15 };
  const tender = b.spawn("tender", at),
    tank = b.spawn("tank", at),
    boat = b.spawn("monitor", at);
  tender.hp = tank.hp = boat.hp = 10;
  b.metal = 0;
  b.tick(0.05);
  assert.equal(boat.hp, 10);
  b.metal = 1;
  b.tick(0.05);
  assert.equal(boat.hp, 19);
  assert.equal(tender.hp, 10);
  assert.equal(tank.hp, 10);
  assert.equal(b.metal, 0);
});

test("specialist buildings run separate paid projects and restore active research", () => {
  let b = game("tidewater");
  b.nextDecision = 1e8;
  b.metal = 6000;
  b.oil = 2000;
  const bureau = b.build(plot(b, "navalBureau"), "navalBureau"),
    armory = b.build(plot(b, "armory"), "armory"),
    port = b.build(plot(b, "shipyard"), "shipyard");
  assert(!b.startResearch(bureau, "heavyHulls"));
  b.updateBuildings(14);
  assert(
    !b.train(port, "destroyer") &&
      !b.train(port, "battleship") &&
      b.train(port, "frigate"),
  );
  assert(
    !b.startResearch(armory, "heavyHulls") &&
      !b.startResearch(bureau, "advancedChassis"),
  );
  assert(!b.startResearch(armory, "advancedChassis", "enemy"));
  const stock = [b.metal, b.oil];
  assert(b.startResearch(bureau, "heavyHulls"));
  assert(b.startResearch(armory, "advancedChassis"));
  assert(!b.startResearch(armory, "vehiclePlating"));
  assert.deepEqual([b.metal, b.oil], [stock[0] - 310, stock[1] - 90]);
  b.updateBuildings(8);
  b = unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [armory] }),
  ).battle;
  const naval = b.facilities.find((x) => x.id === bureau.id),
    ground = b.facilities.find((x) => x.id === armory.id);
  assert.equal(naval.project.left, 16);
  assert.equal(ground.project.left, 10);
  ground.hp = 0;
  b.removeDestroyedStructures();
  b.updateBuildings(15);
  assert(
    !b.train(
      b.facilities.find((p) => p.id === port.id),
      "destroyer",
    ),
  );
  b.updateBuildings(1);
  assert(
    b.hasResearch("ally", "heavyHulls") &&
      !b.hasResearch("enemy", "heavyHulls"),
  );
  assert(!b.hasResearch("ally", "advancedChassis"));
  assert(!b.startResearch(naval, "heavyHulls"));
  naval.hp = 0;
  b.removeDestroyedStructures();
  assert(
    b.train(
      b.facilities.find((p) => p.id === port.id),
      "battleship",
    ),
  );
});

test("vehicle weapons and plating stack in combat, respect ownership and include newly produced vehicles", () => {
  const b = game();
  b.metal = 6000;
  b.oil = 2000;
  const armory = b.build(plot(b, "armory"), "armory"),
    second = b.build(plot(b, "armory"), "armory");
  const tank = b.spawn("tank", { x: -20, y: -20 }),
    enemy = b.spawn("tank", { x: -19, y: -20 }, "enemy");
  const shot = (attacker, target) => {
    const before = target.hp;
    attacker.order = target;
    attacker.cool = 0;
    b.fight(attacker, { ally: [], enemy: [] }, 0.05);
    const damage = before - target.hp;
    target.hp = before;
    return damage;
  };
  b.updateBuildings(12);
  assert(!b.startResearch(armory, "vehicleWeapons2"));
  assert(!b.startResearch(second, "vehiclePlating2"));
  assert(b.startResearch(armory, "vehicleWeapons"));
  assert(!b.startResearch(second, "vehicleWeapons"));
  assert(b.startResearch(second, "vehiclePlating"));
  b.updateBuildings(13);
  assert.equal(shot(tank, enemy), 32);
  b.updateBuildings(1);
  assert.equal(shot(tank, enemy), 35);
  assert.equal(shot(enemy, tank), 30);
  assert(b.startResearch(armory, "vehicleWeapons2"));
  assert(b.startResearch(second, "vehiclePlating2"));
  b.updateBuildings(20);
  assert.equal(shot(tank, enemy), 38);
  assert.equal(shot(enemy, tank), 28);
  const factory = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  assert(b.train(factory, "tank"));
  b.updateBuildings(8);
  const replacement = b.units.at(-1);
  Object.assign(replacement, { x: tank.x, y: tank.y });
  assert.equal(shot(replacement, enemy), 38);
  const soldier = b.spawn("infantry", tank),
    air = b.spawn("helicopter", tank),
    boat = b.spawn("patrolBoat", tank);
  for (const other of [soldier, air, boat])
    assert.equal(
      b.researchBonus(other, "attack") + b.researchBonus(other, "protection"),
      0,
    );
  assert.equal(shot(enemy, b.spawn("truck", tank)), 28);
  enemy.order = null;
  b.enemy.designs = ["vehiclePlating", "vehiclePlating2"];
  assert.equal(shot(tank, enemy), 34);
});

test("each discipline unlocks the correct producer and restricts upgrades to its own unit class", () => {
  for (const [facility, key, producer, type, upgrade, stat, amount] of [
    [
      "armory",
      "advancedChassis",
      "factory",
      "tankDestroyer",
      "vehicleWeapons",
      "attack",
      3,
    ],
    [
      "infantrySchool",
      "precisionTraining",
      "barracks",
      "marksman",
      "bodyArmor",
      "protection",
      1,
    ],
    [
      "avionicsLab",
      "assaultAviation",
      "helipad",
      "gunship",
      "airWeapons",
      "attack",
      3,
    ],
    [
      "navalBureau",
      "heavyHulls",
      "shipyard",
      "destroyer",
      "hullPlating",
      "protection",
      3,
    ],
  ]) {
    const b = game("tidewater");
    b.metal = 2000;
    b.oil = 1000;
    const site = b.build(plot(b, facility), facility),
      base = b.build(plot(b, producer), producer);
    b.updateBuildings(16);
    assert(!b.train(base, type));
    assert(b.startResearch(site, key));
    b.updateBuildings(25);
    assert(b.train(base, type));
    if (facility === "armory") assert(b.train(base, "siegeGun"));
    b.updateBuildings(20);
    const unit = b.units.find((u) => u.type === type);
    assert(b.startResearch(site, upgrade));
    b.updateBuildings(20);
    assert.equal(b.researchBonus(unit, stat), amount);
    assert.equal(b.researchBonus(b.hq, stat), 0);
  }
  const inland = game();
  inland.metal = 1000;
  inland.oil = 300;
  assert.equal(inland.build(plot(inland, "navalBureau"), "navalBureau"), null);
});

test("old labs and field systems saves preserve paid progress and completed unlocks", () => {
  const b = game("tidewater");
  b.metal = 1800;
  b.oil = 500;
  const one = b.build(plot(b, "armory"), "armory"),
    two = b.build(plot(b, "navalBureau"), "navalBureau");
  b.updateBuildings(12);
  b.startResearch(two, "heavyHulls");
  const raw = JSON.parse(
    packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [one, two],
    }),
  );
  for (const id of [one.id, two.id])
    raw.records.find((o) => o.id === id).type = "lab";
  raw.records.find((o) => o.id === one.id).project = {
    key: "fieldSystems",
    left: 7,
  };
  raw.records.find((o) => o.type === "enemyHQ").designs = ["fieldSystems"];
  const restored = unpackCheckpoint(JSON.stringify(raw)),
    [armory, bureau] = restored.selection,
    loaded = restored.battle;
  assert.equal(armory.type, "armory");
  assert.equal(bureau.type, "navalBureau");
  assert.equal(bureau.project.left, 24);
  for (const k of ["advancedChassis", "precisionTraining", "assaultAviation"])
    assert(loaded.hasResearch("enemy", k));
  loaded.updateBuildings(6);
  assert(!loaded.hasResearch("ally", "advancedChassis"));
  loaded.updateBuildings(1);
  for (const k of ["advancedChassis", "precisionTraining", "assaultAviation"])
    assert(loaded.hasResearch("ally", k));
  assert(!loaded.startResearch(armory, "fieldSystems"));
  assert(!loaded.hasResearch("ally", "vehicleWeapons"));
});
test("unfinished or destroyed turrets cannot fire; operational ground turrets ignore aircraft and ships", () => {
  const b = game();
  b.nextDecision = 1e8;
  b.units = [];
  const turret = b.build(plot(b, "turret"), "turret"),
    at = { x: turret.x + 3, y: turret.y };
  const tank = b.spawn("tank", at, "enemy"),
    boat = b.spawn("tender", at, "enemy"),
    air = b.spawn("transport", at, "enemy"),
    friend = b.spawn("medic", at);
  tank.cool = 100;
  b.tick(0.05);
  assert.equal(tank.hp, tank.maxHp);
  b.updateBuildings(9);
  assert(!b.canRally(turret));
  b.tick(0.05);
  assert.equal(tank.hp, tank.maxHp - 32);
  assert.equal(turret.angle, undefined);
  b.tick(0.05);
  assert.equal(tank.hp, tank.maxHp - 32);
  b.holdPosition([tank]);
  tank.x = turret.x + 8;
  advance(b, 3);
  assert.equal(tank.hp, tank.maxHp - 32);
  assert.equal(boat.hp, boat.maxHp);
  assert.equal(air.hp, air.maxHp);
  assert.equal(friend.hp, friend.maxHp);
  turret.hp = 0;
  tank.x = at.x;
  b.tick(0.05);
  assert.equal(tank.hp, tank.maxHp - 32);
});
test("large ships leave the berth, follow deep-water orders and reach the shipyard for repair", () => {
  const b = game("tidewater");
  b.metal = 5000;
  b.oil = 1500;
  b.nextDecision = 1e8;
  const port = b.build(plot(b, "shipyard"), "shipyard");
  b.updateBuildings(12);
  b.hq.designs = ["heavyHulls"];
  for (const type of ["frigate", "destroyer", "battleship"]) {
    assert(b.train(port, type));
    b.updateBuildings(27);
    const ship = b.units.find((u) => u.type === type),
      grid = b.nav.gridFor(ship);
    assert.equal(grid, b.nav.deepWaterCost);
    assert(grid[b.nav.cell(ship)]);
    b.command([ship], { x: port.x - 2, y: port.y - 4 }, null, "move");
    for (let i = 0; i < 400 && ship.goal; i++) {
      b.tick(0.05);
      assert(grid[b.nav.cell(ship)]);
    }
    assert(!ship.goal);
    ship.hp -= 8;
    assert(b.requestRepair(ship, port));
    advance(b, 20);
    assert.equal(ship.hp, ship.maxHp);
  }
});
test("legacy producers keep occupied footprints, queue progress and group references when converted", () => {
  const b = game();
  b.metal = 2000;
  b.oil = 1000;
  const ground = b.build(plot(b, "factory"), "factory"),
    pad = b.build(plot(b, "helipad"), "helipad");
  b.updateBuildings(15);
  assert(b.train(ground, "flakCarrier") && b.train(pad, "interceptor"));
  b.updateBuildings(2);
  b.saveGroup(0, [ground]);
  b.setRally(pad, { x: 2, y: 2 });
  const raw = JSON.parse(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [ground] }),
  );
  raw.records.find((o) => o.id === ground.id).type = "motorPool";
  raw.records.find((o) => o.id === pad.id).type = "airfield";
  const restored = unpackCheckpoint(JSON.stringify(raw)),
    factory = restored.selection[0],
    helipad = restored.battle.facilities.find((o) => o.id === pad.id);
  assert.equal(factory.type, "factory");
  assert.equal(helipad.type, "helipad");
  assert.equal(factory.savedTiles.join(","), "3,2");
  assert.equal(helipad.savedTiles.join(","), "4,3");
  assert.equal(restored.battle.groupMembers(0)[0], factory);
  assert.equal(factory.queue[0].left, 7);
  assert.equal(helipad.queue[0].left, 8);
  assert.deepEqual(helipad.rally, pad.rally);
  restored.battle.updateBuildings(8);
  for (const type of ["flakCarrier", "interceptor"])
    assert(restored.battle.units.some((u) => u.type === type));
});

test("infantry, air and naval tier tracks charge separately and stack on existing and future units", () => {
  for (const [facility, unit, attack, armor, base, bonus, absorb] of [
    ["infantrySchool", "skirmisher", "infantryWeapons", "bodyArmor", 6, 2, 1],
    ["avionicsLab", "helicopter", "airWeapons", "airArmor", 20, 3, 2],
    ["navalBureau", "cutter", "navalWeapons", "hullPlating", 8, 4, 3],
  ]) {
    const b = game("tidewater");
    b.metal = 5000;
    b.oil = 1000;
    const home = b.build(plot(b, facility), facility);
    b.updateBuildings(12);
    const friendly = b.spawn(unit, { x: -15, y: -12 }),
      hostile = b.spawn(unit, { x: -14, y: -12 }, "enemy");
    const fire = (a, z) => {
      const before = z.hp;
      a.order = z;
      a.cool = 0;
      b.fight(a, { ally: [friendly], enemy: [hostile] }, 0.05);
      const loss = before - z.hp;
      z.hp = before;
      return loss;
    };
    assert(
      !b.startResearch(home, attack + "2") &&
        !b.startResearch(home, armor + "2"),
    );
    for (let tier = 1; tier <= 2; tier++) {
      const key = attack + (tier === 2 ? "2" : "");
      assert(b.startResearch(home, key));
      assert(!b.startResearch(home, armor));
      assert.equal(fire(friendly, hostile), base + (tier - 1) * bonus);
      b.updateBuildings(30);
      assert.equal(fire(friendly, hostile), base + tier * bonus);
      assert(b.startResearch(home, armor + (tier === 2 ? "2" : "")));
      b.updateBuildings(30);
      assert.equal(fire(hostile, friendly), Math.max(1, base - tier * absorb));
    }
    const { battle: restored } = unpackCheckpoint(
      packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [home] }),
    );
    const fresh = restored.spawn(unit, { x: 0, y: 0 });
    assert.equal(restored.researchBonus(fresh, "attack"), bonus * 2);
    assert.equal(restored.researchBonus(fresh, "protection"), absorb * 2);
    assert.equal(restored.researchBonus(restored.hq, "attack"), 0);
    assert.equal(
      restored.researchBonus(restored.spawn("tank", fresh), "protection"),
      0,
    );
  }
});
test("the expanded roster uses its own producer, price, design and completion time", () => {
  for (const [producer, facility, project, roster] of [
    [
      "barracks",
      "infantrySchool",
      "fieldTriage",
      [
        ["surgeon", 115, 20, 9],
        ["breacher", 70, 0, 6],
        ["skirmisher", 40, 0, 3],
        ["aaTrooper", 75, 5, 6],
      ],
    ],
    [
      "helipad",
      "avionicsLab",
      "flightCoordination",
      [
        ["twinTail", 240, 95, 14],
        ["medevac", 145, 45, 9],
        ["maritimePlane", 185, 55, 11],
      ],
    ],
    [
      "shipyard",
      "navalBureau",
      "heavyHulls",
      [
        ["missileCruiser", 395, 135, 22],
        ["cutter", 80, 0, 5],
        ["rocketBarge", 195, 55, 12],
      ],
    ],
    [
      "factory",
      null,
      null,
      [
        ["guardTank", 165, 40, 9],
        ["recoveryCrawler", 125, 15, 8],
      ],
    ],
  ]) {
    const b = game("tidewater");
    b.metal = 5000;
    b.oil = 1500;
    const station = b.build(plot(b, producer), producer);
    const lab = facility && b.build(plot(b, facility), facility);
    b.updateBuildings(15);
    if (lab) {
      assert(!b.train(station, roster[0][0]));
      assert(b.startResearch(lab, project));
      assert(!b.train(station, roster[0][0]));
      b.updateBuildings(24);
    }
    for (const [type, m, o, t] of roster) {
      const metal = b.metal,
        oil = b.oil;
      assert(!b.train(b.hq, type));
      assert(b.train(station, type));
      assert.deepEqual([b.metal, b.oil], [metal - m, oil - o]);
      b.updateBuildings(t - 0.01);
      assert(!b.units.some((u) => u.type === type && u.sourceId === station.id));
      b.updateBuildings(0.02);
      const u = b.units.find((u) => u.type === type && u.sourceId === station.id);
      assert(u);
      if (producer === "shipyard") assert(b.nav.gridFor(u)[b.nav.cell(u)]);
    }
  }
});
test("special volleys respect domain, distance, allegiance, cooldown and distinct target limits", () => {
  for (const [type, victim, damage] of [
    ["twinTail", "transport", 30],
    ["missileCruiser", "tank", 26],
  ]) {
    const b = new Battle();
    const u = b.spawn(type, { x: 0, y: -20 });
    const enemies = [1, 2, 3, 15].map((x) =>
        b.spawn(victim, { x, y: -20 }, "enemy"),
      ),
      friend = b.spawn(victim, { x: 1, y: -20 });
    const ground = b.spawn("tank", u, "enemy");
    u.order = enemies[2];
    const targets = {
      ally: [friend],
      enemy: type === "twinTail" ? [ground, ...enemies] : enemies,
    };
    b.fight(u, targets, 0.05);
    b.fight(u, targets, 0.05);
    assert.deepEqual(
      enemies.map((v) => v.maxHp - v.hp),
      [damage, 0, damage, 0],
    );
    assert.equal(friend.hp, friend.maxHp);
    assert.equal(ground.hp, ground.maxHp);
    u.cool = 0;
    b.fight(u, { ally: [friend], enemy: [enemies[2]] }, 0.05);
    assert.equal(enemies[2].maxHp - enemies[2].hp, damage * 2);
  }
  const b = new Battle();
  const barge = b.spawn("rocketBarge", { x: 0, y: -20 }),
    t = b.spawn("tank", { x: 7, y: -20 }, "enemy");
  const near = b.spawn("guardTank", { x: 8, y: -20 }, "enemy"),
    far = b.spawn("infantry", { x: 9, y: -20 }, "enemy"),
    air = b.spawn("transport", t, "enemy"),
    friend = b.spawn("infantry", t);
  b.hq.designs = ["navalWeapons"];
  b.enemy.designs = ["vehiclePlating"];
  barge.order = t;
  b.fight(barge, { ally: [friend], enemy: [near, t, far, air] }, 0.05);
  assert.equal(t.maxHp - t.hp, 32);
  assert.equal(near.maxHp - near.hp, 12);
  for (const unused of [far, air, friend])
    assert.equal(unused.hp, unused.maxHp);
});
test("field surgeons triage three different friendly infantry and maintain treatment cadence", () => {
  const b = new Battle();
  b.units = [];
  b.nextDecision = 1e8;
  const pos = { x: -15, y: -20 },
    surgeon = b.spawn("surgeon", pos);
  const patients = [40, 10, 20, 30].map((hp) =>
    Object.assign(b.spawn("infantry", pos), { hp }),
  );
  const tank = b.spawn("tank", pos),
    distant = b.spawn("infantry", { x: pos.x + 4, y: pos.y });
  tank.hp = distant.hp = 8;
  b.tick(0.05);
  assert.deepEqual(
    patients.map((u) => u.hp),
    [40, 20, 30, 40],
  );
  b.tick(0.05);
  assert.deepEqual(
    patients.map((u) => u.hp),
    [40, 20, 30, 40],
  );
  assert.equal(tank.hp, 8);
  assert.equal(distant.hp, 8);
  assert.equal(surgeon.hp, surgeon.maxHp);
  b.units = [b.spawn("medevac", pos), patients[1], tank];
  b.tick(0.05);
  assert.equal(patients[1].hp, 37);
  b.units = [b.spawn("recoveryCrawler", pos), tank];
  b.metal = 1;
  b.tick(0.05);
  assert.equal(tank.hp, 18);
  assert.equal(b.metal, 0);
});

test("independent Naval bureau projects unlock timed carrier and landing ship construction", () => {
  const b = game("tidewater");
  b.metal = 3000;
  b.oil = 1200;
  const bureau = b.build(plot(b, "navalBureau"), "navalBureau"),
    yard = b.build(plot(b, "shipyard"), "shipyard");
  b.updateBuildings(15);
  assert(!b.train(yard, "carrier") && !b.train(yard, "landingShip"));
  for (const [project, type, price, fuel, time, cost, oil, buildTime] of [
    ["amphibiousLift", "landingShip", 110, 25, 15, 200, 55, 13],
    ["carrierAviation", "carrier", 205, 70, 25, 640, 225, 32],
  ]) {
    const before = [b.metal, b.oil];
    assert(!b.startResearch(yard, project));
    assert(b.startResearch(bureau, project));
    assert.deepEqual([b.metal, b.oil], [before[0] - price, before[1] - fuel]);
    b.updateBuildings(time - 0.1);
    assert(!b.train(yard, type));
    b.updateBuildings(0.11);
    assert(!b.train(bureau, type));
    assert(b.train(yard, type));
    assert.deepEqual(
      [b.metal, b.oil],
      [before[0] - price - cost, before[1] - fuel - oil],
    );
    b.updateBuildings(buildTime - 0.1);
    assert(!b.units.some((u) => u.type === type));
    b.updateBuildings(0.11);
    assert(b.units.some((u) => u.type === type));
  }
  const carrier = b.units.find((u) => u.type === "carrier");
  assert(b.nav.deepWaterCost[b.nav.cell(carrier)]);
  assert.deepEqual(
    Array.from(carrier.passengers, (u) => u.type),
    ["interceptor", "strikeJet"],
  );
});

test("carrier aircraft retain identity in flight, recall to a moving deck, and survive its loss while airborne", () => {
  const b = game("tidewater");
  b.nextDecision = 1e8;
  b.oil = 200;
  const carrier = b.deploy(b.build(plot(b, "shipyard"), "shipyard"), "carrier"),
    [fighter, bomber] = carrier.passengers;
  fighter.hp -= 11;
  assert.equal(b.launchWing(carrier, { x: 21, y: -14 }), 2);
  assert.equal(b.launchWing(carrier, { x: 10, y: -4 }), 0);
  advance(b, 4);
  assert(
    !fighter.aboard &&
      !bomber.aboard &&
      Math.hypot(fighter.x - carrier.x, fighter.y - carrier.y) > 5,
  );
  const extras = ["interceptor", "maritimePlane", "twinTail", "helicopter"].map(
    (type) => b.spawn(type, { x: 22, y: -10 }),
  );
  assert.equal(
    b.recoverPlanes(carrier, [
      extras[3],
      b.spawn("interceptor", { x: 32, y: 18 }, "enemy"),
    ]),
    0,
  );
  assert.equal(b.recoverPlanes(carrier, extras), 2);
  b.command([carrier], { x: 18, y: -6 }, null, "move");
  assert.equal(b.recoverPlanes(carrier, [bomber, fighter]), 2);
  b.command([fighter], { x: 23, y: -13 }, null, "move");
  assert(!fighter.returningToDeck && fighter.homeDeck === carrier.id);
  const { battle: restored } = unpackCheckpoint(
    packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [carrier],
    }),
  );
  const deck = restored.units.find((u) => u.id === carrier.id);
  advance(restored, 18);
  assert(Math.hypot(deck.x - carrier.x, deck.y - carrier.y) > 5);
  assert.deepEqual(
    Array.from(deck.passengers, (p) => p.id).sort(),
    [bomber.id, extras[0].id, extras[1].id].sort(),
  );
  const airborne = restored.units.find((u) => u.id === fighter.id);
  assert.equal(airborne.hp, fighter.hp);
  const lost = restored.stats.ally.lost;
  deck.hp = 0;
  restored.tick(0.05);
  assert.equal(restored.stats.ally.lost, lost + 4);
  assert(restored.units.includes(airborne) && !airborne.homeDeck);
});

test("landing ship ferries mixed armor and infantry across Tidewater, with saved cargo and separate dry landing positions", () => {
  const b = game("tidewater");
  b.nextDecision = 1e8;
  const beach = (start, end) => {
    for (let x = start; x < end; x += 0.25) {
      const p = { x, y: -8 };
      if (b.beachBerth(p)) return p;
    }
    throw Error("No beach");
  };
  const west = beach(0, 6),
    east = beach(25, 34);
  const ship = b.spawn("landingShip", { x: 15, y: -8 });
  const troops = ["tank", "heavyTank", "infantry", "gunner", "tank"].map(
    (type, i) =>
      b.spawn(type, {
        x: west.x - [0.25, 0.4, 1.2, 1.2, 2][i],
        y: west.y + [0, 1.05, 0, -0.7, 1.5][i],
      }),
  );
  troops[0].hp -= 5;
  b.groups[0] = [troops[0], troops[2]];
  assert(
    !b.airlift(ship, { x: 16, y: -8 }, "pickup") &&
      !b.airlift(ship, b.hq, "pickup"),
  );
  assert(b.airlift(ship, west, "pickup"));
  advance(b, 13);
  assert.deepEqual(
    Array.from(ship.passengers, (u) => u.id),
    troops.slice(0, 4).map((u) => u.id),
  );
  assert(!b.airlift(ship, west, "pickup"));
  assert(b.units.includes(troops[4]));
  assert(
    !b.airlift(ship, { x: 16, y: -8 }, "unload") &&
      b.airlift(ship, east, "unload"),
  );
  advance(b, 4);
  assert(!b.landingGround(ship) && ship.passengers.length === 4);
  const { battle: restored } = unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [ship] }),
  );
  const ferry = restored.units.find((u) => u.id === ship.id);
  advance(restored, 23);
  assert(!ferry.passengers.length && !restored.landingGround(ferry));
  const landed = troops
    .slice(0, 4)
    .map((u) => restored.units.find((v) => v.id === u.id));
  assert(
    landed.every(
      (u) =>
        u &&
        restored.landingGround(u) &&
        Math.hypot(u.x - east.x, u.y - east.y) < 3,
    ),
  );
  assert.equal(new Set(landed.map((u) => restored.nav.cell(u))).size, 4);
  assert.equal(landed[0].hp, troops[0].hp);
  assert.deepEqual(
    Array.from(restored.groupMembers(0), (u) => u.id),
    [troops[0].id, troops[2].id],
  );
  const legacy = JSON.parse(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
  );
  delete legacy.eastShore;
  assert(!unpackCheckpoint(JSON.stringify(legacy)).battle.landingGround(east));
});

test("fighters keep airspeed, bank, cross and make repeated nose-aligned firing passes", () => {
  const b = new Battle();
  b.nextDecision = 1e8;
  const a = b.spawn("interceptor", { x: -14, y: -19 });
  const e = b.spawn("twinTail", { x: -5, y: -19 }, "enemy");
  a.angle = Math.PI;
  e.angle = 0;
  b.command([a], e, e);
  b.command([e], a, a);
  const volleys = new Map([
      [a, 0],
      [e, 0],
    ]),
    turns = new Set();
  const hit = b.hit.bind(b);
  b.hit = (u, t, ...args) => {
    if (volleys.has(u)) {
      const dx = t.x - u.x,
        dy = t.y - u.y,
        d = Math.hypot(dx, dy);
      assert(d <= (u === a ? 7.1 : 7.4));
      assert(
        (dx * Math.cos(u.angle) + dy * Math.sin(u.angle)) / d >=
          Math.cos(Math.PI / 10) - 1e-9,
      );
      volleys.set(u, volleys.get(u) + 1);
    }
    hit(u, t, ...args);
  };
  let crossed = false;
  for (let i = 0; i < 260 && a.hp > 0 && e.hp > 0; i++) {
    const old = [a, e].map((u) => [u.x, u.y, u.angle]);
    b.tick(0.05);
    for (const [j, u] of [a, e].entries()) {
      if (u.hp <= 0) continue;
      assert(Math.hypot(u.x - old[j][0], u.y - old[j][1]) > 0.13, "flight step " + i + " hp " + u.hp + " position " + [u.x,u.y]);
      assert(Math.abs(u.angle - old[j][2]) <= TYPES[u.type].turnRate * 0.05 + 1e-9);
      if (Math.abs(u.bank) > 0.35) turns.add(u);
    }
    if (i === 0) assert.equal(a.hp + e.hp, a.maxHp + e.maxHp);
    if (a.x > e.x) crossed = true;
  }
  assert(crossed && turns.size === 2);
  assert(volleys.get(a) >= 2 && volleys.get(e) >= 2);
});

test("fixed-wing aircraft survive isolated counters and fire repeatedly on approach", () => {
  for (const [type, opponent] of [
    ["interceptor", "helicopter"], ["twinTail", "helicopter"],
    ["strikeJet", "rocketeer"],
  ]) {
    const b = new Battle();
    b.units = [];
    b.nextDecision = Infinity;
    const plane = b.spawn(type, { x: -18, y: -20 });
    const enemy = b.spawn(opponent, { x: -10, y: -20 }, "enemy");
    b.command([plane], enemy, enemy);
    b.command([enemy], plane, plane);
    let approachHits = 0, crossed = false;
    for (let i = 0; i < 400 && plane.hp > 0 && enemy.hp > 0; i++) {
      const hp = enemy.hp;
      b.tick(0.05);
      if (plane.x >= enemy.x) crossed = true;
      if (!crossed && enemy.hp < hp) approachHits++;
    }
    assert(approachHits >= 2, type + " fires again before passing the target");
    assert(enemy.hp <= 0 && plane.hp > plane.maxHp / 2, type + " survives the engagement");
  }
});

test("older saved aircraft receive the new airframe health once, preserving damage percentage", () => {
  const b = new Battle();
  const plane = b.spawn("interceptor", b.hq);
  const view = {camera: {x: 0, y: 0, zoom: 1}, selection: [plane]};
  const old = JSON.parse(packCheckpoint(b, view));
  delete old.revisedAirframes;
  Object.assign(old.records.find(o => o.id === plane.id), {hp: 90, maxHp: 135});
  const restored = unpackCheckpoint(JSON.stringify(old));
  assert.equal(restored.selection[0].maxHp, TYPES.interceptor.hp);
  assert.equal(restored.selection[0].hp, 150);
  const again = unpackCheckpoint(packCheckpoint(restored.battle, {...view, selection: restored.selection}));
  assert.equal(again.selection[0].hp, 150);
  assert.equal(again.selection[0].maxHp, TYPES.interceptor.hp);
});

test("fighter orders interrupt pursuit, hold in an orbit, and keep both twin-tail shots in front", () => {
  const b = new Battle();
  b.nextDecision = 1e8;
  const u = b.spawn("twinTail", { x: -14, y: -15 }),
    ahead = b.spawn("transport", { x: -9, y: -15 }, "enemy"),
    behind = b.spawn("transport", { x: -17, y: -15 }, "enemy");
  b.tick(0.05);
  assert.equal(ahead.hp, ahead.maxHp - 30);
  assert.equal(behind.hp, behind.maxHp);
  b.command([u], { x: -25, y: -14 }, null, "move");
  assert(!u.airTarget && !u.passLeft);
  b.stopUnits([u]);
  const start = { x: u.x, y: u.y };
  const paths = new Set();
  for (let i = 0; i < 180; i++) {
    b.tick(0.05);
    paths.add(Math.round(u.x) + "/" + Math.round(u.y));
  }
  assert(paths.size > 8 && Math.hypot(u.x - start.x, u.y - start.y) < 5);
  assert.equal(ahead.hp, ahead.maxHp - 30);
  assert.equal(behind.hp, behind.maxHp);
  ahead.hp = behind.hp = 0;
  b.command([u], { x: 1, y: -20 }, null, "patrol");
  advance(b, 12);
  assert(u.patrol?.returning);
});

test("carrier air cover scrambles fighters for surface contacts, intercepts aircraft and recovers when clear", () => {
  const b = game("tidewater");
  b.nextDecision = 1e8;
  b.oil = 200;
  const deck = b.deploy(b.build(plot(b, "shipyard"), "shipyard"), "carrier");
  Object.assign(deck, { x: 19, y: -19 });
  const [fighter, strike] = deck.passengers;
  const ship = b.spawn("landingShip", { x: 31, y: -19 }, "enemy");
  b.tick(0.05);
  assert(fighter.aboard);
  ship.x = 29;
  b.tick(0.05);
  assert(fighter.carrierDefense && !fighter.aboard && strike.aboard);
  assert(!fighter.order && fighter.orbit && deck.passengers.length === 1);
  b.command([deck], { x: 16, y: -18 }, null, "move");
  advance(b, 1);
  assert(Math.abs(fighter.orbit.x - deck.x) < 0.1);
  const air = b.spawn("transport", { x: deck.x + 9, y: deck.y }, "enemy");
  b.tick(0.05);
  assert.equal(fighter.order, air);
  ship.hp = 0;
  air.x = deck.x + 13;
  b.tick(0.05);
  assert.equal(fighter.order, air);
  const restored = unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [deck] }),
  ).battle;
  const savedDeck = restored.units.find((u) => u.id === deck.id),
    savedFighter = restored.units.find((u) => u.id === fighter.id),
    contact = restored.units.find((u) => u.id === air.id);
  assert.equal(savedFighter.order, contact);
  assert(savedFighter.carrierDefense);
  contact.x = savedDeck.x + 17;
  advance(restored, 10);
  assert(
    savedDeck.passengers.includes(savedFighter) && !savedFighter.carrierDefense,
  );
  assert.equal(restored.units.filter((u) => u.id === fighter.id).length, 0);
  savedDeck.autoLaunch = false;
  contact.x = savedDeck.x + 8;
  restored.tick(0.05);
  assert(savedFighter.aboard);
  savedDeck.autoLaunch = true;
  restored.tick(0.05);
  assert(!savedFighter.aboard);
  restored.command([savedFighter], { x: -4, y: 0 }, null, "move");
  contact.hp = 0;
  restored.tick(0.05);
  assert(
    !savedFighter.returningToDeck &&
      !savedFighter.carrierDefense &&
      savedFighter.goal,
  );
});

test("completed outposts extend the grid beyond HQ and losing the only nearby building removes that reach", () => {
  const b = game("tidewater");
  b.metal = 2500;
  const site = { x: -20.5, y: -7 };
  assert(!b.footprint("barracks", site).valid);
  const tower = b.build({ x: -12.5, y: -4.5 }, "turret");
  assert(tower);
  assert(!b.build(site, "barracks"));
  b.updateBuildings(9);
  assert(b.footprint("barracks", site).valid);
  tower.hp = 0;
  b.removeDestroyedStructures();
  assert(!b.footprint("barracks", site).valid);
});

test("shipyards extend construction across water and restore occupied water cells after destruction", () => {
  const b = game("tidewater");
  b.metal = 2000;
  b.oil = 500;
  const first = b.build({ x: 7, y: -3.5 }, "shipyard"),
    next = { x: 13, y: -3.5 };
  assert(first && !b.footprint("shipyard", next).valid);
  b.updateBuildings(12);
  const sub = b.spawn("patrolBoat", next);
  assert(!b.footprint("shipyard", next).valid);
  sub.y += 5;
  const second = b.build(next, "shipyard");
  assert(second && !b.nav.waterCost[b.nav.cell(next)]);
  assert(!b.footprint("shipyard", { x: 13, y: -3.5 }, "enemy").valid);
  b.hit(b.enemy, second, 1, b.enemy, 1);
  b.removeDestroyedStructures();
  assert(b.nav.waterCost[b.nav.cell(next)]);
  assert(b.footprint("shipyard", next).valid);
});

test("old coastal checkpoints retire empty markers and preserve paid shipyards and earlier building sizes", () => {
  const b = game("tidewater");
  b.metal = 2200;
  b.oil = 600;
  const port = b.build(plot(b, "shipyard"), "shipyard"),
    factory = b.build(plot(b, "factory"), "factory");
  b.updateBuildings(14);
  assert(b.train(port, "frigate"));
  b.updateBuildings(4);
  const marker = {
    ...b.make("shipyard", { x: 3, y: -43 }, "enemy"),
    built: false,
    remaining: 0,
    queue: [],
  };
  b.facilities.push(marker);
  const raw = JSON.parse(
    packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [marker, port],
    }),
  );
  raw.berths = [{ ref: port.id }, { ref: marker.id }];
  const legacyRecord = raw.records.find((o) => o.id === port.id);
  legacyRecord.x = 3.1;
  legacyRecord.y = -0.5;
  const restored = unpackCheckpoint(JSON.stringify(raw)),
    loaded = restored.battle;
  assert.equal(restored.selection.length, 1);
  const yard = restored.selection[0];
  assert.equal(yard.id, port.id);
  assert.equal(yard.queue[0].left, 11);
  assert.equal(yard.savedTiles.join(","), "3,2");
  assert.equal(
    loaded.facilities.find((f) => f.id === factory.id).savedTiles.join(","),
    "3,3",
  );
  assert(!loaded.facilities.some((f) => f.id === marker.id));
  loaded.updateBuildings(11);
  const ship = loaded.units.find((u) => u.type === "frigate");
  assert(ship && loaded.nav.gridFor(ship)[loaded.nav.cell(ship)]);
  const view = { camera: { x: 0, y: 0, zoom: 1 }, selection: [yard] };
  assert.equal(
    unpackCheckpoint(packCheckpoint(loaded, view)).selection[0].savedTiles.join(
      ",",
    ),
    "3,2",
  );
});

test("crowded independent move orders finish on separate tank footprints", () => {
  const b = game();
  b.nextDecision = 1e8;
  b.units = [];
  const start = b.nav.snap({ x: -18, y: -18 }),
    end = b.nav.snap({ x: -12, y: -16 });
  const tanks = Array.from({ length: 15 }, () => b.spawn("tank", start));
  for (const u of tanks) b.command([u], end, null, "move");
  advance(b, 40);
  for (const [i, u] of tanks.entries()) {
    assert(!u.goal && Math.hypot(u.x - end.x, u.y - end.y) < 5);
    assert(b.nav.cost[b.nav.cell(u)]);
    for (const v of tanks.slice(0, i))
      assert(Math.hypot(u.x - v.x, u.y - v.y) > 0.94);
  }
});

test("allied and enemy units separate by movement layer, including large hulls", () => {
  for (const [type, minimum] of [
    ["medic", 0.47],
    ["heavyTank", 1.13],
    ["transport", 0.83],
    ["carrier", 2.39],
  ]) {
    const b = new Battle("tidewater");
    b.units = [];
    const at = { x: 18, y: -18 };
    const squad = Array.from({ length: 14 }, (_, i) =>
      b.spawn(type, at, i % 2 ? "ally" : "enemy"),
    );
    for (let i = 0; i < 70; i++) b.separateUnits();
    for (const [i, u] of squad.entries())
      for (const v of squad.slice(0, i))
        assert(Math.hypot(u.x - v.x, u.y - v.y) > minimum, type);
  }
  const b = new Battle();
  b.units = [];
  const truck = b.spawn("truck", { x: 4, y: 8 }),
    heli = b.spawn("transport", truck);
  b.separateUnits();
  assert.equal(heli.x, truck.x);
  assert.equal(heli.y, truck.y);
});

test("six overlapping haulers keep a shared mine working with one loader", () => {
  const b = game();
  b.nextDecision = 1e8;
  const first = b.units.find((u) => u.team === "ally" && u.type === "truck");
  const mine = b.sites.find(
    (s) => s.team === "ally" && s.built && s.type === "metal",
  );
  const haulers = [
    first,
    ...Array.from({ length: 5 }, () => b.spawn("truck", first)),
  ];
  for (const u of haulers) b.assign(u, mine);
  for (let i = 0; i < 2400; i++) {
    b.tick(0.05);
    assert(haulers.filter((u) => u.progress > 0).length <= 1);
  }
  assert(b.stats.ally.metalDelivered >= 210);
  const held = b.spawn("heavyTank", first);
  b.stopUnits(haulers);
  for (const u of haulers) {
    u.x = held.x;
    u.y = held.y;
  }
  advance(b, 0.5);
  assert(haulers.every((u) => u.x === held.x && u.y === held.y));
});

test("strafing survives a checkpoint mid-burst, respects armor and only hits hostile ground troops", () => {
  for (const [type, base] of [
    ["interceptor", 14],
    ["twinTail", 16],
    ["strikeJet", 20],
  ]) {
    const b = new Battle();
    b.nextDecision = 1e8;
    b.units = [];
    b.hq.designs = ["airWeapons"];
    b.enemy.designs = ["vehiclePlating"];
    const fighter = b.spawn(type, { x: -18, y: -20 });
    const truck = b.spawn("truck", { x: -10, y: -20 }, "enemy");
    b.stopUnits([truck]);
    const escort = b.spawn("transport", { x: -10, y: -20 }, "enemy"),
      friendly = b.spawn("medic", { x: -10, y: -21 });
    fighter.angle = Math.PI;
    assert(b.startStrafe(fighter, truck));
    for (let i = 0; i < 400 && fighter.strafe?.rounds === 3; i++) b.tick(0.05);
    assert.equal(fighter.strafe?.rounds, 2);
    const packed = packCheckpoint(b, {
      camera: { x: 0, y: 0, zoom: 1 },
      selection: [fighter],
    });
    const {
      battle,
      selection: [plane],
    } = unpackCheckpoint(packed);
    for (let i = 0; i < 400 && plane.strafe; i++) battle.tick(0.05);
    const byId = (id) => battle.units.find((u) => u.id === id);
    assert(!plane.strafe && plane.x > truck.x + 1);
    assert.equal(truck.maxHp - byId(truck.id).hp, 3 * (base + 3 - 2));
    assert.equal(byId(escort.id).hp, escort.maxHp);
    assert.equal(byId(friendly.id).hp, friendly.maxHp);
    const afterPass = byId(truck.id).hp;
    advance(battle, 4);
    assert.equal(byId(truck.id).hp, afterPass);
    battle.startStrafe(plane, truck);
    battle.command([plane], { x: -20, y: -25 }, null, "move");
    assert(!plane.strafe);
  }
});

test("strike aircraft circle back on focused armor and land heavier forward hits", () => {
  const b = new Battle();
  b.nextDecision = 1e8;
  b.units = [];
  const plane = b.spawn("strikeJet", { x: -18, y: -20 });
  const tank = b.spawn("tank", { x: -10, y: -20 }, "enemy");
  b.command([plane], tank, tank);
  let crossed = false,
    reversed = false,
    hits = 0;
  for (let i = 0; i < 260 && tank.hp > 0; i++) {
    const health = tank.hp,
      x = plane.x,
      y = plane.y;
    b.tick(0.05);
    assert(Math.hypot(plane.x - x, plane.y - y) > 0.1);
    if (plane.x > tank.x + 1) crossed = true;
    if (crossed && plane.x < x) reversed = true;
    if (tank.hp < health) {
      assert.equal(health - tank.hp, 72);
      hits++;
    }
  }
  assert(crossed && reversed && tank.hp <= 0);
  assert.equal(hits, 4);
});

test("a mixed formation matches pace and releases a member on a new order", () => {
  const b = new Battle();
  b.units = [];
  b.nextDecision = 1e8;
  const types = ["infantry", "lightTank", "heavyTank", "gunner"];
  const squad = types.map((t, i) =>
    b.spawn(t, { x: -20 + (i % 2) * 1.28, y: -21 + Math.floor(i / 2) * 1.28 }),
  );
  b.command(squad, { x: -6.36, y: -20.36 }, null, "move");
  const original = squad.map((u) => ({ ...u }));
  advance(b, 7);
  const travel = squad.map((u, i) =>
    Math.hypot(u.x - original[i].x, u.y - original[i].y),
  );
  assert(
    Math.min(...travel) > 4.5 &&
      Math.max(...travel) - Math.min(...travel) < 0.1,
  );
  const light = squad[1];
  b.command([light], { x: -3, y: -20 }, null, "move");
  assert(!light.march);
  assert.equal(
    new Set(squad.filter((u) => u !== light).map((u) => u.march.id)).size,
    1,
  );
  advance(b, 25);
  assert(squad.every((u) => !u.goal));
});

test("two mixed columns pass a blocker on the Foothold bridge and regain their slots after a checkpoint", () => {
  let b = game();
  b.units = [];
  b.nextDecision = 1e8;
  const center = 14.5;
  const blocker = b.spawn("heavyTank", { x: center, y: 2 });
  b.stopUnits([blocker]);
  const goals = new Map();
  for (const dir of [1, -1]) {
    const group = [
      "heavyTank",
      "infantry",
      "lightTank",
      "gunner",
      "tank",
      "medic",
    ].map((t, i) =>
      b.spawn(
        t,
        b.nav.snap({
          x: center - dir * (7 + (i % 3) * 1.3),
          y: 5 + Math.floor(i / 3) * 1.4,
        }),
      ),
    );
    b.command(
      group,
      { x: center + dir * 9, y: 8 },
      null,
      dir === 1 ? "move" : "attackMove",
    );
    for (const u of group) goals.set(u.id, { ...u.goal });
  }
  let checkpoint = false;
  const crossed = new Set();
  for (let i = 0; i < 2200; i++) {
    b.tick(0.05);
    for (const u of b.units.filter((u) => goals.has(u.id))) {
      assert(b.nav.cost[b.nav.cell(u)], "troops stay on navigable ground");
      if (Math.abs(u.x - center) < 0.55 && Math.abs(u.y - 2.65) < 1.5)
        crossed.add(u.id);
    }
    if (!checkpoint && crossed.size >= 2) {
      b = unpackCheckpoint(
        packCheckpoint(b, {
          camera: { x: center, y: 2, zoom: 1 },
          selection: [],
        }),
      ).battle;
      checkpoint = true;
    }
  }
  assert(checkpoint);
  assert.equal(crossed.size, goals.size);
  for (const u of b.units.filter((u) => goals.has(u.id))) {
    const dest = goals.get(u.id);
    assert(!u.goal && Math.hypot(u.x - dest.x, u.y - dest.y) < 0.25);
  }
});

test("trucks drive through parked troops in either direction and still take damage", () => {
  const b = new Battle();
  b.units = [];
  b.nextDecision = 1e8;
  const tank = b.spawn("heavyTank", { x: -14, y: -20 });
  const a = b.spawn("truck", { x: -18, y: -20 }),
    c = b.spawn("truck", { x: -10, y: -20 });
  b.command([a], c, null, "move");
  b.command([c], { x: -18, y: -20 }, null, "move");
  let nearest = 10;
  for (let i = 0; i < 160; i++) {
    b.tick(0.05);
    nearest = Math.min(nearest, Math.abs(a.x - tank.x));
    assert.equal(a.y, -20);
    assert.equal(c.y, -20);
  }
  assert(nearest < 0.08 && a.x > -10.05 && c.x < -17.95);
  assert.equal(tank.x, -14);
  const foe = b.spawn("infantry", { x: a.x + 1, y: a.y }, "enemy");
  b.command([foe], a, a);
  b.tick(0.05);
  assert(a.hp < a.maxHp);
});

test("a carrier cycles its included wing through combat, moving-deck recovery and immediate relaunch", () => {
  const b = game("tidewater");
  b.nextDecision = 1e8;
  b.oil = 200;
  const deck = b.deploy(b.build(plot(b, "shipyard"), "shipyard"), "carrier");
  Object.assign(deck, { x: 20, y: -18 });
  const [fighter, strike] = deck.passengers;
  const contact = b.spawn("monitor", { x: 27, y: -18 }, "enemy");
  contact.cool = 1000;
  b.tick(0.05);
  assert(fighter.carrierDefense && strike.order === contact && !strike.aboard);
  b.command([deck], { x: 24, y: -13 }, null, "move");
  deck.autoLaunch = false;
  assert.equal(b.recoverPlanes(deck, [strike]), 1);
  b.tick(0.05);
  assert(strike.returningToDeck && !strike.carrierDefense);
  for (let i = 0; i < 300 && !strike.aboard; i++) b.tick(0.05);
  assert(strike.aboard);
  const restored = unpackCheckpoint(
    packCheckpoint(b, {
      camera: { x: 20, y: -18, zoom: 1 },
      selection: [deck],
    }),
  );
  const saved = restored.selection[0],
    plane = saved.passengers.find((u) => u.id === strike.id);
  assert(plane.aboard);
  assert(restored.battle.launchWing(saved, {x: 27, y: -18}) > 0);
  assert(!plane.aboard);
});

test("aircraft keep flying without a base and resume from old refueling checkpoints", () => {
  const b = new Battle();
  b.nextDecision = 1e8;
  b.units = [];
  const plane = b.spawn("bomber", { x: -18, y: 20 });
  const old = JSON.parse(packCheckpoint(b, {
    camera: { x: 0, y: 0, zoom: 1 }, selection: [plane],
  }));
  Object.assign(old.records.find(o => o.id === plane.id), {
    fuel: 0, fuelPad: 999, fuelSlot: 0, onPad: true,
  });
  const { battle, selection: [aircraft] } = unpackCheckpoint(JSON.stringify(old));
  for (const key of ["fuel", "fuelPad", "fuelSlot", "onPad"]) assert(!(key in aircraft));
  battle.command([aircraft], {x: -12, y: 20}, null, "move");
  advance(battle, 170);
  assert(battle.units.includes(aircraft) && aircraft.hp > 0);
  assert.equal(battle.stats.ally.lost, 0);
});

test("ground routes reach mainland objectives on the same shore", () => {
  const layouts = new Set();
  for (const id of ["foothold", "tidewater", "switchback", "longreach", "narrows", "saltmarsh"]) {
    const b = game(id);
    assert.equal(b.operationId, id);
    const scout = b.spawn("scoutCar", {x:2.2,y:3.9});
    const deposits = b.sites.filter(s => s.contested && !TYPES[s.type].offshore);
    assert.equal(deposits.length, id === "saltmarsh" ? 36 : 34);
    layouts.add(JSON.stringify(deposits.map(s => [s.x, s.y])));
    for (const objective of [...deposits, b.enemy]) {
      const acrossWater = b.operation.oppositeShore && islandRegion(objective, b.operation) !== islandRegion(scout, b.operation);
      assert.equal(b.nav.route(scout, objective).length > 0, !acrossWater, id + " route to " + objective.type);
    }
    if (b.operation.coastal) {
      const boat = {type: "patrolBoat", x: 8, y: 1};
      assert(b.nav.route(boat, {x: 9, y: -43}).length, id + " shipping lane");
    }
  }
  assert.equal(layouts.size, 6);
});

test("fresh skirmishes start both teams with only a working economy", () => {
  const maps = vm.runInContext("Object.keys(OPERATIONS).filter(id => !OPERATIONS[id].scenario)", runtime);
  for (const id of maps) {
    const b = new Battle(id);
    for (const team of ["ally","enemy"]) {
      const units = b.units.filter(u => u.team === team);
      assert.equal(units.length, 1, id);
      assert.equal(units[0].type, "truck");
      assert.equal(units[0].job.type, "metal");
      assert.equal(units[0].depot.type, "refinery");
      assert.equal(b.structures.filter(o => o.team === team && o.built).length, 2);
    }
  }
  assert(new Battle("fieldSchool").units.some(u => u.type === "tank" && u.team === "ally"));
});

test("scouting reveals contacts, remembers terrain and restores it from a checkpoint", () => {
  const b = game("narrows");
  assert(!b.spotted(b.enemy));
  const scout = b.spawn("scoutCar", b.enemy);
  b.updateSight();
  assert(b.spotted(b.enemy));
  scout.x = b.hq.x;
  scout.y = b.hq.y;
  b.updateSight();
  const i = (Math.floor(b.enemy.y) + 128) * 224 + Math.floor(b.enemy.x) + 112;
  assert(!b.spotted(b.enemy));
  assert.equal(b.explored[i], 1);
  const raw = packCheckpoint(b, {camera: {x: 0, y: 0, zoom: 1}, selection: []});
  const restored = unpackCheckpoint(raw).battle;
  assert.equal(restored.explored[i], 1);
  assert(!restored.spotted(restored.enemy));
  const legacy = JSON.parse(raw);
  delete legacy.explored;
  assert.equal(unpackCheckpoint(JSON.stringify(legacy)).battle.explored[i], 0);
});

test("reserves intercept supply threats and raiders resume their advance after contact", () => {
  const b = new Battle();
  const truck = b.units.find(u => u.type === "truck" && u.team === "enemy");
  Object.assign(truck, {x: -18, y: -26});
  const intruder = b.spawn("tank", {x: -17, y: -25});
  const guard = b.spawn("tank", {x:-4.5,y:-42.3}, "enemy");
  b.enemyTurn();
  assert(Math.hypot(guard.goal.x-intruder.x, guard.goal.y-intruder.y) < 2);
  const raider = b.spawn("lightTank", {x: -4, y: -6}, "enemy");
  raider.raiding = true;
  b.enemyTurn();
  assert(raider.supplyRaid && raider.order.team === "ally");
  Object.assign(raider, {x: -18, y: -19});
  b.enemyTurn();
  assert(!raider.supplyRaid && !raider.order);
  assert(Math.hypot(raider.goal.x-b.hq.x, raider.goal.y-b.hq.y) < 2);
});

test("mixed columns use the river bridge in legacy Switchback matches", () => {
  const b = new Battle("switchback", "standard", 3);
  const group = ["tank", "infantry"].map((type, i) =>
    b.spawn(type, {x: -2, y: -23 + i}),
  );
  b.command(group, {x: 8, y: -23}, null, "move");
  assert(group.every(u => u.march.crossing === 1));
});

test("ground turrets hit hostile buildings and air turrets cover aircraft exclusively", () => {
  const b = game();
  b.nextDecision = 1e8;
  b.units = [];
  const ground = b.build(plot(b, "turret"), "turret");
  const target = {...b.make("barracks", {x: ground.x + 4, y: ground.y}, "enemy"), built: true, queue: []};
  b.facilities.push(target);
  b.updateBuildings(10);
  b.tick(0.05);
  assert.equal(target.hp, target.maxHp - 22);
  const aa = b.build(plot(b, "airTurret"), "airTurret");
  const air = b.spawn("transport", {x: aa.x + 9, y: aa.y}, "enemy");
  const tank = b.spawn("tank", aa, "enemy");
  ground.cool = tank.cool = 100;
  b.tick(0.05);
  assert.equal(air.hp, air.maxHp);
  b.updateBuildings(10);
  b.tick(0.05);
  assert.equal(air.hp, air.maxHp - 30);
  assert.equal(tank.hp, tank.maxHp);
  assert(!b.canRally(aa));
});

test("offshore batteries block water, outrange battleships, engage aircraft and ignore land", () => {
  const b = game("tidewater");
  b.oil = 100;
  b.units = [];
  assert(!b.build(b.hq, "seaTurret"));
  const battery = b.build(plot(b, "seaTurret"), "seaTurret");
  assert(battery && !b.canRally(battery));
  const cell = b.nav.cell(battery);
  assert.equal(b.nav.waterCost[cell], 0);
  const ship = b.spawn("battleship", {x: battery.x, y: battery.y - 13}, "enemy");
  const air = b.spawn("transport", battery, "enemy");
  const land = b.spawn("medic", battery, "enemy");
  b.tick(0.05);
  assert.equal(ship.hp, ship.maxHp);
  b.updateBuildings(14);
  b.tick(0.05);
  assert.equal(ship.hp, ship.maxHp - 65);
  assert.equal(battery.hp, battery.maxHp);
  assert.equal(air.hp, air.maxHp);
  assert.equal(land.hp, land.maxHp);
  ship.hp = 0;
  battery.cool = 0;
  b.tick(0.05);
  assert.equal(air.hp, air.maxHp - 30);
  assert.equal(land.hp, land.maxHp);
  battery.hp = 0;
  b.removeDestroyedStructures();
  assert(b.nav.waterCost[cell]);
});

test("80-tile checkpoints retain explored coordinates on the expanded battlefield", () => {
  const b = game();
  const raw = JSON.parse(packCheckpoint(b, {camera: {x: 0, y: 0, zoom: 1}, selection: []}));
  delete raw.mapSize;
  const cells = new Array(6400).fill("0");
  cells[81] = "1";
  raw.explored = cells.join("");
  raw.sites = raw.sites.filter(ref => raw.records.find(o => o.id === ref.ref).x !== -49);
  const loaded = unpackCheckpoint(JSON.stringify(raw)).battle;
  assert(loaded.inSight(-39, -55, loaded.explored));
  assert(!loaded.inSight(-55, -71, loaded.explored));
  assert(loaded.sites.some(o => o.x === -49 && o.contested));
});

test("carriers replace actual wing losses for free, in order, across a checkpoint", () => {
  const b = new Battle("tidewater");
  b.units = [];
  b.nextDecision = 1e8;
  b.metal = b.oil = 0;
  const deck = b.deploy(b.make("shipyard", { x: 18, y: -10 }), "carrier");
  deck.autoLaunch = false;
  const [fighter, strike] = deck.passengers;
  b.launchWing(deck, deck);
  for (const type of ["twinTail", "maritimePlane"])
    assert.equal(b.recoverPlanes(deck, [b.spawn(type, deck)]), 1);
  advance(b, 1);
  assert.equal(deck.passengers.length, 2);
  assert.equal(deck.replacements?.length || 0, 0);
  fighter.hp = strike.hp = 0;
  b.tick(0.05);
  assert.deepEqual(Array.from(deck.replacements, j => j.left), [60, 78]);
  const spare = b.spawn("interceptor", deck);
  assert.equal(b.recoverPlanes(deck, [spare]), 0);
  advance(b, 24);
  const view = {camera: {x: 0, y: 0, zoom: 1}, selection: [deck]};
  const {battle, selection: [saved]} = unpackCheckpoint(packCheckpoint(b, view));
  advance(battle, 35.9);
  assert.equal(saved.passengers.length, 2);
  advance(battle, 0.2);
  const replacement = saved.passengers.find(p => p.type === "interceptor");
  assert(replacement.aboard && replacement.hp === replacement.maxHp);
  assert.notEqual(replacement.id, fighter.id);
  assert.equal(replacement.homeDeck, saved.id);
  assert(saved.replacements[0].left > 77);
  advance(battle, 78);
  assert.equal(saved.passengers.length, 4);
  assert.equal(saved.replacements.length, 0);
  assert.equal(battle.stats.ally.produced, 2);
  assert.equal(battle.metal + battle.oil, 0);
  assert.equal(battle.launchWing(saved, saved), 4);
});

test("an assigned specialist is replaced by its current carrier only while that ship survives", () => {
  const b = new Battle("tidewater");
  b.units = [];
  b.nextDecision = 1e8;
  const origin = b.deploy(b.make("shipyard", {x: 15, y: -12}, "enemy"), "carrier");
  const destination = b.deploy(b.make("shipyard", {x: 21, y: -12}, "enemy"), "carrier");
  const jet = b.spawn("twinTail", origin, "enemy");
  assert.equal(b.recoverPlanes(origin, [jet]), 1);
  assert.equal(b.recoverPlanes(destination, [jet]), 1);
  jet.hp = 0;
  b.tick(0.05);
  assert.equal(origin.replacements?.length || 0, 0);
  assert.equal(destination.replacements[0].type, "twinTail");
  assert.equal(destination.replacements[0].left, 84);
  destination.hp = 0;
  advance(b, 90);
  assert(!b.units.includes(destination));
  assert.equal(b.stats.enemy.produced, 0);
  assert.equal(origin.passengers.length, 2);
});

test("repeat air sightings fund one local turret even across a save and a break between raids", () => {
  const b = game("switchback");
  b.enemyStock.metal = 145;
  const plane = b.spawn("interceptor", {x: b.enemy.x + 8, y: b.enemy.y});
  b.enemyTurn();
  assert(!b.facilities.some(s => s.type === "airTurret"));
  plane.hp = 0;
  b.units = b.units.filter(u => u.hp > 0);
  b.time += 6;
  b.enemyTurn();
  const saved = packCheckpoint(b, {camera:{x:0,y:0,zoom:1}, selection:[]});
  const loaded = unpackCheckpoint(saved).battle;
  const raid = loaded.spawn("strikeJet", {x: loaded.enemy.x + 8, y: loaded.enemy.y});
  loaded.enemyStock.metal = 145;
  loaded.enemyTurn();
  const turret = loaded.facilities.find(s => s.type === "airTurret");
  assert(turret && turret.team === "enemy" && turret.remaining === 10);
  assert.equal(loaded.enemyStock.metal, 0);
  assert(Math.hypot(turret.x - raid.x, turret.y - raid.y) <= 9.5);
  loaded.enemyStock.metal = 600;
  loaded.enemyTurn();
  assert.equal(loaded.facilities.filter(s => s.type === "airTurret").length, 1);
});

test("a battleship approaching the northern shore triggers a paid in-range offshore battery", () => {
  for (const id of ["tidewater", "narrows", "saltmarsh"]) {
    const b = game(id);
    const ship = b.spawn("battleship", {x: 12, y: 0});
    b.enemyTurn();
    assert(!b.enemy.defenseReports.seaTurret);
    ship.y = b.enemy.y;
    ship.x = b.enemy.x - 11;
    b.enemyStock = {metal:209, oil:35};
    b.enemyTurn();
    assert(!b.facilities.some(s => s.type === "seaTurret"));
    b.enemyStock = {metal:210, oil:35};
    b.enemyTurn();
    const battery = b.facilities.find(s => s.type === "seaTurret");
    assert(battery && battery.team === "enemy" && battery.remaining === 14);
    assert.equal(b.enemyStock.oil + b.enemyStock.metal, 0);
    assert(b.nav.waterTerrain[b.nav.cell(battery)]);
    assert(Math.hypot(ship.x-battery.x, ship.y-battery.y) <= 14);
    b.updateBuildings(14);
    b.tick(0.05);
    assert(ship.hp < ship.maxHp);
  }
});

test("a searching scout discovers an outpost and redirects a raid using last-known intelligence", () => {
  const b = game();
  const site = b.sites.find(s => s.contested);
  b.build(site, site.type);
  b.updateBuildings(10);
  const scout = b.spawn("scoutCar", b.enemy, "enemy");
  const raider = b.spawn("tank", {x:-4.5,y:-42.3}, "enemy");
  raider.raiding = true;
  b.enemyTurn();
  assert(scout.scouting && scout.goal && !scout.raiding);
  assert.equal(b.enemy.outposts.length, 0);
  for (let i = 0; i < 700 && !raider.raidSite; i++) b.tick(0.05);
  assert.equal(raider.raidSite, site.id);
  assert(Math.hypot(raider.goal.x-site.x, raider.goal.y-site.y) < 4);
  scout.x = raider.x = b.enemy.x;
  scout.y = raider.y = b.enemy.y;
  site.hp = 0;
  b.removeDestroyedStructures();
  b.enemyTurn();
  assert.equal(raider.raidSite, site.id);
  Object.assign(scout, {x:site.x, y:site.y});
  b.enemyTurn();
  assert(!raider.raidSite);
  const attacker = b.spawn("infantry", {x:scout.x+2, y:scout.y});
  b.hit(attacker,scout);
  assert.equal(scout.retaliation,attacker);
});

test("112-tile saves retain exploration and gain all six frontier resources exactly once", () => {
  const b = new Battle("narrows", "standard", 2);
  const raw = JSON.parse(packCheckpoint(b, {camera:{x:0,y:0,zoom:1},selection:[]}));
  raw.mapSize = 112;
  const cells = new Array(112 ** 2).fill("0");
  cells[113] = "1";
  raw.explored = cells.join("");
  const ids = new Set(b.sites.slice(-6).map(s => s.id));
  raw.sites = raw.sites.filter(r => !ids.has(r.ref));
  raw.records = raw.records.filter(r => !ids.has(r.id));
  const migrated = unpackCheckpoint(JSON.stringify(raw)).battle;
  assert(migrated.inSight(-55, -71, migrated.explored));
  assert.equal(migrated.sites.length, b.sites.length);
  assert.equal(unpackCheckpoint(packCheckpoint(migrated, raw.view)).battle.sites.length, b.sites.length);
});

test("both sides on Attack Move pursue a firing contact through fog, then resume the route", () => {
  for (const team of ["ally", "enemy"]) {
    const b = game("tidewater");
    b.nextDecision = 1e8;
    b.units = [];
    const other = team === "ally" ? "enemy" : "ally";
    const boat = b.spawn("patrolBoat", {x:18, y:-22}, team);
    const battery = {...b.make("seaTurret", {x:18, y:-8.5}, other), built:true, queue:[]};
    b.facilities.push(battery);
    b.nav.rebuild();
    b.command([boat], {x:19, y:-32}, null, "attackMove");
    const original = {...boat.goal};
    b.updateSight();
    if (team === "ally") assert(!b.spotted(battery));
    b.tick(0.05);
    assert.equal(boat.retaliation, battery);
    battery.cool = 999;
    const saved = unpackCheckpoint(packCheckpoint(b, {
      camera:{x:18, y:-22, zoom:1}, selection:[boat],
    }));
    const sim = saved.battle, unit = saved.selection[0], attacker = unit.retaliation;
    assert(sim.facilities.includes(attacker));
    advance(sim, 0.5);
    assert(unit.y > -22 && unit.retaliation === attacker);
    if (team === "ally") assert(!sim.spotted(attacker));
    advance(sim, 6);
    assert(attacker.hp < attacker.maxHp);
    attacker.hp = 0;
    advance(sim, 0.1);
    assert(!unit.retaliation);
    assert.deepEqual({...unit.goal}, original);
  }
});

test("Move reaches its waypoint under fire, then resumes normal engagement", () => {
  for (const kind of ["move","context"]) {
    const b = new Battle(), tank = b.spawn("tank",{x:-30,y:0}), foe = b.spawn("infantry",{x:-26,y:1},"enemy");
    b.units = [tank,foe];
    b.nextDecision = 1e8;
    b.holdPosition([foe]);
    b.command([tank], {x:-36,y:0}, null, kind);
    b.hit(foe,tank);
    assert(!tank.retaliation);
    const targetHealth = foe.hp;
    advance(b,2);
    assert(tank.x < -31 && tank.goal && foe.hp === targetHealth);
    advance(b,12);
    assert(!tank.goal && Math.abs(tank.x+36)<.1);
    b.hit(foe,tank);
    assert.equal(tank.retaliation,foe);
  }
});

test("return fire preserves an existing fight and ignores attackers the weapon cannot hit", () => {
  const b = new Battle();
  b.units = [];
  const guard = b.spawn("tank", {x:-23,y:4});
  const first = b.spawn("tank", {x:-20,y:4}, "enemy");
  const second = b.spawn("tank", {x:-21,y:3}, "enemy");
  const air = b.spawn("helicopter", second, "enemy");
  b.fight(guard, {ally:[guard],enemy:[first]}, 0.05);
  b.hit(second, guard);
  assert(!guard.retaliation);
  first.hp = 0;
  b.hit(air, guard);
  assert(!guard.retaliation);
  b.hit(second, guard);
  assert.equal(guard.retaliation, second);
  b.command([guard], {x:-30,y:8}, null, "move");
  assert(!guard.retaliation);
});

test("Hold Position survives contact, traffic and a checkpoint until given a new order", () => {
  const b = game();
  b.nextDecision = 1e8;
  const guard = b.spawn("tank", {x: 3.7, y: 4.2});
  const at = {x:guard.x, y:guard.y};
  b.command([guard], {x:-7,y:4}, null, "patrol");
  b.holdPosition([guard]);
  const other = b.spawn("siegeGun", {x:at.x+8,y:at.y}, "enemy");
  b.hit(other, guard);
  other.cool = 999;
  b.spawn("infantry", at);
  advance(b, 1);
  assert.equal(guard.x, at.x);
  assert.equal(guard.y, at.y);
  assert(!guard.goal && !guard.patrol && !guard.retaliation);
  other.x = at.x+4;
  b.tick(0.05);
  assert(other.hp < other.maxHp);
  const saved = unpackCheckpoint(packCheckpoint(b, {camera:{...at,zoom:1},selection:[guard]}));
  assert(saved.selection[0].holdingPosition);
  saved.battle.command(saved.selection, {x:-7,y:4}, null, "move");
  assert(!saved.selection[0].holdingPosition);
});

test("a completed offshore pylon grants 18 tiles of build reach and 26 tiles of sight", () => {
  const b = game("brokenIsles");
  b.nextDecision = 1e8;
  b.metal = 3000;
  const relay = b.build({ x: 5.5, y: 0.5 }, "pylon");
  assert(relay);
  assert.equal(b.metal, 2940);
  assert(!b.inBuildReach(24, -10, "ally", b.structures));
  b.updateBuildings(12);
  const sea = b.build({ x: 13.5, y: 1.5 }, "pylon");
  assert(sea);
  assert(!b.nav.waterCost[b.nav.cell(sea)]);
  b.updateBuildings(12);
  b.updateSight();
  assert(b.inSight(sea.x + 26, sea.y));
  assert(b.inSight(sea.x, sea.y + 26));
  assert(!b.inSight(sea.x + 27, sea.y));
  const inside = { x: sea.x + 17.9, y: sea.y };
  assert(b.inBuildReach(inside.x, inside.y, "ally", b.structures));
  assert(!b.inBuildReach(sea.x + 18.1, sea.y, "ally", b.structures));
  assert(!b.inBuildReach(inside.x, inside.y, "enemy", b.structures));
  sea.hp = 0;
  b.removeDestroyedStructures();
  assert(!b.inBuildReach(inside.x, inside.y, "ally", b.structures));
  assert(b.nav.waterCost[b.nav.cell(sea)]);
  b.updateSight();
  assert(!b.inSight(sea.x + 26, sea.y));
});

test("Broken Isles ferries a truck to a separate resource island and delivers locally", () => {
  const b = game("brokenIsles");
  b.nextDecision = 1e8;
  b.metal = 4000;
  const mine = b.sites.find((s) => s.x === 33 && s.type === "metal");
  const truck = b.units.find((u) => u.type === "truck" && u.team === "ally");
  assert(!b.nav.route(truck, mine).length);
  assert(b.build(mine, "metal"));
  b.updateBuildings(7);
  assert(!b.assign(truck, mine));
  const shore = (min, max, y) => {
    for (let x = min; x <= max; x += 0.25)
      if (b.beachBerth({ x, y })) return { x, y };
    throw Error("No landing");
  };
  const home = shore(5, 10, 0),
    island = shore(15, 24, -19);
  Object.assign(truck, home);
  b.stopUnits([truck]);
  const ferry = b.spawn("landingShip", b.beachBerth(home));
  assert(b.airlift(ferry, home, "pickup"));
  advance(b, 0.2);
  assert(ferry.passengers.includes(truck));
  assert(b.airlift(ferry, island, "unload"));
  advance(b, 30);
  assert(!truck.aboard && b.assign(truck, mine));
  let station = null;
  for (let x = 25; x <= 40 && !station; x++)
    for (let y = -25; y <= -15 && !station; y++)
      station = b.build({ x, y }, "refinery");
  assert(station);
  b.updateBuildings(10);
  let picked = false,
    delivered = false;
  for (let i = 0; i < 3000 && !delivered; i++) {
    b.tick(0.05);
    picked ||= truck.cargo > 0;
    delivered = picked && !truck.cargo && truck.depot === station;
  }
  assert(delivered);
});

test("skirmishes give both camps equal local resources and distant starting positions", () => {
  for (const id of vm.runInContext("Object.keys(OPERATIONS).filter(id => !OPERATIONS[id].scenario)", runtime)) {
    const b = game(id);
    assert(Math.hypot(b.hq.x - b.enemy.x, b.hq.y - b.enemy.y) >= 125, id);
    assert(b.units.filter(u=>u.team === "enemy").every(u=>Math.hypot(u.x-b.enemy.x,u.y-b.enemy.y) < 16), id);
    for (const type of ["metal","oil"]) {
      const nearbyDistricts = (base, other) => b.sites.filter(s => s.type === type &&
        Math.hypot(s.x-base.x,s.y-base.y) + 10 < Math.hypot(s.x-other.x,s.y-other.y)).length;
      assert.equal(nearbyDistricts(b.hq,b.enemy),nearbyDistricts(b.enemy,b.hq), id + " expansion " + type);
    }
    for (const [base, team] of [[b.hq,"ally"], [b.enemy,"enemy"]]) {
      const truck = b.units.find(u => u.type === "truck" && u.team === team);
      for (const type of ["metal","oil"]) {
        const near = b.sites.filter(s => s.type === type && Math.hypot(s.x-base.x,s.y-base.y) <= 30);
        assert.equal(near.length,id === "portMeridian" ? (type === "metal" ? 2 : 1) : 4,id + " " + team + " " + type);
        assert.equal(near.filter(s => s.team === team).length,id === "portMeridian" ? 1 : 2);
        for (const site of near)
          assert(b.nav.route(truck,{x:site.x+1.55,y:site.y+0.55}).length,id + " local haul");
        if (b.operation.coastal && id !== "portMeridian")
          assert(b.sites.some(s => TYPES[s.type].offshore && TYPES[s.type].resource === type &&
            Math.hypot(s.x-base.x,s.y-base.y) <= 30),id + " local offshore " + type);
      }
    }
    const old = new Battle(id,"standard",7);
    const restored = unpackCheckpoint(packCheckpoint(old,{camera:{x:0,y:0,zoom:1},selection:[]})).battle;
    assert.deepEqual(restored.operation.enemy,old.operation.enemy);
    assert.deepEqual(restored.sites.map(s=>[s.x,s.y]),old.sites.map(s=>[s.x,s.y]));
  }
  const b = new Battle("longreach", "standard", 1);
  const raw = JSON.parse(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
  );
  delete raw.layout;
  const old = unpackCheckpoint(JSON.stringify(raw)).battle;
  assert(!old.operation.lakes && old.enemy.y === b.enemy.y);
  assert(new Battle("longreach").operation.lakes.length === 3);
});

test("raid sizes vary with the available force and successive departures survive a checkpoint", () => {
  function garrison() {
    const b = new Battle("foothold", "standard");
    b.units = b.units.filter(u => u.team !== "enemy" || u.type === "truck");
    return b;
  }
  function muster(b, type) {
    const recruits = [];
    do {
      recruits.push(b.spawn(type, b.enemy, "enemy"));
      b.enemyTurn();
      assert(recruits.length < 10);
    } while (!recruits.some(u => u.raiding));
    return recruits.length;
  }
  const armor = garrison();
  for (let i = 0; i < 6; i++) armor.spawn("medic", armor.enemy, "enemy");
  armor.enemyTurn();
  assert(!armor.units.some(u => u.raiding));
  assert.equal(muster(armor, "heavyTank"), 2);

  const b = garrison();
  assert.equal(muster(b, "infantry"), 4);
  const saved = unpackCheckpoint(packCheckpoint(b, {
    camera: { x: 0, y: 0, zoom: 1 }, selection: [],
  })).battle;
  const counts = [];
  for (let i = 0; i < 6; i++) {
    const size = muster(b, "infantry");
    assert.equal(muster(saved, "infantry"), size);
    counts.push(size);
  }
  assert(new Set(counts).size >= 2);
});

test("both starting economies deliver over 1300 metal in two minutes at the new pace", () => {
  const b = game("foothold");
  b.nextDecision = Infinity;
  advance(b, 120);
  for (const team of ["ally", "enemy"])
    assert(b.stats[team].metalDelivered >= 1300, team);
});

test("fresh operations add four dry metal and oil pairs while saved layouts keep their sites", () => {
  for (const id of ["foothold", "tidewater", "switchback", "longreach", "narrows", "saltmarsh", "brokenIsles"]) {
    const b = game(id), old = new Battle(id, "standard", 2);
    const additions = b.sites.filter(s => !TYPES[s.type].offshore).slice(-8);
    assert.equal(additions.length, 8);
    for (const type of ["metal", "oil"])
      assert.equal(additions.filter(s => s.contested && s.type === type).length, 4);
    for (const s of additions) {
      const dock = {x:s.x+1.55, y:s.y+0.55};
      assert(b.nav.cost[b.nav.cell(s)] && b.nav.cost[b.nav.cell(dock)], id);
    }
    if (id === "brokenIsles") {
      const saved = unpackCheckpoint(packCheckpoint(old, {camera:{x:0,y:0,zoom:1}, selection:[]}));
      assert.equal(saved.battle.sites.length, old.sites.length);
    }
  }
});

test("Switchback mesas block ground traffic and keep the resource passes open", () => {
  const b = game("switchback");
  const wall = { x: 20, y: -14 };
  assert.equal(b.nav.terrainCost[b.nav.cell(wall)], 0);
  assert(!inWater(wall.x, wall.y, b.operation));
  const start = {type: "tank", x: 18, y: -24}, end = {x: 22, y: -4};
  const route = b.nav.route(start, end);
  assert(route.length >= 2);
  assert(Math.hypot(route.at(-1).x - end.x, route.at(-1).y - end.y) < 1);
  for (const site of b.sites) {
    assert(b.nav.terrainCost[b.nav.cell(site)]);
    assert(b.nav.terrainCost[b.nav.cell({x: site.x + 1.55, y: site.y + 0.55})]);
  }
});

test("the bay, strait and tidal sound have distinct navigable shapes and saved coastlines", () => {
  const tide = new Battle("tidewater").operation;
  const strait = game("narrows"), marsh = game("saltmarsh");
  assert(inWater(40, -70, tide) && !inWater(45, -8, tide));
  assert(inWater(45, -54, strait.operation) && !inWater(45, -22, strait.operation));
  const battleship = {type: "battleship", x: 30, y: -55}, dest = {x: 30, y: 1};
  const route = strait.nav.route(battleship, dest);
  assert(route.length && Math.hypot(route.at(-1).x - dest.x, route.at(-1).y - dest.y) < 1);
  for (const x of [34, 65]) assert(inWater(x, -52, marsh.operation, 3.2));
  assert(!inWater(49, -52, marsh.operation));
  for (const id of ["switchback", "tidewater", "narrows", "saltmarsh"]) {
    const old = new Battle(id, "standard", 3);
    const saved = unpackCheckpoint(packCheckpoint(old, {camera:{x:0, y:0, zoom:1}, selection:[]})).battle;
    assert.equal(saved.layout, 3);
    assert(!saved.operation.mesas && !saved.operation.coastline);
  }
});

test("both fleets can reach the opposing coast and armor can land near the eastern HQ", () => {
  for (const id of ["tidewater", "narrows", "saltmarsh"]) {
    const b = game(id);
    b.oil = 100;
    const port = b.build(plot(b, "shipyard"), "shipyard");
    b.enemyStock = {metal: 500, oil: 100};
    b.enemyConstruction("shipyard");
    const enemyPort = b.facilities.find(f => f.team === "enemy" && f.type === "shipyard");
    assert(enemyPort, id);
    for (const [yard, target] of [[port, b.enemy], [enemyPort, b.hq]]) {
      const ship = {type: "battleship", ...b.exitPoint(yard, "battleship")};
      const end = b.nav.route(ship, target).at(-1);
      assert(end && Math.hypot(end.x - target.x, end.y - target.y) <= 10.4, id);
    }
    const ferry = {type: "landingShip", ...b.exitPoint(port, "landingShip")};
    const y = b.enemy.y + 8, x = waterBanks(y, b.operation)[1] + 1.5;
    const berth = b.beachBerth({x, y});
    assert(berth && b.nav.route(ferry, berth).length, id);
    assert(b.nav.route({type: "tank", x, y}, b.enemy).length, id);
    const old = new Battle(id, "standard", 4);
    const saved = unpackCheckpoint(packCheckpoint(old, {camera:{x:0,y:0,zoom:1}, selection:[]})).battle;
    assert.equal(saved.layout, 4);
    assert.equal(saved.enemy.x, old.enemy.x);
    assert(saved.enemy.x < 0 && b.enemy.x > 0);
  }
});

test("the northern economy staffs every working home extractor and replaces a lost hauler only once", () => {
  let b = game("brokenIsles", 6);
  // Isolate the home fleet before adding a disconnected mine below.
  b.enemy.nextIslandIncome = 1e8;
  const deliveredBy = new Set(),
    prev = new Map();
  for (let i = 0; i < 3600; i++) {
    b.tick(0.05);
    for (const u of b.units) {
      if (u.type !== "truck" || u.team !== "enemy") continue;
      if (u.cargo) prev.set(u.id, u.job.id);
      else if (prev.has(u.id)) {
        deliveredBy.add(prev.get(u.id));
        prev.delete(u.id);
      }
    }
  }
  const sites = b.sites.filter((s) => s.team === "enemy" && s.built);
  const trucks = () =>
    b.units.filter((u) => u.type === "truck" && u.team === "enemy" && u.hp > 0);
  assert(sites.length >= 3 && trucks().length > sites.length);
  assert(sites.every((s) => deliveredBy.has(s.id)));
  const isolated = b.sites.find((s) => s.x === -29 && s.y === 17);
  b.enemyStock.metal = 140;
  assert(b.build(isolated, "metal", "enemy"));
  b.updateBuildings(8);
  const staff = () =>
    b.staffEnemyExtractors(
      b.facilities.filter((f) => f.team === "enemy"),
      trucks(),
    );
  const factory = () =>
    b.facilities.find((f) => f.team === "enemy" && f.type === "factory");
  assert(
    !staff(),
    "the isolated mine cannot be supplied from the home factory",
  );
  assert(trucks().every((u) => u.job !== isolated));
  trucks()[0].hp = 0;
  b.tick(0.05);
  b.enemyStock.metal = 84;
  assert(!staff());
  b.enemyStock.metal++;
  assert(staff());
  assert.equal(b.enemyStock.metal, 0);
  assert.equal(factory().queue.filter((j) => j.type === "truck").length, 1);
  b = unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
  ).battle;
  b.enemyStock.metal = 500;
  assert(!staff(), "the paid replacement remains reserved after reloading");
  assert.equal(b.enemyStock.metal, 500);
});

test("enemy landing ships ferry a mixed force that attacks HQ on all three opposite-shore maps", () => {
  for (const id of ["tidewater", "narrows", "saltmarsh"]) {
    let b = game(id), shipId, hit = false;
    const cargo = new Set();
    for (let i = 0; i < 5000 && !hit; i++) {
      b.tick(0.1);
      const ship = b.units.find(u => u.team === "enemy" && u.type === "landingShip");
      if (!shipId && ship?.landingRun && ship.mission === "unload") {
        shipId = ship.id;
        assert(b.hasResearch("enemy", "amphibiousLift"), id);
        assert(ship.passengers.some(u => u.type === "tank" || u.type === "lightTank"), id);
        assert(ship.passengers.some(u => u.type === "infantry"), id);
        for (const u of ship.passengers) cargo.add(u.id);
        const save = packCheckpoint(b, {camera:{x:0,y:0,zoom:1},selection:[]});
        b = unpackCheckpoint(save).battle;
      }
      hit = b.shots.some(s => s.tx === b.hq.x && s.ty === b.hq.y &&
        b.units.some(u => cargo.has(u.id) && u.raiding && u.x === s.x && u.y === s.y));
    }
    assert(hit, id + " landed troops fire on HQ after resuming the crossing");
  }
});

test("a distant mine and well share a paid forward refinery and unload there after a checkpoint", () => {
  let b = game("foothold");
  const enemyBuildings = () => b.enemyBuildings();
  const depots = () =>
    b.facilities.filter((o) => o.team === "enemy" && o.type === "refinery");
  const fields = b.operation.frontier
    .slice(0, 2)
    .map(([, x, y]) => b.sites.find((s) => s.x === x && s.y === y));
  const ids = fields.map((s) => s.id);
  b.nextDecision = 1e8;
  b.enemyStock.metal = 449;
  assert(!b.buildForwardRefinery(enemyBuildings()));
  for (const s of fields) assert(b.build(s, s.type, "enemy"));
  b.updateBuildings(8);
  assert(!b.buildForwardRefinery(enemyBuildings()));
  const oldDistances = fields.map((s) => b.enemyHaulDistance(depots()[0], s));
  b.enemyStock.metal++;
  assert(b.buildForwardRefinery(enemyBuildings()));
  assert.equal(b.enemyStock.metal, 0);
  const forwardId = depots()[1].id;
  assert.equal(depots()[1].remaining, 10);
  b.enemyStock.metal = 1000;
  assert(!b.buildForwardRefinery(enemyBuildings()));
  b = unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
  ).battle;
  assert.equal(b.refineries("enemy").length, 1);
  advance(b, 10.1);
  const forward = depots().find((d) => d.id === forwardId);
  assert(forward.built);
  const remote = ids.map((id) => b.sites.find((s) => s.id === id));
  assert(
    remote.every(
      (s, i) => b.enemyHaulDistance(forward, s) < oldDistances[i] - 4,
    ),
  );
  assert(!b.buildForwardRefinery(enemyBuildings()));
  const trucks = b.units.filter(
    (u) => u.type === "truck" && u.team === "enemy",
  );
  // Add a hauler already bringing a full load home along the old route.
  const relief = b.spawn(
    "truck",
    { x: remote[1].x + 1.55, y: remote[1].y + 0.55 },
    "enemy",
  );
  Object.assign(relief, {
    job: remote[1],
    manual: true,
    cargo: 60,
    cargoType: "oil",
    depot: depots()[0],
  });
  trucks.push(relief);
  b.staffEnemyExtractors(enemyBuildings(), trucks);
  const delivered = new Set(),
    dock = b.exitPoint(forward);
  for (let i = 0; i < 1000 && delivered.size < 2; i++) {
    const loaded = trucks
      .filter((t) => t.depot === forward && t.cargo)
      .map((t) => [t, t.cargoType]);
    b.tick(0.05);
    for (const [truck, type] of loaded)
      if (!truck.cargo && Math.hypot(truck.x - dock.x, truck.y - dock.y) < 0.32)
        delivered.add(type);
  }
  assert.deepEqual([...delivered].sort(), ["metal", "oil"]);
  forward.hp = 0;
  b.removeDestroyedStructures();
  b.staffEnemyExtractors(enemyBuildings(), trucks);
  assert(
    trucks
      .filter((t) => ids.includes(t.job?.id))
      .every((t) => t.depot === depots()[0]),
  );
});

test("escorts engage a spotted beach battery before the convoy unloads", () => {
  const b = game("tidewater");
  b.oil = 100;
  const battery = b.build(plot(b, "seaTurret", {x:9, y:5}), "seaTurret");
  let held = false, engaged = false, landed = false;
  const cargo = new Set();
  for (let tick = 0; tick < 5200 && !landed; tick++) {
    b.tick(0.1);
    const ferry = b.units.find(u => u.type === "landingShip" && u.team === "enemy");
    if (!ferry) continue;
    if (ferry.landingRun) {
      for (const u of ferry.passengers) cargo.add(u.id);
      if (ferry.batteryContact === battery.id && battery.hp > 0) {
        held ||= ferry.waitForEscort && ferry.passengers.length > 0;
        engaged ||= b.units.some(u => ferry.escortIds.includes(u.id) &&
          u.order === battery && battery.hp < battery.maxHp);
      }
    }
    landed = b.units.some(u => cargo.has(u.id) && u.raiding);
    if (landed) assert(battery.hp <= 0);
  }
  assert(held && engaged && landed);
});

test("new starts offer more factory placements and keep both relocated deposits accessible", () => {
  for (const id of ["foothold","tidewater","switchback","longreach","narrows","saltmarsh","brokenIsles"]) {
    const old = game(id, 5), fresh = game(id);
    const placements = b => {
      let count = 0;
      for (let x = -14; x <= 10; x++)
        for (let y = -13; y <= 11; y++)
          if (b.footprint("factory", {x, y}).valid) count++;
      return count;
    };
    assert(placements(fresh) > placements(old), id);
    assert(fresh.sites.filter(s => !TYPES[s.type].offshore).length >= old.sites.length + 4);
    for (const site of fresh.sites.slice(2,4)) {
      assert(Math.hypot(site.x - fresh.hq.x, site.y - fresh.hq.y) > 15, id);
      const bay = {x:site.x+1.55, y:site.y+.55};
      assert(fresh.nav.cost[fresh.nav.cell(site)] && fresh.nav.cost[fresh.nav.cell(bay)], id);
    }
    const saved = unpackCheckpoint(packCheckpoint(old, {camera:{x:0,y:0,zoom:1}, selection:[]})).battle;
    assert.deepEqual(saved.sites.slice(2,4).map(s => [s.x,s.y]), old.sites.slice(2,4).map(s => [s.x,s.y]));
  }
});

test("the roster has 16 distinct numbered operations and specialist objectives", () => {
  const roster = vm.runInContext("Object.values(OPERATIONS)", runtime);
  assert.equal(roster.length, 16);
  assert.deepEqual(
    Array.from(roster, (op) => Number(op.number)).sort((a, b) => a - b),
    Array.from({ length: 16 }, (_, i) => i + 1),
  );
  for (const op of roster.filter((op) => op.scenario)) {
    const b = new Battle(op.scenario);
    b.enemy.hp = 0;
    b.tick(0.05);
    assert.equal(b.end, "", op.name);
    assert(b.objective().length && b.missionMarkers().length, op.name);
    b.hq.hp = 0;
    b.tick(0.05);
    assert.equal(b.end, "Headquarters lost");
  }
});

test("Field School advances through movement, hauling, production and an explicit attack move", () => {
  let b = game("fieldSchool");
  b.hq.missionState.selectedTank = true;
  const [range, target] = b.operation.locations;
  b.tick(0.1);
  b.command([b.units.find((u) => u.type === "tank")], range, null, "move");
  advance(b, 20);
  assert.equal(b.hq.missionState.step, 2);
  const well = b.build(b.sites[1], "oil");
  advance(b, 10);
  assert.equal(b.hq.missionState.step, 3);
  const factory = b.build(plot(b, "factory"), "factory");
  assert.match(b.objective(), /under construction/);
  advance(b, 15);
  assert.equal(b.hq.missionState.step, 4);
  assert.match(b.objective(), /Factory Production, click Hauler/);
  assert(b.train(factory, "truck"));
  assert.match(b.objective(), /Hauler is queued/);
  advance(b, 5);
  const truck = b.missionUnits("trainingHauler")[0];
  assert.equal(truck.sourceId, factory.id);
  assert.equal(b.hq.missionState.step, 5);
  assert(b.assign(truck, well));
  assert.match(b.objective(), /Oil route assigned/);
  advance(b, 40);
  assert.equal(b.hq.missionState.step, 6);
  const save = packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] });
  b = unpackCheckpoint(save).battle;
  const legacy = JSON.parse(save);
  const oldState = legacy.records.find(o => o.id === b.hq.id).missionState;
  delete oldState.drills;
  oldState.step = 4;
  assert.equal(unpackCheckpoint(JSON.stringify(legacy)).battle.hq.missionState.step, 6);
  const barracks = b.build(plot(b, "barracks"), "barracks");
  advance(b, 9);
  assert(b.train(barracks, "infantry"));
  advance(b, 5);
  assert.equal(b.hq.missionState.step, 8);
  b.command([b.units.find((u) => u.type === "tank")], target, null, "attackMove");
  advance(b, 55);
  assert.equal(b.end, "Field training complete");
});

test("Last Light resumes a live wave and keeps sending stronger hordes after HQ raids", () => {
  let b = game("lastLight");
  b.enemy.hp = 0;
  advance(b, 54);
  assert.equal(b.missionUnits("horde").length, 0);
  advance(b, 2);
  const first = b.missionUnits("horde").map((u) => u.id);
  b = unpackCheckpoint(packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] })).battle;
  assert.deepEqual(
    b.missionUnits("horde").map((u) => u.id),
    first,
  );
  for (let wave = 1; wave <= 12; wave++) {
    assert.equal(b.hq.missionState.wave, wave);
    const group = b.missionUnits("horde");
    assert(group.length >= first.length);
    if (wave === 12) assert(group.some((u) => u.type === "heavyTank" && u.maxHp > 470));
    group.forEach((u) => (u.hp = 0));
    b.tick(0.1);
    assert.equal(b.hq.missionState.cleared, wave);
    advance(b, 18.1);
  }
  assert.equal(b.end, "");
});

test("Last Light telegraphs mixed and split attacks and fields one persistent boss every fifth wave", () => {
  let b = game("lastLight");
  const reload = () => unpackCheckpoint(
    packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
  ).battle;
  const bosses = [];
  for (let wave = 1; wave <= 15; wave++) {
    const preview = b.missionMarkers();
    const plan = b.hordePlan();
    if (wave === 3 || wave === 10) {
      assert.equal(preview.length, 2);
      b = reload();
      assert.deepEqual(b.missionMarkers(), preview);
    }
    b.time = b.hq.missionState.nextWave;
    b.tick(.05);
    const group = b.missionUnits("horde");
    assert.equal(b.hordePlan().name, plan.name);
    for (const entry of preview) {
      const attackers = group.filter(u => Math.hypot(u.x - entry.x, u.y - entry.y) < 12);
      assert(attackers.length && attackers.every(u => u.goal && u.movement === "attackMove"));
    }
    if (wave === 2) {
      assert(group.some(u => u.type === "helicopter"));
      assert(group.some(u => u.type === "lightTank"));
    }
    const leaders = group.filter(u => u.hordeBoss);
    assert.equal(leaders.length, wave % 5 === 0 ? 1 : 0);
    if (leaders.length) {
      bosses.push(leaders[0].type);
      for (const escort of group.filter(u => !u.hordeBoss)) escort.hp = 0;
      leaders[0].hp -= 50;
      b.tick(.1);
      assert.equal(b.hq.missionState.waiting, false);
      b = reload();
      const [survivor] = b.missionUnits("horde");
      assert.equal(survivor.id, leaders[0].id);
      assert.equal(survivor.hp, leaders[0].hp);
      assert(survivor.hordeBoss);
    }
    for (const u of b.missionUnits("horde")) u.hp = 0;
    b.tick(.1);
    assert.equal(b.hq.missionState.cleared, wave);
  }
  assert.deepEqual(bosses, ["heavyTank", "gunship", "colossus"]);
});

test("an earlier Last Light checkpoint finishes its original wave before adopting the new formations", () => {
  const b = game("lastLight");
  const state = b.hq.missionState;
  delete state.hordeSeed;
  Object.assign(state, { wave: 5, cleared: 4, waiting: false });
  const original = b.spawn("tank", b.operation.locations[1], "enemy");
  original.missionRole = "horde";
  const restored = unpackCheckpoint(packCheckpoint(b, { camera: {x:0,y:0,zoom:1}, selection:[] })).battle;
  assert.deepEqual(Array.from(restored.hordePlan().lanes), [1]);
  assert.equal(restored.missionMarkers().length, 1);
  restored.missionUnits("horde")[0].hp = 0;
  restored.tick(.1);
  const next = restored.hordePlan();
  restored.time = restored.hq.missionState.nextWave;
  restored.tick(.05);
  assert.deepEqual(restored.hordePlan(), next);
  assert.equal(restored.hq.missionState.wave, 6);
});

test("relay occupation resets on contact and oil contracts count delivered oil independently of stock", () => {
  const relay = game("relayWatch"),
    p = relay.operation.locations[0];
  const gunner = relay.missionUnits("sentry")[0],
    tank = relay.units.find((u) => u.type === "tank");
  Object.assign(tank, p);
  gunner.x += 12;
  relay.updateMissionRules(30);
  Object.assign(gunner, p);
  relay.updateMissionRules(0.1);
  assert.equal(relay.hq.missionState.held, 0);
  gunner.hp = 0;
  relay.updateMissionRules(45);
  assert.equal(relay.end, "Signal transmitted");
  const oil = game("oilRun");
  oil.oil = 800;
  oil.updateMissionRules(0.1);
  assert.equal(oil.end, "");
  oil.oil = 0;
  oil.stats.ally.oilDelivered = 650;
  oil.updateMissionRules(0.1);
  assert.equal(oil.end, "Oil contract fulfilled");
  const late = new Battle("oilRun");
  late.time = 360;
  late.updateMissionRules(0.1);
  assert.equal(late.end, "Evacuation deadline missed");
});

test("Safe Passage checkpoints keep the roadhead and terrain of the saved mission", () => {
  for (const legacy of [true, false]) {
    const b = new Battle("safePassage", "standard", 7, legacy);
    const restored = unpackCheckpoint(packCheckpoint(b, {camera:{x:0,y:0,zoom:1},selection:[]})).battle;
    assert.equal(!!restored.operation.canyon, !legacy);
    assert.deepEqual(restored.operation.locations, b.operation.locations);
    assert.equal(restored.missionUnits("picket").length, legacy ? 4 : 12);
  }
});

test("convoy, salvage, coastal batteries and air evacuation can be completed with field orders", () => {
  const convoy = game("safePassage");
  const trucks = convoy.missionUnits("convoy");
  const escorts = [convoy.units[0], ...convoy.missionUnits("escort")];
  assert.equal(convoy.missionUnits("picket").length, 12);
  const open = (x,y) => !!convoy.nav.terrainCost[convoy.nav.cell({x,y})];
  assert(!open(-35,6) && open(-35,12) && !open(-35,19));
  assert(open(-65,7) && open(-65,25));
  for (const destination of [...convoy.operation.locations.slice(1), convoy.operation.locations[0]]) {
    convoy.command(escorts.filter(u => u.hp > 0), destination, null, "attackMove");
    advance(convoy, 50);
    convoy.command(trucks.filter(u => u.hp > 0 && !u.evacuated), destination, null, "move");
    advance(convoy, 16);
    if (convoy.end) break;
  }
  assert.equal(convoy.end, "Convoy delivered");
  const recovery = game("coldStart"),
    factory = recovery.homeAnchor;
  assert.equal(factory.type, "factory");
  assert.equal(recovery.metal, 91);
  assert.equal(recovery.structures.filter(b => b.team === "ally").length, 1);
  assert.equal(recovery.units.filter(u => u.team === "ally").length, 3);
  assert(!recovery.train(factory,"truck") && !recovery.build({x:-5,y:8},"barracks"));
  for (const tank of recovery.missionUnits("salvage")) assert(recovery.requestRepair(tank, factory));
  advance(recovery, 150);
  assert.equal(recovery.end, "");
  assert.equal(recovery.metal,0);
  assert.match(recovery.objective(), /Part 2/);
  assert.equal(recovery.missionMarkers()[0].x, recovery.enemy.x);
  const attack = unpackCheckpoint(packCheckpoint(recovery,{camera:{x:0,y:0,zoom:1},selection:[]})).battle;
  attack.command(attack.missionUnits("salvage"), attack.enemy, null, "attackMove");
  advance(attack, 250);
  assert.equal(attack.end, "Outpost secured");
  const fleet = game("breakwater");
  assert.equal(fleet.structures.filter(b => b.team === "ally").length,0);
  assert.equal(fleet.units.filter(u => u.team === "ally").length,3);
  assert.equal(fleet.sites.length,0);
  for (const p of fleet.operation.locations) {
    const [west, east] = waterBanks(p.y, fleet.operation);
    assert(fleet.hq.x < west && p.x > east);
    for (const dx of [-.5,.5])
      for (const dy of [-.5,.5]) assert(!inWater(p.x+dx,p.y+dy,fleet.operation));
    const approach = { x: p.x - 5, y: p.y };
    assert(inWater(approach.x, approach.y, fleet.operation, 1));
    fleet.command(fleet.missionUnits("fleet"), approach, null, "attackMove");
    advance(fleet, 85);
  }
  assert.equal(fleet.end, "Channel reopened");
  const rescue = game("airBridge"),
    [island, home] = rescue.operation.locations;
  const helicopter = rescue.missionUnits("rescue")[0];
  assert(rescue.airlift(helicopter, island, "pickup"));
  advance(rescue, 45);
  assert.equal(helicopter.passengers.length, 6);
  assert(rescue.airlift(helicopter, home, "unload"));
  advance(rescue, 45);
  assert.equal(rescue.end, "Squad extracted");
});

test("enemy island garrisons arrive by sea, defend the refinery and leave the haul route open", () => {
  for (const map of ["brokenIsles", "saltmarsh"]) {
    let b = game(map),
      manifest,
      depotId,
      truckLoaded = false,
      delivery = false;
    let defenderShot = false,
      turretShot = false,
      contact;
    for (
      let i = 0;
      i < 5000 && !(delivery && defenderShot && turretShot);
      i++
    ) {
      b.tick(0.1);
      const ship = b.units.find(
        (u) => u.islandFerry && u.mission === "unload" && u.guardDepot,
      );
      if (!manifest && ship) {
        depotId = ship.guardDepot;
        assert(b.hasResearch("enemy", "amphibiousLift"));
        assert(
          ship.passengers.some((u) => ["tank", "lightTank"].includes(u.type)),
        );
        assert(
          ship.passengers.some(
            (u) => u.type === "infantry" || u.type === "gunner",
          ),
        );
        manifest = ship.passengers.map((u) => u.id);
        b = unpackCheckpoint(
          packCheckpoint(b, { camera: { x: 0, y: 0, zoom: 1 }, selection: [] }),
        ).battle;
        assert.deepEqual(
          b.units.find((u) => u.id === ship.id).passengers.map((u) => u.id),
          manifest,
        );
      }
      if (!manifest) continue;
      const depot = b.refineries("enemy").find((d) => d.id === depotId);
      const island = islandRegion(depot, b.operation);
      const guards = b.units.filter(
        (u) => manifest.includes(u.id) && u.guardIsland === island,
      );
      if (!guards.length) continue;
      assert(
        guards.every(
          (u) => !u.raiding && islandRegion(u, b.operation) === island,
        ),
      );
      const dock = b.exitPoint(depot);
      const tower = b.facilities.find(
        (f) =>
          f.team === "enemy" &&
          f.type === "turret" &&
          f.built &&
          islandRegion(f, b.operation) === island &&
          Math.hypot(f.x - depot.x, f.y - depot.y) <= 5,
      );
      assert(tower);
      const truck = b.units.find(
        (u) => u.depot === depot && u.type === "truck",
      );
      if (truck?.cargo) truckLoaded = true;
      else if (
        truckLoaded &&
        truck &&
        Math.hypot(truck.x - dock.x, truck.y - dock.y) < 0.32
      )
        delivery = true;
      if (
        !contact &&
        guards.length === manifest.length &&
        guards.every((u) => Math.hypot(u.x - depot.x, u.y - depot.y) < 5)
      ) {
        contact = b.spawn("heavyTank", dock, "ally");
        b.holdPosition([contact]);
      }
      if (contact) {
        const fired = b.shots.filter(
          (s) => s.tx === contact.x && s.ty === contact.y,
        );
        turretShot ||= fired.some((s) => s.x === tower.x && s.y === tower.y);
        defenderShot ||= fired.some((s) =>
          guards.some((u) => Math.hypot(u.x - s.x, u.y - s.y) < 0.25),
        );
      }
    }
    assert(
      delivery && turretShot && defenderShot,
      map + " guards and turret engage while the island truck delivers",
    );
  }
});

test("the enemy extends completed pylon chains to harvest neutral islands after a checkpoint", () => {
  for (const operation of ["brokenIsles", "saltmarsh"]) {
    let b = game(operation);
    const region = (p) => islandRegion(p, b.operation);
    const home = region(b.enemy),
      playerHome = region(b.hq);
    const isIsland = (p) =>
      region(p) > 0 && region(p) !== home && region(p) !== playerHome;
    const pylons = new Set();
    let targetId,
      truckId,
      cargo,
      unloaded = false;
    for (let step = 0; step < 5000 && !unloaded; step++) {
      const previouslyDelivered =
        cargo && b.stats.enemy[cargo.type + "Delivered"];
      b.tick(0.05);
      for (const pylon of b.facilities.filter(
        (f) => f.type === "pylon" && f.team === "enemy",
      )) {
        if (pylons.has(pylon.id)) continue;
        assert(
          b.inBuildReach(
            pylon.x,
            pylon.y,
            "enemy",
            b.structures.filter((s) => s !== pylon),
          ),
        );
        assert(!pylon.built);
        pylons.add(pylon.id);
      }
      if (!targetId && pylons.size) {
        targetId = b.enemy.islandSiteId;
        assert(isIsland(b.sites.find((s) => s.id === targetId)));
        const save = packCheckpoint(b, {
          camera: { x: 0, y: 0, zoom: 1 },
          selection: [],
        });
        b = unpackCheckpoint(save).battle;
        assert.equal(b.enemy.islandSiteId, targetId);
        assert.equal(
          b.facilities.filter((f) => pylons.has(f.id) && f.remaining > 0)
            .length,
          1,
        );
      }
      const site = b.sites.find((s) => s.id === targetId);
      if (!site || site.team !== "enemy") continue;
      if (site.remaining > 0) {
        assert(
          b.inBuildReach(
            site.x,
            site.y,
            "enemy",
            b.structures.filter((s) => s !== site),
          ),
        );
        assert(
          b.facilities.some(
            (p) =>
              pylons.has(p.id) && p.built && inWater(p.x, p.y, b.operation),
          ),
        );
      }
      const depot = b
        .refineries("enemy")
        .find((d) => region(d) === region(site));
      if (!depot) continue;
      const truck = b.units.find(
        (u) => u.type === "truck" && u.sourceId === depot.id,
      );
      assert(truck && region(truck) === region(site));
      if (truck.job === site && truck.cargo) {
        truckId = truck.id;
        cargo = { type: truck.cargoType, amount: truck.cargo };
      } else if (cargo && truck.id === truckId && !truck.cargo) {
        const dock = b.exitPoint(depot);
        assert(Math.hypot(truck.x - dock.x, truck.y - dock.y) < 0.32);
        assert(
          b.stats.enemy[cargo.type + "Delivered"] >=
            previouslyDelivered + cargo.amount,
        );
        unloaded = true;
      }
    }
    assert(unloaded, operation + " delivers a load from the island");
  }
});

test("each enlarged island is separate buildable land and old 144-tile fog retains world coordinates", () => {
  for (const id of ["brokenIsles", "saltmarsh"]) {
    const b = game(id), old = game(id, 6);
    const regions = b.operation.islands.map(([x,y]) => b.nav.groundRegion({x,y}));
    assert(!regions.includes(null) && new Set(regions).size === regions.length, id);
    for (const [i, [,,rx,ry]] of old.operation.islands.entries()) {
      const [,,nx,ny] = b.operation.islands[i];
      assert(nx*ny >= 1.5*rx*ry, id + " island " + i);
    }
    const raw = JSON.parse(packCheckpoint(old, {camera:{x:0,y:0,zoom:1},selection:[]}));
    raw.mapSize = 144;
    const fog = new Array(144*144).fill("0");
    fog[5*144+3] = "1";
    raw.explored = fog.join("");
    const restored = unpackCheckpoint(JSON.stringify(raw)).battle;
    assert(restored.inSight(-69,-83,restored.explored));
    assert.deepEqual(restored.operation.islands, old.operation.islands);
    assert.equal(restored.sites.length,old.sites.length);
  }
});

test("super units require their domain research and deliver three distinct automatic abilities", () => {
  const b = game("tidewater");
  b.nextDecision = Infinity;
  for (const [unit, factory, tech, lab, metal, oil, time] of [
    ["colossus","factory","advancedChassis","armory",2400,850,80],
    ["leviathan","shipyard","heavyHulls","navalBureau",3000,1200,95],
    ["aegis","helipad","assaultAviation","avionicsLab",1800,950,70],
  ]) {
    b.metal = b.oil = 10000;
    const producer = b.build(plot(b,factory),factory);
    b.updateBuildings(15);
    assert(!b.train(producer,unit));
    const facility = b.build(plot(b,lab),lab);
    b.updateBuildings(15);
    assert(b.startResearch(facility,tech));
    b.updateBuildings(30);
    b.metal = metal;
    b.oil = oil;
    assert(b.train(producer,unit));
    assert.equal(b.metal+b.oil,0);
    b.updateBuildings(time-1);
    assert(!b.units.some(u=>u.type===unit));
    b.updateBuildings(1);
    assert(b.units.some(u=>u.type===unit));
    // Open these plots again for the next independent production check.
    producer.hp = facility.hp = 0;
    b.removeDestroyedStructures();
  }
  const source = {x:-30,y:0};
  b.units = [];
  const titan = b.spawn("colossus",source);
  const foes = [0,2,5].map(y=>b.spawn("heavyTank",{x:-22,y},"enemy"));
  b.fireVolley(titan,foes[0],{enemy:foes});
  assert.deepEqual(foes.map(u=>u.maxHp-u.hp),[180,90,0]);
  const ship = b.spawn("leviathan",source);
  const fleet = [1,2,3,4,5].map(x=>b.spawn("patrolBoat",{x:source.x+x,y:0},"enemy"));
  b.fireVolley(ship,fleet[0],{enemy:fleet});
  assert.deepEqual(fleet.map(u=>u.maxHp-u.hp),[120,120,120,120,0]);
  b.units = [];
  b.spawn("aegis",source);
  const allies = [3,6,9].map(x=>b.spawn("heavyTank",{x:source.x+x,y:0}));
  allies.forEach(u=>u.hp-=200);
  b.tick(0.1);
  assert.deepEqual(allies.map(u=>u.maxHp-u.hp),[50,50,200]);
  b.tick(0.1);
  assert.equal(allies[0].maxHp-allies[0].hp,50);
});

test("sea haulers deliver offshore metal and oil to sea refineries through a checkpoint", () => {
  let b = game("tidewater");
  b.nextDecision = 1e8;
  b.metal = 3000;
  b.oil = 300;
  const mine = b.sites.find(s => s.type === "offshoreMetal");
  const well = b.sites.find(s => s.type === "offshoreOil");
  assert(!b.build(mine, "metal") && !b.build(well, "oil"));
  assert(b.build(mine, mine.type) && b.build(well, well.type));
  const yard = b.build(plot(b, "shipyard"), "shipyard");
  assert(!b.footprint("seaRefinery", b.hq).valid);
  b.updateBuildings(12);
  assert(b.train(yard, "seaHauler"));
  b.updateBuildings(7);
  let boat = b.units.find(u => u.type === "seaHauler");
  advance(b, 4);
  assert.equal(boat.cargo, 0);
  assert(!boat.depot);
  const seaRefinery = b.build(plot(b, "seaRefinery"), "seaRefinery");
  b.updateBuildings(12);
  const truck = b.units.find(u => u.type === "truck");
  assert(!b.assign(truck, mine));
  assert(!b.assign(boat, truck.job));
  assert(b.assign(boat, mine));
  // Isolate the deliveries from the starting land economy.
  b.stopUnits(b.units.filter(u => u.type === "truck"));
  for (let i = 0; i < 800 && !boat.cargo; i++) b.tick(0.1);
  assert.equal(boat.cargo, 85);
  assert.equal(boat.depot, seaRefinery);
  const loaded = unpackCheckpoint(packCheckpoint(b, {camera:{x:0,y:0,zoom:1}, selection:[boat]}));
  b = loaded.battle;
  boat = loaded.selection[0];
  const metal = b.metal;
  for (let i = 0; i < 800 && boat.cargo; i++) b.tick(0.1);
  assert.equal(b.metal, metal + 85);
  const oil = b.oil;
  const rig = b.sites.find(s => s.id === well.id);
  b.command([boat], rig, rig);
  for (let i = 0; i < 2000 && b.oil === oil; i++) b.tick(0.1);
  assert.equal(b.oil, oil + 85);
  for (const id of ["tidewater", "narrows", "saltmarsh", "brokenIsles"]) {
    const map = new Battle(id);
    for (const type of ["offshoreMetal", "offshoreOil"]) {
      const sites = map.sites.filter(s => s.type === type);
      assert.equal(sites.length, 3, id);
      assert(sites.every(s => inWater(s.x, s.y, map.operation, 3)));
    }
  }
  assert(!new Battle("foothold").sites.some(s => TYPES[s.type].offshore));
});

test("all mobile units visit both chosen patrol points repeatedly and haulers retain cargo", () => {
  const b = new Battle("tidewater");
  b.nextDecision = 1e8;
  const first = {x: 12, y: -12}, second = {x: 18, y: -12};
  for (const type of Object.keys(TYPES).filter(type => TYPES[type].trainTime)) {
    b.units = [];
    const unit = b.spawn(type, {x: 8, y: -12});
    if (TYPES[type].loadSize) Object.assign(unit, {cargo: 15, cargoType: "metal"});
    b.command([unit], first, null, "patrol", false, second);
    const headings = [];
    for (let i = 0; i < 600 && headings.length < 3; i++) {
      b.tick(0.05);
      if (headings.at(-1) !== unit.patrol?.returning) headings.push(unit.patrol?.returning);
    }
    assert.deepEqual(headings, [true, false, true], type);
    assert.equal(unit.patrol.from.x, first.x);
    assert.equal(unit.patrol.to.x, second.x);
    if (TYPES[type].loadSize) assert.equal(unit.cargo, 15);
    b.stopUnits([unit]);
    assert.equal(unit.patrol, null);
  }
});

test("attacks on friendly units mark separate encounters and refresh nearby warnings", () => {
  const b = game("tidewater");
  const foe = b.spawn("tank", b.enemy, "enemy");
  const ground = b.spawn("infantry", {x: -5, y: 8});
  const air = b.spawn("helicopter", {x: -4, y: 8});
  const ship = b.spawn("frigate", {x: 20, y: -40});
  b.hit(ground, foe);
  assert.equal(b.attackZones.length, 0);
  b.hit(foe, ground);
  assert.equal(b.alert.label, "Your units are under attack");
  assert.equal(b.attackZones[0].x, ground.x);
  b.time += 2;
  b.hit(foe, air);
  b.hit(foe, ship);
  assert.equal(b.attackZones.length, 2);
  assert.equal(b.attackZones[0].until, 9);
  assert.equal(b.attackZones[1].x, ship.x);
  const raw = packCheckpoint(b, {camera:{x:0,y:0,zoom:1},selection:[]});
  const restored = unpackCheckpoint(raw).battle;
  assert.deepEqual(restored.attackZones, b.attackZones);
  const legacy = JSON.parse(raw);
  delete legacy.attackZones;
  assert.equal(unpackCheckpoint(JSON.stringify(legacy)).battle.attackZones.length, 0);
  b.units = [];
  b.nextDecision = 1e7;
  b.time += 7;
  b.tick(0.05);
  assert.equal(b.alert, null);
  assert.equal(b.attackZones.length, 0);
});

test("Port Meridian puts eight island oil fields behind a single controllable bridge route", () => {
  const b = game("portMeridian"), port = b.operation.port, nav = b.nav;
  assert(b.hq.x < -80 && b.enemy.x > 80 && b.hq.y === b.enemy.y);
  for (const home of [b.hq,b.enemy]) {
    assert.deepEqual(Array.from(b.units.filter(u => u.team === home.team), u => u.type), ["truck"]);
    assert.equal(b.refineries(home.team).length,1);
    assert(b.sites.some(s => s.type === "metal" && s.team === home.team && s.built));
    assert.equal(b.sites.filter(s => s.type === "oil" && Math.hypot(s.x-home.x,s.y-home.y) < 20).length,1);
  }
  assert.equal(b.sites.filter(s => s.type === "oil" && Math.hypot(s.x,s.y+16) < 30).length,8);
  assert.equal(b.sites.filter(s => s.type === "oil" || s.type === "offshoreOil").length,10);
  assert.equal(b.missionMarkers().length,0);
  const west = {type:"tank",x:-34,y:-16}, east = {type:"tank",x:34,y:-16};
  const fields = b.sites.filter(s => s.type === "oil" && s.contested);
  assert.equal(fields.length,8);
  const islandMetal = b.sites.filter(s => s.type === "metal" && islandRegion(s,b.operation) === 1);
  assert.equal(islandMetal.length,2);
  assert(fields.every(s => islandRegion(s,b.operation) === 1 && islandRegion(b.loadingPoint(s),b.operation) === 1));
  for (const s of fields) {
    assert.equal(nav.groundRegion(b.loadingPoint(s)), nav.groundRegion(west));
    assert(b.haulReachable(b.units[0],s));
  }
  const channels = port.spans.map(r => [{type:"destroyer",x:r.x,y:r.y-5},{x:r.x,y:r.y+5}]);
  const [ship,upstream] = channels[0];
  assert(nav.clearSegment(west,east,nav.cost));
  for (const [from,to] of channels) assert(!nav.route(from,to).length);
  assert(!b.bridgeOrder());
  const foot = b.spawn("infantry",{x:port.house.x-3.5,y:port.house.y});
  b.command([foot],{x:port.house.x,y:port.house.y+1.5},null,"move");
  advance(b,3);
  assert.equal(b.bridgeOperator(),"ally");
  const blocker = b.spawn("tank",port.spans[0]);
  for (const span of port.spans) {
    blocker.x = span.x;
    assert(!b.bridgeOrder());
  }
  blocker.x = port.deck.x; // The permanent road on the island can remain occupied.
  assert(b.bridgeOrder());
  assert.notEqual(nav.groundRegion(west),nav.groundRegion(east));
  const island = nav.groundRegion(port.deck);
  assert(island && island !== nav.groundRegion(west) && island !== nav.groundRegion(east));
  assert(!nav.route(west,east).length);
  for (const field of [...fields, ...islandMetal]) {
    assert.equal(nav.groundRegion(b.loadingPoint(field)),island);
    assert(!b.haulReachable(b.units[0],field));
  }
  for (const [from,to] of channels) assert(nav.route(from,to).length);
  const saved = unpackCheckpoint(packCheckpoint(b,{camera:{x:0,y:0,zoom:1},selection:[]})).battle;
  assert(saved.operation.port.eastHouse && saved.hq.bridgeRaised && saved.nav.route(ship,upstream).length);
  b.spawn("gunner",{x:port.eastHouse.x,y:port.eastHouse.y+1.5},"enemy");
  assert.equal(b.bridgeOperator(),"contested");
  assert(!b.bridgeOrder("enemy"));
  foot.x = -45;
  const vessel = b.spawn("destroyer",port.spans[1]);
  assert(!b.bridgeOrder("enemy"));
  vessel.y += 8;
  assert(b.bridgeOrder("enemy"));
  assert(nav.clearSegment(west,east,nav.cost));
  const bankMap = vm.runInContext("riverbankPortMeridian",runtime);
  const banks = new Battle("portMeridian","standard",8,false,bankMap);
  const priorSave = packCheckpoint(banks,{camera:{x:0,y:0,zoom:1},selection:[]});
  assert.equal(JSON.parse(priorSave).meridianCrossing,true);
  const restoredBanks = unpackCheckpoint(priorSave).battle;
  assert.equal(restoredBanks.operation,bankMap);
  for (const layout of [7,8]) {
    const legacy = new Battle("portMeridian","standard",layout,true);
    const restored = unpackCheckpoint(packCheckpoint(legacy,{camera:{x:0,y:0,zoom:1},selection:[]})).battle;
    assert(restored.operation.port.ring);
    assert.equal(restored.enemy.x, layout === 7 ? 40 : 46);
  }
});

test("a Port Meridian hauler crosses the bridge to collect island oil and returns it to the mainland", () => {
  const b = game("portMeridian");
  b.nextDecision = Infinity;
  const truck = b.units.find(u => u.team === "ally" && u.type === "truck");
  const field = b.sites.find(s => s.type === "oil" && s.contested);
  assert(b.build(field,"oil"));
  advance(b,TYPES.oil.buildTime + 1);
  assert(b.assign(truck,field));
  let loadedOnIsland = false;
  for (let i=0; i<4800 && !b.stats.ally.oilDelivered; i++) {
    b.tick(.05);
    loadedOnIsland ||= truck.cargoType === "oil" && truck.cargo > 0 && islandRegion(truck,b.operation) === 1;
  }
  assert(loadedOnIsland && b.stats.ally.oilDelivered > 0);
  assert.equal(islandRegion(truck,b.operation),islandRegion(b.hq,b.operation));
});

test("Breakwater shore batteries hit ships and defeat a lone coastal monitor", () => {
  const b = game("breakwater"), monitor = b.missionUnits("fleet")[0];
  b.units = b.units.filter(u => u === monitor || u.team === "enemy");
  const gun = b.facilities.find(s => s.missionRole === "battery");
  monitor.x = gun.x - 7;
  monitor.y = gun.y;
  b.tick(.05);
  assert(monitor.hp < monitor.maxHp && b.shots.some(s => s.source === "shoreBattery"));
  for (const p of b.operation.locations) {
    b.command([monitor],{x:p.x-5,y:p.y},null,"attackMove");
    advance(b,85);
    if (b.end) break;
  }
  assert.equal(b.end,"Fleet lost");
});

test("Relay Watch sends counterattacks to the relay and resumes their cadence from a checkpoint", () => {
  const b = game("relayWatch"), relay = b.operation.locations[0];
  const tank = b.units.find(u => u.team === "ally" && u.type === "tank");
  const state = b.hq.missionState;
  advance(b,2);
  assert.equal(b.missionUnits("relayAssault").length,0);
  Object.assign(tank,relay);
  advance(b,.1);
  const first = b.missionUnits("relayAssault");
  assert.equal(first.length,2);
  const goalIsRelay = u => u.goal && Math.hypot(u.goal.x-relay.x,u.goal.y-relay.y)<3;
  b.enemyTurn();
  assert(first.every(u => goalIsRelay(u) && !u.raiding));
  tank.x += 50;
  const remaining = state.relayCountdown;
  advance(b,20);
  assert.equal(state.relayCountdown, remaining);
  assert(first.some(u => Math.hypot(u.x-relay.x,u.y-relay.y)<=5));
  const saved = unpackCheckpoint(packCheckpoint(b,{camera:{x:0,y:0,zoom:.2},selection:[]})).battle;
  const s = saved.hq.missionState;
  assert.equal(s.relayWave,1);
  assert.equal(s.relayCountdown,remaining);
  Object.assign(saved.units.find(u=>u.id===tank.id),relay);
  saved.updateMissionRules(remaining-.1);
  assert.equal(s.relayWave,1);
  saved.updateMissionRules(.2);
  assert.equal(s.relayWave,2);
  assert(saved.missionUnits("relayAssault").some(u => u.type==="lightTank" && goalIsRelay(u)));
});

test("resuming a western-bank Breakwater checkpoint moves only its surviving mission pieces", () => {
  const fleet = game("breakwater"), batteries = fleet.facilities.filter(b => b.missionRole === "battery");
  fleet.facilities = fleet.facilities.filter(b => b !== batteries[0]);
  batteries[1].hp = 77;
  for (const b of batteries.slice(1)) { b.x = 1; b.type = "turret"; }
  for (const u of fleet.missionUnits("screen")) { u.x = 9; u.y += 2; }
  const saved = unpackCheckpoint(packCheckpoint(fleet,{camera:{x:0,y:0,zoom:1},selection:[]})).battle;
  assert.equal(saved.missionMarkers().length,2);
  assert.equal(saved.facilities.find(b=>b.id===batteries[1].id).hp,77);
  assert(saved.facilities.every(b=>b.missionRole !== "battery" || b.type === "shoreBattery"));
  for (const p of saved.missionMarkers()) assert(p.x > waterBanks(p.y,saved.operation)[1]);
  for (const u of saved.missionUnits("screen"))
    assert(saved.missionMarkers().some(p=>p.y===u.y && p.x-u.x===6));
});

test("the Cold Start garrison destroys an unrepaired column in combat", () => {
  const battle = game("coldStart");
  const tanks = battle.missionUnits("salvage");
  assert.deepEqual(Array.from(battle.structures.filter(b => b.team === "enemy"), b => b.type), ["enemyHQ"]);
  assert.deepEqual(Array.from(battle.missionUnits("outpostGuard"), u => u.type), ["tankDestroyer", "rocketeer"]);
  battle.command(tanks, battle.enemy, null, "attackMove");
  advance(battle, 250);
  assert.equal(battle.end, "Recovery column lost");
  assert(tanks.every(u => u.hp <= 0));
  assert(battle.enemy.hp > 0);
});

test("fixed-force missions preserve their roster and repair budget through saves", () => {
  const view = {camera:{x:0,y:0,zoom:1},selection:[]};
  const repair = game("coldStart"), tanks = repair.missionUnits("salvage");
  for (const tank of tanks) assert(repair.requestRepair(tank));
  advance(repair, 9);
  assert(repair.metal > 0 && repair.metal < 91);
  const resumed = unpackCheckpoint(packCheckpoint(repair,view)).battle;
  assert(resumed.fixedForces && resumed.homeAnchor.type === "factory");
  assert.equal(resumed.metal,repair.metal);
  advance(resumed,70);
  assert.equal(resumed.hq.missionState.step,3);
  assert.equal(resumed.metal,0);
  const fleet = game("breakwater");
  fleet.missionUnits("fleet")[0].hp = 0;
  fleet.tick(.1);
  const remaining = unpackCheckpoint(packCheckpoint(fleet,view)).battle;
  assert.equal(remaining.sites.length,0);
  assert.equal(remaining.missionUnits("fleet").length,2);
  for (const ship of remaining.missionUnits("fleet")) ship.hp = 0;
  remaining.tick(.1);
  assert.equal(remaining.end,"Fleet lost");
  const old = new Battle("coldStart","standard",7,true);
  const legacy = unpackCheckpoint(packCheckpoint(old,view)).battle;
  assert(!legacy.fixedForces && legacy.homeAnchor === legacy.hq && legacy.sites.length);
});

test("bombs drop vertically over the target and damage eligible enemies within the ground blast", () => {
  const b = new Battle();
  b.units = [];
  b.nextDecision = Infinity;
  const bomber = b.spawn("bomber", {x: -18, y: -20});
  const target = b.spawn("tank", {x: -10, y: -20}, "enemy");
  const victims = [
    b.spawn("rocketeer", {x: -10, y: -17.1}, "enemy"),
    b.spawn("tank", {x: -10, y: -16.5}, "enemy"),
    b.spawn("interceptor", target, "enemy"),
    b.spawn("patrolBoat", target, "enemy"),
    b.spawn("tank", target),
  ];
  const hostiles = [target, ...victims.slice(0, 4)];
  const targets = {ally: [bomber, victims[4]], enemy: hostiles};
  b.command([bomber], target, target);
  for (let i = 0; i < 400 && !b.shots.length; i++) b.flyFighter(bomber, target, targets, 0.05);
  assert.equal(b.shots.length, 1);
  const bomb = b.shots[0];
  assert.equal(bomb.x, bomb.tx);
  assert.equal(bomb.y, bomb.ty);
  assert(Math.hypot(bomb.tx - target.x, bomb.ty - target.y) <= 0.48);
  assert.equal(target.maxHp - target.hp, 110);
  assert.deepEqual(victims.map(o => o.maxHp - o.hp), [66, 0, 0, 0, 0]);
  assert(bomber.passLeft > 0);
});

test("bombers turn for another overhead pass and can bomb a target at the map edge", () => {
  const { left } = vm.runInContext("MAP", runtime);
  for (const x of [-10, left + 1]) {
    const b = new Battle();
    b.units = [];
    b.nextDecision = Infinity;
    const bomber = b.spawn("bomber", {x: x + 6, y: -20});
    const target = b.spawn("heavyTank", {x, y: -20}, "enemy");
    b.command([bomber], target, target);
    let hits = 0;
    for (let i = 0; i < 600 && hits < 2; i++) {
      const oldHp = target.hp;
      b.tick(0.05);
      if (oldHp === target.hp) continue;
      assert(Math.hypot(target.x - bomber.x, target.y - bomber.y) <= 0.57);
      hits++;
    }
    assert.equal(hits, 2);
  }
});

test("construction earns only newly built HP and preserves damage through save and completion", () => {
  const b = game();
  const factory = b.build(plot(b, "factory"), "factory");
  assert.equal(factory.hp, 0);
  b.removeDestroyedStructures();
  assert(b.facilities.includes(factory));
  const tenth = TYPES.factory.buildTime / 10;
  const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-8);
  b.updateBuildings(tenth);
  near(factory.hp, factory.maxHp * .10);
  factory.hp -= factory.maxHp * .05;
  b.updateBuildings(tenth);
  near(factory.hp, factory.maxHp * .15);
  const view = {camera: {x: 0, y: 0, zoom: 1}, selection: [factory]};
  const save = packCheckpoint(b, view);
  const restored = unpackCheckpoint(save);
  const site = restored.selection[0];
  restored.battle.updateBuildings(100);
  near(site.hp, site.maxHp * .95);
  const legacy = JSON.parse(save);
  delete legacy.progressiveConstruction;
  legacy.records.find(o => o.id === factory.id).hp = .95 * factory.maxHp;
  near(unpackCheckpoint(JSON.stringify(legacy)).selection[0].hp, .15 * factory.maxHp);
  factory.hp = 0;
  b.updateBuildings(100);
  b.removeDestroyedStructures();
  assert(!b.facilities.includes(factory));
});

function versusGame(count, map, aiCount = 0) {
  const Match = vm.runInContext("VersusMatch", runtime);
  const m = new Match(count, map, aiCount);
  m.nav = new Navigation(m, generateTerrain(m).things);
  return m;
}
test("Versus commanders expand, deliver resources, and lose only their own bases", () => {
  for (const count of [2, 3, 4]) {
    const m = versusGame(count, "fourCorners");
    for (let seat = 0; seat < count; seat++)
      m.forSeat(seat, () => {
        const well = m.sites.find((s) => s.type === "oil" && m.spotted(s) && m.canPlace(s, "oil"));
        assert(well && m.build(well, "oil"));
        assert.equal(well.hp, 0);
        assert.equal(well.seat, seat);
        assert.equal(m.metal, 260);
        assert(!m.spotted(m.enemy));
        assert(
          !m.train(
            m.facilities.filter((b) => b.type === "factory" && b.team === "enemy"),
            "truck",
          ),
        );
      });
    advance(m, 15);
    for (let seat = 0; seat < count; seat++)
      m.forSeat(seat, () => {
        const truck = m.units.find((o) => o.type === "truck" && o.seat === seat);
        assert(
          !m.assign(
            truck,
            m.sites.find((o) => o.built && o.seat !== seat),
          ),
        );
        assert(
          m.assign(
            truck,
            m.sites.find((o) => o.type === "oil" && o.seat === seat),
          ),
        );
        assert(m.stats.ally.metalDelivered > 0);
      });
    advance(m, 25);
    for (const p of m.players)
      assert(p.counters.oilDelivered > 0 && p.oil === 100 + p.counters.oilDelivered);
    m.players[0].hq.hp = 0;
    m.tick(0.05);
    assert(!m.players[0].alive && !m.units.some((u) => u.seat === 0));
    assert(m.sites.every((s) => s.seat !== 0));
    for (let seat = 2; seat < count; seat++) m.eliminate(seat);
    assert(m.finished && m.players[1].alive);
  }
});

test("Versus uses private research, queues, naval aircraft, rally and shared battle orders", () => {
  const m = versusGame(4, "crownSound");
  const owner = 2;
  m.forSeat(owner, () => {
    m.metal = m.oil = 20000;
    const build = (type) => {
      for (let x = m.hq.x - 15; x <= m.hq.x + 15; x++)
        for (let y = m.hq.y - 15; y <= m.hq.y + 15; y++) {
          const b = m.build({ x, y }, type);
          if (b) return b;
        }
      assert.fail("Could not build " + type);
    };
    const pad = build("helipad"),
      lab = build("avionicsLab"),
      dock = build("shipyard"),
      bureau = build("navalBureau");
    m.updateBuildings(30, "ally");
    assert(m.startResearch(lab, "assaultAviation"));
    assert(m.startResearch(bureau, "carrierAviation"));
    assert(!m.train(dock, "carrier"));
    m.updateBuildings(100, "ally");
    assert(m.train(pad, "aegis"));
    assert(m.train(dock, "carrier"));
    assert(m.setRally(pad, { x: pad.x + 3, y: pad.y + 3 }));
    m.updateBuildings(100, "ally");
    const carrier = m.units.find((u) => u.type === "carrier");
    assert.equal(carrier.seat, owner);
    assert(carrier.passengers.every((u) => u.seat === owner));
    assert(m.units.some((u) => u.type === "aegis" && u.seat === owner));
    const tank = m.spawn("tank", m.hq);
    m.command([tank], { x: tank.x + 3, y: tank.y }, null, "patrol", false, {
      x: tank.x,
      y: tank.y + 4,
    });
    assert(tank.patrol?.from && tank.patrol?.to);
    m.command([tank], { x: tank.x + 6, y: tank.y }, null, "attackMove");
    assert.equal(tank.movement, "attackMove");
  });
  assert(!m.hasResearch("ally", "assaultAviation"));
  assert(
    !m.train(
      m.facilities.find((b) => b.type === "helipad" && b.seat === 0),
      "aegis",
    ),
  );
  const carrier = m.units.find((u) => u.type === "carrier");
  assert(carrier.passengers.every((u) => u.team === "enemy"));
  assert(!m.spotted(carrier));
});

test("Versus advances identically from different viewers and supports every skirmish map", () => {
  const { VERSUS_MAPS, VersusMatch } = vm.runInContext("({VERSUS_MAPS,VersusMatch})", runtime);
  assert.equal(Object.keys(VERSUS_MAPS).length, 12);
  for (const id of Object.keys(VERSUS_MAPS)) {
    const limit = VERSUS_MAPS[id].maxPlayers;
    if (limit === 2) assert.throws(() => new VersusMatch(3, id), /Too many commanders/);
    const m = new VersusMatch(limit, id, limit - 1);
    for (const [seat] of m.players.entries())
      assert.deepEqual(Array.from(m.structures.filter(b => b.seat === seat && b.built), b => b.type).sort(),
        ["hq", "metal", "refinery"], id + " seat " + seat);
    assert.equal(m.units.length, limit);
    assert(m.units.every(u => u.type === "truck" && u.job.built && u.depot.built && u.seat === u.job.seat));
    assert.equal(m.players.length, limit);
    for (const p of m.players) assert(!inWater(p.hq.x, p.hq.y, m.operation));
  }
  const a = versusGame(3, "fourCorners"),
    b = versusGame(3, "fourCorners");
  b.switchSeat(2);
  for (const m of [a, b]) {
    const point = m.players[1].hq;
    m.forSeat(2, () => {
      const attacker = m.spawn("heavyTank", { x: point.x + 2, y: point.y + 2 });
      m.command([attacker], point, point);
    });
    advance(m, 8);
    m.switchSeat(0);
  }
  const state = (m) =>
    JSON.stringify([
      m.players.map((p) => [p.metal, p.oil, p.hq.hp, p.counters]),
      m.units.map((u) => [u.id, u.seat, u.type, u.x, u.y, u.hp]),
      m.players.map((p) => p.explored.join("")),
    ]);
  assert.equal(state(a), state(b));
  assert(a.players[1].hq.hp < TYPES.hq.hp || a.units.some((u) => u.seat === 1 && u.hp < u.maxHp));
});

test("dedicated Versus arenas keep every camp supplied and expose their distinct approaches", () => {
  const onMesa = vm.runInContext("onMesa", runtime);
  for (const count of [2, 3, 4]) {
    for (const map of ["faultGates", "crownSound", "oilNarrows"]) {
      const m = versusGame(count, map), naval = map === "crownSound";
      assert.equal(m.operation.deposits.length, count * (naval ? 8 : map === "oilNarrows" ? 7 : 6));
      for (const site of m.sites) {
        assert.equal(inWater(site.x,site.y,m.operation), !!TYPES[site.type].offshore, map);
        assert(!onMesa(site.x,site.y,m.operation), map);
      }
      for (const [seat,player] of m.players.entries()) {
        m.switchSeat(seat);
        const truck = m.units.find(u => u.type === "truck" && u.seat === seat);
        assert(m.nav.route(truck,{x:truck.job.x+1.55,y:truck.job.y+0.55}).length, map);
        const other = m.players[(seat+1)%count].hq;
        assert(Math.hypot(other.x-player.hq.x,other.y-player.hq.y)>108, map);
        const scout = m.spawn("scoutCar", truck);
        assert.equal(m.nav.route(scout,other).length>0,!naval,map);
        if (naval) {
          let yard;
          for (let dx=-13;dx<=15 && !yard;dx++)
            for (let dy=7;dy<=18 && !yard;dy++)
              yard=m.build({x:player.hq.x+dx,y:player.hq.y+dy},"shipyard");
          assert(yard, map + " starting shore " + seat);
          const boat = {type:"landingShip",...m.exitPoint(yard,"landingShip")};
          assert(m.nav.route(boat,{x:28,y:-16}).length, map + " central landing");
        }
      }
    }
  }
});

test("AI commanders spend, harvest and attack in sync independently of the human viewer", () => {
  const a = versusGame(4, "faultGates", 2), b = versusGame(4, "faultGates", 2);
  b.switchSeat(1);
  for (const match of [a,b]) {
    advance(match,100);
    match.switchSeat(0);
    for (const [seat,player] of match.players.entries()) {
      assert.equal(!!player.ai,seat >= 2);
      if (!player.ai) {
        assert.equal(player.counters.produced,0);
        assert.equal(player.oil,100);
        continue;
      }
      assert(player.counters.metalDelivered > 0 && player.counters.oilDelivered > 0);
      for (const type of ["barracks", "factory", "helipad"])
        assert.equal(match.facilities.filter(b => b.seat === seat && b.type === type && b.built).length, 1);
      assert(player.counters.produced >= 3);
      assert(match.units.some(u => u.seat === seat && TYPES[u.type].damage && u.movement === "attackMove"));
    }
  }
  assert.equal(JSON.stringify(a.players),JSON.stringify(b.players));
  assert.deepEqual(a.units.map(u=>[u.id,u.x,u.y,u.seat]),b.units.map(u=>[u.id,u.x,u.y,u.seat]));
  a.eliminate(3);
  const decisions = a.players[3].ai.nextDecision;
  advance(a,5);
  assert.equal(a.players[3].ai.nextDecision,decisions);
});

test("Crown Sound AI builds from its own shore and sends aircraft across the sound", () => {
  const m = versusGame(2,"crownSound",1);
  advance(m,100);
  assert(m.facilities.some(f=>f.seat===1 && f.type==="shipyard" && f.built));
  assert(m.units.some(u=>u.seat===1 && u.type==="patrolBoat"));
  assert(m.units.some(u=>u.seat===1 && u.type==="helicopter" && distanceFromHome(u)>20));
  function distanceFromHome(u) { return Math.hypot(u.x-m.players[1].hq.x,u.y-m.players[1].hq.y); }
});

test("fresh resource surveys provide usable loading bays and preserve previous checkpoints", () => {
  const ids = vm.runInContext("Object.keys(OPERATIONS).filter(id => !OPERATIONS[id].fixedForces)", runtime);
  for (const id of ids) {
    const b = game(id), old = new Battle(id,"standard",8);
    const added = b.sites.slice(old.sites.length);
    assert.equal(added.length, id === "portMeridian" ? 14 : b.operation.scenario ? 8 : 12, id);
    for (const site of added) {
      const bay = b.loadingPoint(site);
      assert(site.contested && site.team === "neutral");
      assert(b.nav.cost[b.nav.cell(site)] && b.nav.cost[b.nav.cell(bay)], id + " loading bay");
      if (id === "portMeridian") {
        const truck = b.units.find(u=>u.type==="truck" && (u.x<0)===(site.x<0));
        assert(b.nav.route(truck,bay).length);
      }
    }
    const save = packCheckpoint(old,{camera:{x:0,y:0,zoom:1},selection:[]});
    assert.deepEqual(unpackCheckpoint(save).battle.sites.map(s=>[s.type,s.x,s.y]),old.sites.map(s=>[s.type,s.x,s.y]));
  }
});

test("Port Meridian haulers can deliver from the new metal expansion on either bank", () => {
  const b = game("portMeridian");
  b.nextDecision = Infinity;
  for (const team of ["ally","enemy"]) {
    const x = team === "ally" ? -65 : 65;
    const field = b.sites.find(s => s.type === "metal" && s.x === x && s.y === -5);
    assert(b.build(field,"metal",team));
    b.updateBuildings(10,team);
    const truck = b.units.find(u => u.team === team && u.type === "truck");
    assert(b.assign(truck,field));
    let loaded = false;
    for (let i=0; i<2400; i++) {
      b.tick(0.05);
      loaded ||= truck.job === field && truck.cargo > 0;
      if (loaded && !truck.cargo) break;
    }
    assert(loaded && !truck.cargo && b.stats[team].metalDelivered > 0,team);
  }
});

test("factions restrict construction, train both specialists and survive checkpoints", () => {
  for (const [id, building] of [["ironclad","bastion"], ["farwatch","observatory"], ["guild","forge"]]) {
    const b = game();
    b.hq.faction = id;
    b.metal = b.oil = 1000;
    const point = plot(b, building);
    for (const other of ["bastion","observatory","forge"])
      if (other !== building) assert.equal(b.build(point, other), null);
    if (id !== "farwatch") assert.equal(b.build(point, "siegeBattery"), null);
    const producer = b.build(point, building);
    b.updateBuildings(15);
    for (const type of TYPES[building].produces) assert(b.train(producer, type));
    const saved = unpackCheckpoint(packCheckpoint(b, {
      camera: {x: 0, y: 0, zoom: 1}, selection: [producer],
    }));
    assert.equal(saved.battle.hq.faction, id);
    const lab = saved.selection[0], battle = saved.battle;
    const patient = battle.spawn("tank", lab);
    patient.hp -= 50;
    const time = lab.queue[0].left;
    battle.updateBuildings(2);
    assert.equal(time, TYPES[lab.queue[0].type].trainTime);
    assert.equal(lab.queue[0].left, time - 2);
    assert.equal(patient.maxHp - patient.hp, id === "ironclad" ? 30 : 50);
    if (id === "farwatch") {
      const target = battle.spawn("tank", {x: lab.x + 7, y: lab.y}, "enemy");
      battle.units = [target];
      battle.tick(0.05);
      assert.equal(target.hp, target.maxHp);
      assert.equal(lab.x, producer.x);
    }
    battle.updateBuildings(20);
    battle.updateBuildings(20);
    for (const type of TYPES[building].produces) assert(battle.units.some(u => u.type === type));
  }
});

test("faction designs control unit health, range, production and refunds independently", () => {
  const b = versusGame(3, "fourCorners");
  const [iron, far, guild] = b.players;
  const tank = b.spawn("tank", iron.hq);
  const scout = b.forSeat(1, () => b.spawn("scoutCar", far.hq));
  b.hit(scout, tank, 1, scout, 100);
  assert.equal(tank.maxHp - tank.hp, 96);
  b.hit(scout, guild.hq, 1, scout, 100);
  assert.equal(guild.hq.maxHp - guild.hq.hp, 100);
  assert.equal(iron.hq.faction, "ironclad");
  assert.equal(far.hq.faction, "farwatch");
  b.forSeat(2, () => {
    for (const producer of ["factory", "helipad", "shipyard", "barracks"]) {
      for (const type of TYPES[producer].produces) {
        const models = b.players.map((_, seat) => b.forSeat(seat, () => b.rosterStats(type)));
        const [heavy, siege, swarm] = models;
        assert(heavy.hp > siege.hp && siege.hp > swarm.hp, type);
        assert(heavy.cost[0] > siege.cost[0] && siege.cost[0] > swarm.cost[0], type);
        assert(swarm.trainTime < siege.trainTime && siege.trainTime < heavy.trainTime, type);
      }
    }
    assert.equal(b.rosterStats("tank").hp, 155);
    assert.equal(b.spawn("tank", guild.hq).hp, 155);
    assert.equal(tank.maxHp, 430);
    assert.equal(b.forSeat(1, () => b.rosterStats("siegeGun").range), 10);
    const barracks = {...b.make("barracks", b.hq), built: true, queue: []};
    b.facilities.push(barracks);
    const metal = b.metal;
    assert(b.train(barracks, "infantry"));
    b.cancelProduction(barracks, barracks.queue[0]);
    assert.equal(b.metal, metal);
    b.facilities.push({...b.make("forge", b.hq), built: true, queue: []});
    const lab = {...b.make("armory", b.hq), built: true, queue: [], project: {left: 20}};
    b.facilities.push(lab);
    b.updateBuildings(4, "ally");
    assert.equal(lab.project.left, 15);
  });
});

test("Farwatch tanks prioritize structures and fire beyond standard tank reach", () => {
  const b = new Battle();
  b.hq.faction = "farwatch";
  const tank = b.spawn("tank", {x: 0, y: 0});
  const enemy = b.spawn("tank", {x: 4, y: 0}, "enemy");
  const factory = b.make("factory", {x: 8.5, y: 0}, "enemy");
  factory.built = true;
  b.fight(tank, {enemy: [enemy, factory], ally: [tank]}, 0.05);
  assert.equal(factory.maxHp - factory.hp, 48);
  assert.equal(enemy.hp, enemy.maxHp);
  assert.equal(tank.x, 0);
});

test("Farwatch can build and fire a siege battery without a producer", () => {
  const b = game();
  b.hq.faction = "farwatch";
  const battery = b.build(plot(b, "siegeBattery"), "siegeBattery");
  const target = b.spawn("tank", {x: battery.x + 12, y: battery.y}, "enemy");
  b.units = [target];
  b.tick(0.05);
  assert.equal(target.hp, target.maxHp);
  b.updateBuildings(14);
  b.oil = b.metal = 1000;
  assert(!b.train(battery, "kite"));
  assert(!b.train(battery, "outrider"));
  b.tick(0.05);
  assert.equal(target.maxHp - target.hp, 34);
  battery.cool = 0;
  battery.engagement = null;
  const factory = b.make("factory", {x: battery.x + 13, y: battery.y}, "enemy");
  factory.built = true;
  b.fight(battery, {enemy: [factory], ally: []}, 0.05);
  assert.equal(factory.maxHp - factory.hp, 80);
  assert.equal(battery.cool, 4);
  assert.equal(TYPES.observatory.damage, undefined);
  assert.equal(TYPES.siegeBattery.produces, undefined);
});

test("Ironclad braces, deploys limited paid repairs and packs up on movement", () => {
  const b = new Battle();
  b.hq.faction = "ironclad";
  b.units = [];
  const tank = b.spawn("tank", {x:0,y:0});
  const attacker = b.spawn("infantry", {x:8,y:0}, "enemy");
  b.holdPosition([tank]);
  b.hit(attacker,tank,1,attacker,20);
  assert.equal(tank.maxHp-tank.hp,13);
  b.command([tank],{x:1,y:0},null,"move");
  b.hit(attacker,tank,1,attacker,20);
  assert.equal(tank.maxHp-tank.hp,29);
  const crawler = b.spawn("recoveryCrawler",{x:4,y:0});
  b.holdPosition([crawler]);
  for (let i=0;i<3;i++) b.spawn("tank",{x:3,y:i+1}).hp -= 30;
  b.metal = 2;
  b.tick(0.05);
  assert.equal(b.metal,0);
});

test("Farwatch artillery deploys and spotter marks expire after six seconds", () => {
  const b = new Battle();
  b.hq.faction = "farwatch";
  const gun = b.spawn("siegeGun",{x:0,y:0});
  const target = b.spawn("tank",{x:13,y:0},"enemy");
  const targets = {ally:[gun],enemy:[target]};
  b.fight(gun,targets,0.05);
  assert.equal(target.hp,target.maxHp);
  b.holdPosition([gun]);
  b.hit(b.spawn("scoutCar",gun),target);
  let hp = target.hp;
  b.fight(gun,targets,0.05);
  assert.equal(hp-target.hp,26);
  b.time += 6;
  hp = target.hp;
  b.hit(gun,target);
  assert.equal(hp-target.hp,19);
  b.stopUnits([gun]);
  gun.cool=0;
  b.fight(gun,targets,0.05);
  assert.equal(hp-target.hp,19);
});

test("Guild batches charge once, refund properly, repeat and activate swarm fire", () => {
  const b = new Battle();
  b.hq.faction = "guild";
  const lab = {...b.make("barracks",b.hq),built:true,queue:[]};
  b.facilities.push(lab);
  b.metal=500;
  assert(b.trainBatch(lab));
  assert.equal(b.metal,437);
  b.cancelProduction(lab,lab.queue[0]);
  assert.equal(b.metal,500);
  lab.reinforce=true;
  b.updateBuildings(5);
  b.updateBuildings(5);
  assert.equal(b.stats.ally.produced,6);
  const squad = b.units.filter(u=>u.type==="infantry");
  assert.equal(squad.length,6);
  b.fireVolley(squad[0],b.enemy,{ally:squad,enemy:[b.enemy]});
  assert.equal(squad[0].cool,b.rosterStats("infantry").reload*0.8);
  const rover = b.spawn("arcRover",b.hq);
  const tank = b.spawn("tank",b.hq,"enemy");
  const balance=b.metal;
  b.hit(rover,tank,1,rover,1000);
  assert.equal(b.metal,balance+36);
  b.hq.faction="ironclad";
  assert(!b.trainBatch(lab));
});

test("faction research is private and only braced Ironclad armor gets entrenchment", () => {
  const m = versusGame(3, "fourCorners");
  const projects = ["entrenchment","tracking","recycling"];
  for (const [seat,project] of projects.entries()) m.forSeat(seat, () => {
    const lab = {...m.make("armory",m.hq),built:true,queue:[]};
    m.facilities.push(lab);
    assert(!m.startResearch(lab,projects[(seat+1)%3]));
    assert(m.startResearch(lab,project));
    m.updateBuildings(20,"ally");
    assert(m.hasResearch("ally",project));
    const tank = m.spawn("tank",m.hq);
    assert.equal(m.researchBonus(tank,"protection"),0);
    m.holdPosition([tank]);
    assert.equal(m.researchBonus(tank,"protection"),seat === 0 ? 2 : 0);
  });
});

test("Guild reinforcement queue survives reload and cancellation stops repeating", () => {
  const b = game();
  b.hq.faction = "guild";
  const building = b.build(plot(b,"barracks"),"barracks");
  b.updateBuildings(10);
  building.reinforce = true;
  b.updateBuildings(1);
  const {battle,selection:[saved]} = unpackCheckpoint(packCheckpoint(b, {
    camera:{x:0,y:0,zoom:1},selection:[building]
  }));
  assert(saved.reinforce && saved.queue[0].batch);
  battle.updateBuildings(4);
  assert.equal(battle.units.filter(u=>u.type==="infantry").length,3);
  battle.updateBuildings(1);
  assert.equal(battle.cancelProduction(saved,saved.queue[0]).metal,50);
  battle.updateBuildings(1);
  assert.equal(saved.queue.length,0);
});
