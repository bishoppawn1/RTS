const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const runtime = vm.createContext({});
for (const name of ["maps", "sim", "art", "world"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8"), runtime);
const { Field, Battle } = vm.runInContext("({ Field, Battle })", runtime);

test("movement animation uses distance, holds when paused and ignores teleports", () => {
  const field = Object.create(Field.prototype);
  field.sim = { time: 0 };
  field.motion = new WeakMap();
  const unit = { x: 2, y: 1, goal: { x: 7, y: 1 } };
  assert.equal(field.movement(unit).moving, false);
  field.sim.time += 0.05;
  unit.x += 0.125;
  assert.equal(field.movement(unit).moving, true);
  assert.equal(field.movement(unit).distance, 0.125);
  field.sim.time += 0.05;
  assert.equal(field.movement(unit).moving, false);
  unit.x += 20;
  field.sim.time += 0.05;
  assert.equal(field.movement(unit).distance, 0.125);
  assert.equal(field.movement(unit).moving, false);
});

test("a lethal shot retains the target type for the destruction effect", () => {
  const b = new Battle("foothold");
  const tank = b.spawn("tank", { x: 2, y: 2 });
  b.hit(tank, b.enemy);
  assert.equal(b.shots.at(-1).destroyed, undefined);
  b.enemy.hp = 1;
  b.hit(tank, b.enemy);
  assert.equal(b.shots.at(-1).destroyed, "enemyHQ");
});

test("damage stages follow HP and skip foundations and bare deposits", () => {
  const level = vm.runInContext("damageLevel", runtime);
  const building = { maxHp: 100 };
  for (const [hp, expected] of [[100, 0], [80, 1], [51, 1], [50, 2], [25, 3], [90, 0]])
    assert.equal(level({ ...building, hp }), expected);
  assert.equal(level({ ...building, hp: 10, remaining: 7 }), 0);
  assert.equal(level({ ...building, hp: 10, built: false }), 0);
});

test("impact smoke is bounded, respects visibility and clears on battle change", () => {
  const field = Object.create(Field.prototype);
  const shot = { source: "tank", x: 1, y: 1, tx: 4, ty: 2, duration: 0.32, life: 0.32 };
  field.sim = { time: 0, shots: [shot], inSight: () => false };
  const p = { scale: 40, screen: () => [0, 0],
    c: { beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} } };
  field.drawCombat(p);
  assert.equal(field.bursts.length, 0);
  field.sim.inSight = () => true;
  field.drawCombat(p);
  field.drawCombat(p);
  assert.equal(field.bursts.length, 1);
  assert.ok(field.bursts[0].start > 0);
  field.sim.shots = Array.from({ length: 150 }, () => ({ ...shot }));
  field.drawCombat(p);
  assert.equal(field.bursts.length, 96);
  field.sim = { time: 0, shots: [] };
  field.drawCombat(p);
  assert.equal(field.bursts.length, 0);
});
