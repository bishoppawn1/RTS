"use strict";
function clearLand(x, y, b, clearings) {
  if (
    (b.operation.port && portRightOfWay(x,y,b.operation.port)) ||
    onMesa(x, y, b.operation) ||
    inWater(x, y, b.operation, -0.38) ||
    [...BUILD_ZONES, ...FORWARD_ZONES, ...ENEMY_ZONES].some(
      ([left, top, right, bottom]) =>
        x > left - 0.65 && x < right + 1 && y > top - 0.65 && y < bottom + 0.65,
    ) ||
    clearings.some(
      (o) =>
        Math.hypot(x - o.x, y - o.y) < (o.type?.includes("hq") ? 3.4 : 2.45),
    )
  )
    return false;
  return !b.operation.roads.some((path) =>
    path.slice(1).some((end, i) => segmentDistance(x, y, path[i], end) < 0.75),
  );
}
const COMMANDER_COLORS = ["#94e8be", "#ffac80", "#83c9ff", "#eab0ef"];

function generateTerrain(b) {
  const additions = b.layout >= 3 ? [...(b.operation.nearbyFields || nearbyFields[b.operationId])] : [];
  if (b.layout >= 6) additions.push(...(b.operation.spareFields || expansionFields[b.operationId]));
  if (b.layout >= 9) for (const [,x,y] of b.operation.expansionSurvey || []) additions.push([x,y]);
  // Carve new loading bays after generating the established seeded terrain.
  const original = b.structures.filter(o => !additions.some(([x, y]) => o.x === x && o.y === y));
  const clearings = [...original, { x: 2, y: 2 }];
  if (b.operation.scenario) clearings.push(...b.operation.locations, ...b.units);
  if (b.layout >= 6) clearings.push({ x: -9, y: 3.4 }, { x: -10, y: -9 });
  // Preserve the seeded scenery around the two coastal bases across checkpoints.
  if (b.operation.coastal)
    for (const y of [-0.5, -42.8]) clearings.push({ x: shore(y) - 0.25, y });

  // Give the expansion its own random stream to preserve the original obstacle layout.
  const outerRandom = random(b.operation.seed + PREVIOUS_MAP.size);
  const frontierRandom = random(b.operation.seed + CAMPAIGN_MAP.size);
  const distantRandom = random(b.operation.seed + MAP.size);
  const r = random(b.operation.seed),
    things = [],
    tufts = [],
    ground = [],
    water = [],
    marks = [];
  // Keep the legacy terrain samples in the seed sequence so scenery and routes
  // stay identical for existing maps and checkpoints.
  // Each square includes both endpoints and a six-tile margin on every side.
  let sampled = 0;
  for (const [bounds, sample] of [
    [ORIGINAL_MAP, r],
    [PREVIOUS_MAP, outerRandom],
    [CAMPAIGN_MAP, frontierRandom],
    [MAP, distantRandom],
  ]) {
    const total = (bounds.size + 13) ** 2;
    for (let i = sampled; i < total; i++) sample();
    sampled = total;
  }
  for (let i = 0; i < 31000; i++) {
    let x = r() * (MAP.size + 10) + MAP.left - 5,
      y = r() * (MAP.size + 10) + MAP.top - 5;
    let c = r();
    ground.push([
      x,
      y,
      r() * 0.14 + 0.025,
      r() * 0.08 + 0.017,
      c > 0.52 ? "rgba(224,218,164,.27)" : "rgba(80,95,68,.19)",
    ]);
    if (c > 0.69)
      tufts.push([x, y, 0.04 + r() * 0.12, c > 0.87 ? "#c3c095" : "#939b74"]);
  }
  for (let i = 0; i < (b.operation.coastal ? 3000 : 1100); i++) {
    let y = r() * (MAP.size + 10) + MAP.top - 5;
    const [left, right] = waterBanks(y, b.operation);
    water.push([
      left + 0.16 + r() * (right - left - 0.32),
      y,
      0.04 + r() * 0.34,
    ]);
  }
  for (const path of b.operation.roads)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        e = path[i],
        len = Math.hypot(a[0] - e[0], a[1] - e[1]);
      const sample = b.operation.frontierRoads.includes(path) ? frontierRandom :
        b.operation.outerRoads.includes(path) ? outerRandom : r;
      for (let n = 0; n < len * 42; n++) {
        let t = sample(),
          d = sample() - 0.5;
        marks.push([
          a[0] + (e[0] - a[0]) * t - ((e[1] - a[1]) / len) * d * 0.82,
          a[1] + (e[1] - a[1]) * t + ((e[0] - a[0]) / len) * d * 0.82,
          sample() * 0.08 + 0.02,
        ]);
      }
    }
  const groves = b.operation.groves || [
    [-26, -33, 4],
    [-8, -28, 3],
    [8, -35, 3],
    [-18, -41, 3],
    [-27, -12, 4],
    [-31, 5, 3],
    [20, -17, 4],
    [3, -50, 3],
    [-7.6, -3.9, 3.9],
    [-10, -7.7, 3.2],
    [-5.8, 7.2, 3.2],
    [4.7, 8.6, 2.1],
    [4.9, -8.2, 2.3],
    [9, -3.4, 2.5],
    [3.5, -12.5, 2.4],
    [-11, 1, 2.7],
    [8.6, 5.6, 1.4],
    [-12, 10, 3.3],
    [-8, -17, 3.1],
    [16, 0, 3],
    [0.7, -17, 2.4],
  ];
  for (const [cx, cy, radius] of groves)
    for (let i = 0; i < radius * 12; i++) {
      let a = r() * 6.28,
        d = Math.sqrt(r()) * radius,
        x = cx + Math.cos(a) * d,
        y = cy + Math.sin(a) * d;
      if (clearLand(x, y, b, clearings))
        things.push({
          type: "pine",
          x,
          y,
          h: 1.05 + r() * 1.65,
          k: Math.floor(r() * 80),
        });
    }
  for (let i = 0; i < 105; i++) {
    let cx = r() * ORIGINAL_MAP.size + ORIGINAL_MAP.left,
      cy = r() * ORIGINAL_MAP.size + ORIGINAL_MAP.top;
    for (let j = 0; j < 3 + r() * 4; j++) {
      let x = cx + (r() - 0.5) * 1.7,
        y = cy + (r() - 0.5) * 1.5;
      if (clearLand(x, y, b, clearings))
        things.push({
          type: "rock",
          x,
          y,
          h: r() * 0.31 + 0.09,
          k: Math.floor(r() * 50),
        });
    }
  }
  const ledges = [
    [-4, -6.8, 2.8],
    [-4.3, 6.7, 2.1],
    [6.7, -5.6, 2.5],
    [7.6, 5, 1.7],
    [-9, -10, 2.6],
    [-10, 5.8, 1.8],
  ];
  for (const [x, y, len] of ledges)
    for (let i = 0; i < len * 6; i++) {
      let xx = x + (r() - 0.5) * len,
        yy = y + (r() - 0.5) * len * 0.7;
      if (clearLand(xx, yy, b, clearings))
        things.push({
          type: "rock",
          x: xx,
          y: yy,
          h: 0.28 + r() * 0.68,
          k: Math.floor(r() * 60),
        });
    }
  for (let i = 0; i < 60; i++) {
    let y = r() * ORIGINAL_MAP.size + ORIGINAL_MAP.top,
      banks = waterBanks(y, b.operation),
      x = b.operation.coastal
        ? banks[0] - 0.28 + r() * 0.5
        : banks[r() < 0.5 ? 0 : 1] + (r() - 0.5) * 0.31;
    if (!b.operation.ocean && !b.operation.lakes && !b.operation.mesas) things.push({ type: "rock", x, y, h: 0.11 + r() * 0.35, k: i });
  }
  for (let i = 0; i < 5; i++)
    things.push({ type: "fence", x: -3.38 + i * 0.66, y: -0.35 });
  for (let i = 0; i < 4; i++)
    things.push({ type: "fence", x: -1.15 + i * 0.66, y: -6.62 });
  for (const [cx, cy] of [[-51, -11], [-43, -29], [-14, -65], [7, -60],
    [46, -42], [49, -5], [38, 31], [-21, 33]]) {
    for (let i = 0; i < 48; i++) {
      const x = cx + (outerRandom() - 0.5) * 8, y = cy + (outerRandom() - 0.5) * 6;
      if (clearLand(x, y, b, clearings)) things.push({
        type: "pine", x, y, h: 1.1 + outerRandom() * 1.5, k: i,
      });
    }
  }
  for (const [i, road] of b.operation.frontierRoads.entries()) {
    const [x, y] = road.at(-1);
    for (let n = 0; n < 95; n++) {
      const xx = x + 8 * (frontierRandom() - 0.5) + (i === 1 ? -3 : 4);
      const yy = y + (frontierRandom() - 0.5) * 12;
      if (clearLand(xx, yy, b, clearings)) things.push({
        type: i === 1 ? "rock" : "pine", x: xx, y: yy,
        h: i === 1 ? 0.25 + frontierRandom() * 0.65 : 1.2 + frontierRandom(), k: n,
      });
    }
  }
  for (const [a, bEnd] of b.operation.ridges || []) {
    const n = Math.ceil(Math.hypot(bEnd[0] - a[0], bEnd[1] - a[1]) * 3);
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((bEnd[0] - a[0]) * i) / n + frontierRandom() - 0.5;
      const y = a[1] + ((bEnd[1] - a[1]) * i) / n + frontierRandom() - 0.5;
      if (clearLand(x, y, b, clearings))
        things.push({
          type: "rock",
          x,
          y,
          h: 0.7 + frontierRandom() * 1.1,
          k: i,
        });
    }
  }
  if (b.operation.lakes || b.operation.mesas) {
    for (const o of things)
      if (o.type === "pine") {
        o.type = "rock";
        o.h *= 0.38;
      }
  }
  const scenery = things.filter(o => {
    // Keep the western construction plots clear after moving the spare ore and oil.
    if (b.layout >= 6 && o.x >= -13 && o.x <= -5 && o.y >= -11 && o.y <= 5) return false;
    return !additions.some(([x, y]) =>
      Math.hypot(o.x - x, o.y - y) < 2.6 || Math.hypot(o.x - x - 1.55, o.y - y - 0.55) < 1.5);
  });
  if (b.operation.port) {
    const port = b.operation.port;
    if (port.eastHouse) scenery.push({...port.eastHouse,type:"bridgeHouse"});
    scenery.push(...port.warehouses.map(r => ({...r,type:"warehouse"})), {...port.house,type:"bridgeHouse"});
  }
  const reeds = [];
  if (b.operation.reeds) {
    const sample = random(b.operation.seed + 51);
    for (let i = 0; i < 18000; i++) {
      const x = MAP.left + sample() * MAP.size, y = MAP.top + sample() * MAP.size;
      if (!inWater(x, y, b.operation) || inWater(x, y, b.operation, 1)) continue;
      reeds.push([x, y, 0.15 + sample() * 0.28]);
    }
  }
  const ripples = b.operation.mesas ? [] : water.filter(([x, y]) => inWater(x, y, b.operation, 0.4));
  return { things: scenery, ground, tufts, water: ripples, marks, reeds };
}
// Project moving tracers in screen space, including their height above the water or ground.
const gunMuzzles = {
  guardTank: [0.77, 0.72],
  lightTank: [0.73, 0.49],
  tank: [1.02, 0.59],
  heavyTank: [1.33, 0.71],
  monitor: [1.61, 0.43],
  turret: [1, 0.67],
  seaTurret: [1.2, 0.7],
  shoreBattery: [1.2, 0.7],
  airTurret: [0.6, 0.9],
  siegeGun: [1.26, 1.02],
  tankDestroyer: [1.27, 0.58],
  frigate: [1.45, 0.49],
  destroyer: [1.78, 0.49],
  battleship: [2.42, 0.49],
  leviathan: [2.3, 0.71],
  colossus: [1.18, 0.88],
};
function paintAttackZones(ctx, projection, sim, size) {
  ctx.save();
  for (const zone of sim.attackZones) {
    const [x, y] = projection.screen(zone.x, zone.y);
    const r = size + 2 * Math.sin((zone.until - sim.time) * 4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#512222";
    ctx.strokeRect(x - r, y - r, 2 * r, 2 * r);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ff6862";
    ctx.strokeRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.restore();
}
function paintShot(p, shot) {
  if (shot.bombRadius) {
    const c = p.c, elapsed = 1 - shot.life / shot.duration;
    c.save();
    c.beginPath();
    if (elapsed < 0.35) {
      const [x, y] = p.screen(shot.x, shot.y, shot.z * (1 - elapsed / 0.35));
      c.fillStyle = "#503d34";
      c.ellipse(x, y, 2.5, 4, 0, 0, Math.PI * 2);
    } else {
      const progress = (elapsed - 0.35) / 0.65;
      const radius = shot.bombRadius * Math.sqrt(progress) / Math.SQRT2;
      const [x, y] = p.screen(shot.tx, shot.ty);
      const [right] = p.screen(shot.tx + radius, shot.ty - radius);
      const [, bottom] = p.screen(shot.tx + radius, shot.ty + radius);
      c.globalAlpha = 1 - progress;
      c.fillStyle = "#ffac543d";
      c.strokeStyle = "#ffbf76";
      c.lineWidth = 2;
      c.ellipse(x, y, right - x, bottom - y, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.fill();
    c.restore();
    return;
  }
  if (shot.antiAir || shot.heal || !shot.source) {
    p.line(
      [shot.x, shot.y, shot.z ?? 0.48],
      [shot.tx, shot.ty, shot.tz ?? 0.37],
      shot.antiAir ? "#9be2ff" : shot.heal ? "#b3f3bf" : "#ffe0a0",
      0.055,
    );
    return;
  }
  const c = p.c,
    muzzle = gunMuzzles[shot.source];
  const rocket = [
      "rocketeer",
      "aaTrooper",
      "twinTail",
      "missileCruiser",
      "rocketBarge",
    ].includes(shot.source),
    cannon = !!muzzle || shot.source === "patrolBoat";
  const dx = shot.tx - shot.x,
    dy = shot.ty - shot.y,
    distance = Math.hypot(dx, dy);
  const offset =
    Math.min(muzzle?.[0] ?? 0.25, distance * 0.65) / (distance || 1);
  const [sx, sy] = p.screen(
    shot.x + dx * offset,
    shot.y + dy * offset,
    muzzle?.[1] ?? shot.z,
  );
  const [tx, ty] = p.screen(shot.tx, shot.ty, shot.tz);
  const elapsed = 1 - shot.life / shot.duration;
  const head = Math.min(1, elapsed / 0.72),
    tail = Math.max(0, head - (rocket ? 0.25 : cannon ? 0.12 : 0.27));
  const line = (from, to, color, width) => {
    c.beginPath();
    c.moveTo(sx + (tx - sx) * from, sy + (ty - sy) * from);
    c.lineTo(sx + (tx - sx) * to, sy + (ty - sy) * to);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  if (head < 1) {
    if (rocket)
      line(
        Math.max(0, tail - 0.19),
        head,
        "#dbd7c1a8",
        Math.max(2, p.scale * 0.08),
      );
    line(
      tail,
      head,
      cannon ? "#ffe5aa" : rocket ? "#ffd08b" : "#fff4bc",
      Math.max(1.2, p.scale * (cannon ? 0.064 : 0.039)),
    );
  }
  if (elapsed < 0.28 || (head === 1 && (cannon || rocket))) {
    const start = elapsed < 0.28;
    const radius =
      p.scale *
      (cannon ? 0.18 : rocket ? 0.14 : 0.08) *
      (start ? 1 - elapsed / 0.35 : (1 - elapsed) / 0.28);
    c.beginPath();
    c.arc(
      start ? sx : tx,
      start ? sy : ty,
      Math.max(0.5, radius),
      0,
      Math.PI * 2,
    );
    c.fillStyle = start ? "#fff0bb" : "#efb574b0";
    c.fill();
  }
}

// Small reusable soft-edged particles. Each burst and smoke column is drawn
// from its age, so pausing and redrawing a frame never advances the effect.
const particles = new Map();
function particle(c, kind, x, y, radius, alpha, aspect = 1) {
  if (alpha <= 0 || radius <= 0) return;
  let sprite = particles.get(kind);
  if (!sprite) {
    const colors = {
      smoke: ["#252832", "#383939e0", "#50505299", "#57585a00"],
      flame: ["#ffffdd", "#ffe26f", "#ff731af0", "#d52e0600"],
      glow: ["#ffffcf", "#ffbb52bc", "#ff78115a", "#ff5c0900"],
      soot: ["#151818", "#211e1cf0", "#2e231e99", "#27191600"],
    }[kind];
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 80;
    const ctx = sprite.getContext("2d");
    const gradient = ctx.createRadialGradient(40, 40, 0, 40, 40, 40);
    colors.forEach((color, i) => gradient.addColorStop(i / 3, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 80, 80);
    particles.set(kind, sprite);
  }
  c.globalAlpha = Math.min(1, alpha);
  c.drawImage(sprite, x - radius, y - radius * aspect, radius * 2, radius * aspect * 2);
}

function drawBlast(p, burst, age) {
  const c = p.c, [x, y] = p.screen(burst.x, burst.y, burst.z);
  const r = burst.size * p.scale, t = age / burst.duration;
  const rand = random(burst.seed);
  c.save();
  if (t < 0.35) {
    const shock = Math.sqrt(t / 0.35) * r * 1.5;
    c.globalAlpha = 0.55 * (1 - t / 0.35);
    c.lineWidth = 1 + r * 0.05;
    c.strokeStyle = "#ffe9b2";
    c.beginPath();
    c.ellipse(x, y, shock, shock * 0.52, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // Lobes cool to charcoal, drift downwind and separate as they rise.
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4 + rand() * 0.55;
    const spread = (0.45 + rand() * 0.4) * r * Math.sqrt(t);
    const dx = x + Math.cos(angle) * spread + t * t * r * 0.48;
    const dy = y + Math.sin(angle) * spread * 0.68 - r * t * (0.45 + rand());
    particle(c, "smoke", dx, dy, r * (0.27 + t * 0.54), 0.9 * (1 - t));
    particle(c, "flame", dx, dy, r * (0.33 + Math.sin(t * 8) * 0.21), 1 - t * (2.2 + rand()));
  }
  particle(c, "glow", x, y, r * 1.63, 0.74 - t * 2.6);
  particle(c, "flame", x, y, r * (0.24 + t), 1 - t * 2.7);
  if (t < 0.62) {
    c.lineWidth = Math.max(1, r * 0.038);
    c.globalAlpha = 1 - t / 0.62;
    c.strokeStyle = "#ffe696";
    c.beginPath();
    for (let i = 0; i < 13; i++) {
      const a = rand() * Math.PI * 2;
      const vx = Math.cos(a) * (1 + rand() * 3), vy = Math.sin(a) * 2 - 1.7;
      const tail = t * 0.77;
      c.moveTo(x + vx * r * tail, y + r * tail * (vy + 3.4 * tail));
      c.lineTo(x + vx * r * t, y + r * t * (vy + 3.4 * t));
    }
    c.stroke();
  }
  c.restore();
}

function damageLevel(b) {
  if (b.remaining || b.built === false || b.hp <= 0) return 0;
  const health = b.hp / b.maxHp;
  return health <= 0.25 ? 3 : health <= 0.5 ? 2 : health <= 0.8 ? 1 : 0;
}

function drawDamage(p, b, time, level) {
  const c = p.c, stats = TYPES[b.type];
  const [x, y] = p.screen(b.x, b.y);
  const tiles = b.savedTiles || stats.tiles || [3, 2];
  const scale = p.scale * Math.sqrt(tiles[0] * tiles[1] / 6);
  const base = b.type === "hq" || b.type === "enemyHQ";
  const low = stats.defense || b.type === "helipad";
  const height = base ? 1.33 : low ? 0.32 : 0.61;
  const seed = random(b.id * 1357);
  c.save();
  for (let i = 0; i < level; i++) {
    // Keep scorch marks on the model, including the open berth of a shipyard.
    const dock = b.type === "shipyard";
    const dx = dock ? [-0.61, 0.71, -0.94][i] : [-0.42, 0.39, -0.03][i];
    const dy = dock ? [0.89, 0.57, 0.32][i] : height - [0.28, 0, 0.51][i];
    const cx = x + scale * (dx + seed() * 0.16);
    const cy = y - scale * dy;
    const r = scale * (0.24 + seed() * 0.11);
    particle(c, "soot", cx, cy, r * (1 + 0.14 * level), 0.94, 0.81);
    c.globalAlpha = 0.86;
    c.lineWidth = Math.max(0.8, r * 0.075);
    c.strokeStyle = "#2c2422";
    c.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + seed(), dx = Math.cos(a) * r, dy = Math.sin(a) * r;
      c.moveTo(cx, cy);
      c.lineTo(cx + dx * 0.48, cy + dy * 0.41);
      c.lineTo(cx + dx * 0.54 - dy * 0.18, cy + dy * 0.61 + dx * 0.18);
      c.lineTo(cx + dx * 1.14, cy + dy);
    }
    c.stroke();
    if (i >= level - 1) continue;
    const phase = time + 0.67 * i + b.id * 0.23;
    for (let k = 0; k < 7; k++) {
      const t = (phase * 0.52 + k / 7) % 1;
      const u = cx + scale * (0.49 * t * t + Math.sin(phase * 3 + k) * 0.083);
      const v = cy - scale * (level === 3 ? 2 : 1.32) * t;
      particle(c, "smoke", u, v, r * (0.58 + t * 1.35), (1 - t) * 0.74);
    }
    if (level === 3) {
      particle(c, "glow", cx, cy, r * 1.36, 0.76);
      for (let k = -1; k <= 1; k++) {
        const h = r * (1.55 - Math.abs(k) * 0.48 + 0.36 * Math.sin(phase * 13 + k * 2));
        const foot = cx + k * r * 0.34;
        const tip = foot + r * (0.16 + 0.26 * Math.cos(phase * 10 + k));
        particle(c, "flame", foot, cy - h * 0.31, r * 0.46, 0.83, 1.45);
        for (const core of [false, true]) {
          const w = r * (core ? 0.17 : 0.31), v = cy - h * (core ? 0.59 : 1);
          c.fillStyle = core ? "#fff4a3" : "#ff8d20";
          c.beginPath();
          c.moveTo(foot - w, cy);
          c.quadraticCurveTo(foot - w, cy - h * 0.43, tip, v);
          c.quadraticCurveTo(foot + w, v + h * 0.35, foot + w, cy);
          c.quadraticCurveTo(foot, cy + w * 0.56, foot - w, cy);
          c.fill();
        }
        const spark = (phase * 1.27 + k * 0.31) % 1;
        c.fillStyle = "#ffce6e";
        c.fillRect(tip + spark * r * 0.54, cy - r * (1 + spark), r * 0.065, r * 0.11);
      }
    }
  }
  c.restore();
}

const CAMERA_ZOOM = { min: 0.2, max: 1.8 };

// Wrap the noise at each octave so the painted ground repeats without seams.
function surfaceTexture(operation, water) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const c = tile.getContext("2d");
  const rand = random(operation.seed + (water ? 1147 : 613));
  const noise = new Float32Array(tile.width * tile.height);
  for (let cells = 4, weight = 1; cells <= 256; cells *= 2, weight *= 0.69) {
    const rows = water ? cells * 2 : cells;
    const samples = Float32Array.from({length:cells*rows}, () => rand() - 0.5);
    for (let y = 0; y < tile.height; y++) {
      const v = y * rows / tile.height;
      const row = Math.floor(v) * cells, next = (row + cells) % samples.length;
      const fy = v % 1;
      for (let x = 0; x < tile.width; x++) {
        const u = x * cells / tile.width;
        const a = Math.floor(u), b = (a + 1) % cells, fx = u % 1;
        const top = samples[row+a] * (1-fx) + samples[row+b] * fx;
        const bottom = samples[next+a] * (1-fx) + samples[next+b] * fx;
        noise[y * tile.width + x] += weight * (top * (1-fy) + bottom * fy);
      }
    }
  }
  const image = c.createImageData(tile.width, tile.height);
  const [red, green, blue] = operation.ground || [174, 177, 133];
  const dry = operation.mesas || operation.lakes;
  for (let i = 0; i < noise.length; i++) {
    const n = noise[i], grain = (rand() - 0.5) * 15;
    const k = 4 * i;
    if (water) {
      image.data[k] = n > 0 ? 158 : 5;
      image.data[k+1] = n > 0 ? 227 : 45;
      image.data[k+2] = n > 0 ? 220 : 72;
      image.data[k+3] = Math.abs(n * 83 + grain);
    } else {
      image.data[k] = red - (dry ? 2 : 31) + n * (dry ? 43 : 78) + grain;
      image.data[k+1] = green - (dry ? 7 : 15) + n * 40 + grain;
      image.data[k+2] = blue - 23 + n * 29 + grain;
      image.data[k+3] = 255;
    }
  }
  c.putImageData(image,0,0);
  for (let i = 0; i < (water ? 1100 : 6200); i++) {
    const x = rand()*512, y = rand()*512;
    if (water) {
      c.fillStyle = rand() < 0.6 ? "#c2ffff42" : "#083b572b";
      c.fillRect(x,y,1 + rand() ** 3 * 10,0.55 + rand());
    } else {
      c.fillStyle = rand() < 0.5 ? "#fff1ab38" : "#323f242e";
      c.fillRect(x,y,0.6 + rand()*1.7,0.7 + rand()*1.4);
    }
  }
  return tile;
}

class Field {
  constructor(canvas, sim) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sim = sim;
    this.map = generateTerrain(sim);
    sim.nav = new Navigation(sim, this.map.things);
    this.cx = -0.18;
    this.cy = -1.33;
    this.zoom = 1;
    this.terrain = document.createElement("canvas");
    this.dirty = true;
    this.sprites = new Map();
    this.buildingSprites = new Map();
    this.unitSprites = new Map();
    this.motion = new WeakMap();
    this.unitSpritePixels = 0;
    this.labels = [];
  }
  size() {
    let { width: w, height: h } = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== this.w || h !== this.h || this.dpr !== dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.groundPad = Math.min(160, Math.ceil(h * 0.35));
      this.terrain.width = Math.ceil((w + 2 * this.groundPad) * dpr);
      this.terrain.height = Math.ceil((h + 2 * this.groundPad) * dpr);
      this.dirty = true;
    }
    this.scale = Math.max(24, Math.min(w / 20.6, h / 10.6)) * this.zoom;
    this.p = new Painter(this.ctx, this.scale, w * 0.5, h * 0.5);
    this.p.cx = this.cx;
    this.p.cy = this.cy;
  }
  inverse(x, y) {
    return this.p.groundPoint(x, y);
  }
  pan(dx, dy) {
    this.cx = bound(this.cx + dx, MAP.left, MAP.right);
    this.cy = bound(this.cy + dy, MAP.top, MAP.bottom);
  }
  zoomBy(delta, anchor) {
    const old = this.zoom;
    this.zoom = bound(Math.round((old + delta) * 100) / 100, CAMERA_ZOOM.min, CAMERA_ZOOM.max);
    if (this.zoom === old) return;
    if (anchor) {
      const fraction = 1 - old / this.zoom;
      this.pan(
        (anchor.x - this.cx) * fraction,
        (anchor.y - this.cy) * fraction,
      );
    }
    this.dirty = true;
  }
  center(o) {
    this.cx = o.x;
    this.cy = o.y;
  }
  visible(x, y, margin = 90) {
    const [a, b] = this.p.screen(x, y);
    return (
      a > -margin && a < this.w + margin && b > -margin && b < this.h + margin
    );
  }
  drawGround() {
    const c = this.terrain.getContext("2d");
    const width = this.terrain.width / this.dpr,
      height = this.terrain.height / this.dpr;
    const p = new Painter(
      c,
      this.scale,
      this.p.ox + this.groundPad,
      this.p.oy + this.groundPad,
    );
    p.cx = this.cx;
    p.cy = this.cy;
    const visible = (x, y, margin = 90) =>
      this.visible(x, y, margin + this.groundPad);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const op = this.sim.operation;
    if (this.surfaceMap !== op) {
      this.surfaceMap = op;
      this.grass = c.createPattern(surfaceTexture(op, false), "repeat");
      this.ripples = op.mesas ? null : c.createPattern(surfaceTexture(op, true), "repeat");
    }
    // Anchor the material to the world even when the padded camera cache moves.
    const [ox, oy] = p.screen(0, 0);
    const textureTransform = new DOMMatrix().translate(ox, oy).scale(p.scale / 28, p.scale / 54);
    this.grass.setTransform(textureTransform);
    c.fillStyle = this.grass;
    c.fillRect(0, 0, width, height);
    for (const [x, y, w, h, col] of this.map.ground) {
      if (!visible(x, y, 12)) continue;
      p.poly(
        [
          [x - w, y],
          [x, y - h],
          [x + w, y],
          [x, y + h],
        ],
        col,
      );
    }
    for (const [x, y, h, col] of this.map.tufts) {
      if (!visible(x, y, 8)) continue;
      p.line([x, y, 0], [x - 0.035, y, h], col, 0.013);
      p.line([x + 0.023, y, 0], [x + 0.056, y, h * 0.66], col, 0.013);
    }
    const coast = this.sim.operation.coastal;
    const bank = (inset, color) =>
      p.water(this.sim.operation, inset, color);
    bank(coast ? -0.93 : -0.42, "#564b3445");
    bank(coast ? -0.69 : -0.25, coast ? "#d8bf91" : "#b4ad78");
    bank(-0.08, coast ? "#ece0b9" : "#cfcc9e");
    bank(0, "#b6e2d0");
    bank(0.09, coast ? "#74bdb5" : "#73a99b");
    bank(coast ? 0.45 : 0.3, coast ? "#4c9eaa" : "#518c8d");
    if (coast) {
      bank(1.05, "#37849a");
      bank(1.75, op.deepWater || "#336e85");
      bank(1.75, "#00395445");
    }
    if (this.ripples) {
      this.ripples.setTransform(textureTransform);
      bank(0, this.ripples);
    }
    this.cacheWaves(p, width, height);
    for (const [x, y, h] of this.map.reeds) {
      if (!visible(x, y, 12)) continue;
      for (const lean of [-0.09, 0.03, 0.12])
        p.line([x, y], [x + lean, y, h - Math.abs(lean)], "#768459", 0.035);
    }
    const pathStroke = (path, width, col, offset = 0) => {
      c.beginPath();
      path.forEach(([x, y], i) => {
        const q = p.screen(x, y);
        if (offset) {
          // Measure the track offset perpendicular to the projected road.
          const a = p.screen(...path[Math.max(0, i - 1)]);
          const b = p.screen(...path[Math.min(path.length - 1, i + 1)]);
          const dx = b[0] - a[0], dy = b[1] - a[1];
          const scale = offset * p.scale / (Math.hypot(dx, dy) || 1);
          q[0] -= dy * scale;
          q[1] += dx * scale;
        }
        i ? c.lineTo(...q) : c.moveTo(...q);
      });
      c.strokeStyle = col;
      c.lineWidth = width * this.scale;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.stroke();
    };
    // Paint each road layer across the network to join intersections cleanly.
    for (const [size, color] of [[1.03,"#51463225"],[0.87,"#89775c"],[0.79,"#b69a73"],[0.64,"#cfb68f"]])
      for (const path of op.roads) pathStroke(path, size, color);
    for (const path of op.roads) {
      for (const offset of [-0.19, 0.19]) {
        pathStroke(path, 0.105, "#93785955", offset);
        pathStroke(path, 0.044, "#e0c89b88", offset);
      }
    }
    const port = this.sim.operation.port;
    if (port) {
      if (port.ring) {
        pathStroke(port.ring, 2.4, "#777e77");
        pathStroke(port.ring, 2.05, "#666e6e");
      }
      for (const r of bridgeSpans(port)) {
        const half = r.w / 2, edge = r.d / 2;
        for (const side of [-1,1]) {
          const bank = r.x + side*half;
          const tip = this.sim.hq.observedBridgeRaised ? bank - side*2.4 : r.x;
          const height = this.sim.hq.observedBridgeRaised ? 4.8 : 0.12;
          p.poly([[bank,r.y-edge,.12],[tip,r.y-edge,height],[tip,r.y+edge,height],[bank,r.y+edge,.12]], "#5e6c71");
          for (const y of [r.y-edge,r.y+edge]) {
            p.line([bank,y,.16],[tip,y,height+.04],"#edbb69",.14);
            p.line([bank,y,.55],[tip,y,height+.42],"#818f92",.09);
          }
          p.line([bank,r.y,.15],[tip,r.y,height+.03],"#d0cab1",.08);
        }
      }
    }
    for (const [x, y, s] of this.map.marks)
      if (visible(x, y, 5))
        p.line([x, y], [x + s, y], "rgba(119,108,84,.27)", 0.015);
    for (const outline of this.sim.operation.mesas || []) {
      // Terraced faces have the same footprint as the impassable ground.
      const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
      const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
      const tier = (scale, height) => outline.map(([x, y]) =>
        [cx + (x - cx) * scale, cy + (y - cy) * scale, height]);
      const ledge = tier(0.94, 0.9), top = tier(0.86, 1.9);
      for (const [base, rim, light, dark] of [
        [outline, ledge, "#a76e4e", "#83563f"],
        [ledge, top, "#c0875c", "#946448"],
      ]) {
        for (let i = 0; i < base.length; i++) {
          const j = (i + 1) % base.length;
          p.poly([base[i], base[j], rim[j], rim[i]], base[j][0] > base[i][0] ? light : dark);
        }
        p.poly(rim, "#ce9c6f");
      }
      const sample = random(Math.round((cx + MAP.size) * 1531));
      for (let i = 0; i < top.length; i++) {
        const a = top[i], b = top[(i + 1) % top.length];
        p.poly([[cx, cy, 1.9], a, b], ["#c99468", "#ce9b70", "#cf9e72"][i % 3]);
        for (let j = 0; j < 12; j++) {
          const t = sample(), r = Math.sqrt(sample());
          const x = cx + r * (a[0] + t * (b[0] - a[0]) - cx);
          const y = cy + r * (a[1] + t * (b[1] - a[1]) - cy);
          p.line([x, y, 1.91], [x + 0.08 + sample() * 0.22, y - 0.05, 1.91], "#b68863", 0.027);
        }
      }
    }
    for (const o of this.sim.structures) {
      if (TYPES[o.type].offshore || (TYPES[o.type].amphibious && inWater(o.x,o.y,this.sim.operation)) || (o.team === "enemy" && !TYPES[o.type].extractionRate)) continue;
      if (!visible(o.x, o.y)) continue;
      p.x = o.x;
      p.y = o.y;
      let w = o.type === "hq" || o.type === "enemyHQ" ? 2.05 : 1.49;
      const dims = o.savedTiles || TYPES[o.type].tiles;
      const depth = dims ? dims[1] / 2 : w * 0.8;
      if (dims) w = dims[0] / 2;
      p.poly(
        [
          [-w, -depth * 0.74],
          [-w * 0.84, -depth * 1.04],
          [w * 0.65, -depth * 1.09],
          [w, -depth * 0.75],
          [w * 1.13, depth * 0.58],
          [w * 0.79, depth * 1.09],
          [-w * 0.67, depth * 1.03],
          [-w, depth * 0.71],
        ],
        o.type === "oil" ? "#77614280" : "#b1976caa",
      );
      for (let i = 0; i < 34; i++) {
        const r = random(i * 933 + o.id);
        let x = (r() - 0.5) * w * 1.76,
          y = (r() - 0.5) * depth * 1.6;
        p.line([x, y], [x + 0.03 + r() * 0.1, y], "#a49d7e", 0.025);
      }
      p.x = 0;
      p.y = 0;
    }
    if (!coast && !this.sim.operation.lakes && !this.sim.operation.mesas) {
      p.x = BRIDGE.x;
      p.y = BRIDGE.y;
      const w = BRIDGE.halfWidth,
        l = BRIDGE.halfLength;
      p.box(-l, -w, 0, 2 * l, 2 * w, 0.1, "#8d8d74");
      for (let i = -l; i < l; i += 0.2)
        p.line([i, -w, 0.11], [i, w, 0.11], "#727b6c", 0.027);
      for (let i = -l; i < l - 0.4; i += 0.95)
        p.line([i, 0, 0.12], [i + 0.42, 0, 0.12], "#d2c4a0", 0.065);
    }
    this.groundCenter = { x: this.cx, y: this.cy };
    this.terrainVersion = this.sim.nav.version;
    this.bridgeView = this.sim.hq.observedBridgeRaised;
    this.dirty = false;
  }
  // Sample only the padded viewport. World-anchored phases keep the current
  // continuous when the camera cache is rebuilt, even on inland lakes.
  cacheWaves(p, width, height) {
    const op = this.sim.operation;
    this.waves = [];
    if (op.mesas) return;
    const pitch = Math.max(1, Math.ceil(28 / p.scale));
    const left = p.groundPoint(0, 0).x, top = p.groundPoint(width, 0).y;
    const right = p.groundPoint(width, height).x, bottom = p.groundPoint(0, height).y;
    const spans = op.port ? bridgeSpans(op.port) : [];
    const add = (x, y, len) => {
      if (!inWater(x, y, op, 0.56) ||
          spans.some(rect => insidePortRect(x, y, rect, 0.48)) ||
          (!op.coastal && Math.abs(y - BRIDGE.y) < BRIDGE.halfWidth + 0.48 &&
            Math.abs(x - BRIDGE.x) < BRIDGE.halfLength + 0.48)) return;
      const phase = 3.71 * x + 7.13 * y;
      this.waves.push({ x, y, len, phase });
    };
    for (let i = 0; i < this.map.water.length; i += pitch) {
      const [x, y, len] = this.map.water[i];
      if (this.visible(x, y, this.groundPad + 40)) add(x, y, len);
    }
    for (let i = Math.floor(left / pitch); i <= right / pitch; i++)
      for (let j = Math.floor(top / pitch); j <= bottom / pitch; j++) {
        const rand = random(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ op.seed);
        const x = (i + rand()) * pitch, y = (j + rand()) * pitch;
        if (this.visible(x, y, this.groundPad + 40)) add(x, y, 0.17 + rand() * 0.53);
      }
  }
  drawWaves(p) {
    if (!this.waves.length) return;
    const c = p.c, t = this.sim.time, scale = p.scale;
    c.save();
    c.beginPath();
    for (const wave of this.waves) {
      const phase = wave.phase + t * 1.65;
      const light = Math.sin(phase);
      if (light <= 0) continue;
      const [x, y] = p.screen(wave.x, wave.y);
      const u = x + Math.cos(phase) * scale * 0.22;
      const v = y + Math.sin(phase * 0.5) * scale * 0.062;
      const w = scale * light * wave.len;
      c.moveTo(u - w * 0.5, v);
      c.quadraticCurveTo(u, v - 0.115 * w, u + w * 0.5, v + 0.032 * w);
      if (w > 14) {
        c.moveTo(u + w * 0.1, v + 0.09 * w);
        c.lineTo(u + w * 0.38, v + 0.108 * w);
      }
    }
    c.lineWidth = Math.max(0.85, scale * 0.021);
    c.lineCap = "round";
    c.strokeStyle = "#d4fffd78";
    c.stroke();
    c.restore();
  }
  paintBuilding(p, building) {
    const tiles = building.savedTiles || TYPES[building.type].tiles;
    const key = [building.type, building.team, building.built, tiles].join(":");
    let sprite = this.buildingSprites.get(key);
    // Shared by buildings of the same appearance at every camera position.
    const resolution = 70,
      width = tiles ? Math.max(6, (tiles[0] + tiles[1]) * 0.95 + 0.8) : 6,
      left = width / 2,
      top = 3.65,
      height = 5.55;
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = Math.ceil(width * resolution);
      sprite.height = Math.ceil(height * resolution);
      const painter = new Painter(
        sprite.getContext("2d"),
        resolution,
        left * resolution,
        top * resolution,
      );
      if (!TYPES[building.type].offshore)
        painter.castShadow(() => model(painter, building.type, building));
      model(painter, building.type, building);
      this.buildingSprites.set(key, sprite);
    }
    const [x, y] = p.screen(building.x, building.y);
    p.c.drawImage(
      sprite,
      x - left * p.scale,
      y - top * p.scale,
      width * p.scale,
      height * p.scale,
    );
  }
  // Observe positions without adding animation state to checkpoints or lockstep play.
  movement(unit) {
    const time = this.sim.time;
    let state = this.motion.get(unit);
    if (!state) {
      state = { x: unit.x, y: unit.y, time, distance: 0, moving: false };
      this.motion.set(unit, state);
    } else if (time !== state.time) {
      const step = Math.hypot(unit.x - state.x, unit.y - state.y);
      state.moving = time > state.time && time - state.time < 0.3 && step > 0.0001 && step < 1;
      if (state.moving) state.distance += step;
      state.time = time;
      state.x = unit.x;
      state.y = unit.y;
    }
    return state;
  }
  paintUnit(p, unit) {
    const track = TRACKS[unit.type];
    if (track && p.scale >= 17) {
      const motion = this.movement(unit);
      this.paintUnitSprite(p, unit);
      movingTracks(p, track, motion.distance);
    } else if (TYPES[unit.type].infantry && p.scale >= 13) {
      const motion = this.movement(unit);
      const pose = motion.moving ? Math.floor(motion.distance / 0.059 + unit.id * 5) % 12 : -1;
      this.paintUnitSprite(p, unit, pose);
    } else this.paintUnitSprite(p, unit);
  }
  paintUnitSprite(p, unit, pose = -1) {
    const stats = unitStats(unit);
    const body = Math.round(unit.angle * 90),
      turret = Math.round((unit.aimAngle ?? unit.angle) * 90);
    const key = [
      unit.type,
      unit.team,
      unit.variant,
      stats.stance,
      pose,
      body,
      stats.armor ? turret : 0,
      stats.loadSize && unit.cargo ? unit.cargoType || "metal" : "",
      !!stats.naval && !!unit.goal,
      stats.naval && unit.passengers?.length,
    ].join("/");
    let sprite = this.unitSprites.get(key);
    const small = stats.infantry,
      width = stats.hullLength
        ? stats.hullLength * 1.35 + 1
        : small
          ? 1.5
          : stats.naval
            ? 5
            : 3.7,
      height = stats.hullLength
        ? stats.hullLength * 0.72 + 2
        : small
          ? 1.18
          : stats.naval
            ? 3.55
            : 2.7;
    const top = stats.hullLength
      ? height * 0.56
      : small
        ? 0.85
        : stats.naval
          ? 1.9
          : 1.6;
    if (!sprite) {
      const options = pose < 0 ? unit : { ...unit, stride: pose * Math.PI / 6 };
      if (!this.bakesLeft) {
        model(p, unit.type, options);
        return;
      }
      this.bakesLeft--;
      const resolution = 70;
      sprite = document.createElement("canvas");
      sprite.width = Math.ceil(width * resolution);
      sprite.height = Math.ceil(height * resolution);
      const q = new Painter(
        sprite.getContext("2d"),
        resolution,
        sprite.width / 2,
        top * resolution,
      );
      q.rot = unit.angle;
      model(q, unit.type, options);
      this.unitSpritePixels += sprite.width * sprite.height;
      // Bound the RGBA surfaces to 12 MiB and retire the least recently drawn poses.
      while (this.unitSpritePixels > 3 * 1024 * 1024 && this.unitSprites.size) {
        const oldest = this.unitSprites.keys().next().value,
          old = this.unitSprites.get(oldest);
        this.unitSpritePixels -= old.width * old.height;
        this.unitSprites.delete(oldest);
      }
    } else this.unitSprites.delete(key);
    this.unitSprites.set(key, sprite);
    const [x, y] = p.screen(unit.x, unit.y);
    p.c.drawImage(
      sprite,
      x - (width * p.scale) / 2,
      y - top * p.scale,
      width * p.scale,
      height * p.scale,
    );
  }
  scenery(p, o) {
    if (o.type === "warehouse") {
      const x = -o.w/2, y = -o.d/2;
      p.box(x,y,0,o.w,o.d,1.1,"#8d8c79");
      p.box(x-.08,y-.08,1.1,o.w+.16,o.d+.16,.12,"#617780");
      for (const dx of [-1.8,0,1.8]) {
        p.box(dx-.55,.1,1.23,1.1,.65,.16,"#a9b9b8");
        p.box(dx-.56,o.d/2,.03,1.12,.04,.84,"#535f60");
      }
      return;
    }
    if (o.type === "bridgeHouse") {
      p.box(-.9,-.65,0,1.8,1.3,1,"#d4b177");
      p.box(-.83,-.59,1,1.66,1.18,.38,"#557277");
      p.box(-1,-.75,1.38,2,1.5,.12,"#46545b");
      p.box(.5,.3,1.5,.18,.18,.22,this.sim.hq.observedBridgeRaised ? "#f9ab63" : "#9be7ad");
      return;
    }
    const key = o.type + ":" + o.k + ":" + Math.round((o.h || 0) * 10);
    let s = this.sprites.get(key);
    if (!s) {
      const size = 176,
        cv = document.createElement("canvas");
      cv.width = size;
      cv.height = size;
      const q = new Painter(cv.getContext("2d"), 40, 72, 115);
      if (o.type === "pine") pine(q, o.h, o.k);
      if (o.type === "rock") {
        q.shadow(o.h * 2, o.h * 1.8);
        rock(q, 0, 0, o.h, o.k, "#929794");
      }
      if (o.type === "fence") {
        for (let x of [0, 0.64])
          q.box(x, -0.03, 0, 0.052, 0.052, 0.43, "#6f7563");
        for (let h of [0.17, 0.34])
          q.line([0, 0, h], [0.67, 0, h], "#828675", 0.026);
      }
      s = cv;
      this.sprites.set(key, s);
    }
    let [x, y] = p.screen(o.x, o.y);
    let f = this.scale / 40;
    p.c.drawImage(s, x - 72 * f, y - 115 * f, 176 * f, 176 * f);
  }
  ring(p, o, col, fill) {
    const dims = o.savedTiles || TYPES[o.type].tiles;
    const w = dims
      ? dims[0] / 2
      : TYPES[o.type].hullLength
        ? TYPES[o.type].hullLength / 2
        : o.type === "hq" || o.type === "enemyHQ"
          ? 1.72
          : o.built !== undefined
            ? 1.39
            : TYPES[o.type].infantry
              ? 0.27
              : 0.69;
    const d = dims ? dims[1] / 2 : w * (TYPES[o.type].hullLength ? 0.32 : 0.81);
    const heading = p.rot;
    if (TYPES[o.type].hullLength) p.rot = o.angle;
    p.poly(
      [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
      ],
      fill,
    );
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p.line([a * (w - 0.22), b * d, 0.02], [a * w, b * d, 0.02], col, 0.055);
      p.line([a * w, b * d, 0.02], [a * w, b * (d - 0.22), 0.02], col, 0.055);
    }
    p.rot = heading;
  }
  drawRoute(p, unit) {
    if (unit.team === "ally" && unit.strafe) {
      const { x, y } = unit.strafe.aim;
      p.line([x - 0.45, y, 0.04], [x + 0.45, y, 0.04], "#efd397", 0.07);
      p.line([x, y - 0.45, 0.04], [x, y + 0.45, 0.04], "#efd397", 0.07);
      return;
    }
    if (
      unit.team !== "ally" ||
      !unit.goal ||
      unit.order ||
      (!unit.patrol && !unit.waypoints?.length)
    )
      return;
    const points = unit.patrol
      ? [unit.patrol.from, unit.patrol.to]
      : [unit, unit.goal, ...unit.waypoints.map((leg) => leg.goal)];
    const c = p.c;
    c.save();
    c.setLineDash([5, 5]);
    for (let i = 1; i < points.length; i++) {
      p.line(
        [points[i - 1].x, points[i - 1].y, 0.03],
        [points[i].x, points[i].y, 0.03],
        "#dceeb5",
        0.035,
      );
    }
    c.setLineDash([]);
    for (const end of unit.patrol ? points : points.slice(1)) {
      const [x, y] = p.screen(end.x, end.y);
      c.beginPath();
      c.ellipse(x, y, 6, 3, 0, 0, Math.PI * 2);
      c.fillStyle = "#577653";
      c.fill();
      c.strokeStyle = "#e4efb6";
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.restore();
  }
  rangeRing(p, unit) {
    const stats = unitStats(unit);
    const range =
      stats.effectRadius || (stats.faction && stats.sight) ||
      stats.buildRadius || stats.bombRadius || stats.range ||
      stats.pickupRange ||
      (stats.flightDeck && unit.autoLaunch !== false && CARRIER_ALERT_RANGE);
    if (!range) return;
    const c = p.c,
      [x, y] = p.screen(unit.x, unit.y);
    // A circle in world space projects to an ellipse with these two extrema.
    const diagonal = range / Math.SQRT2;
    const [right] = p.screen(unit.x + diagonal, unit.y - diagonal);
    const [, bottom] = p.screen(unit.x + diagonal, unit.y + diagonal);
    c.save();
    c.beginPath();
    c.ellipse(x, y, right - x, bottom - y, 0, 0, Math.PI * 2);
    c.strokeStyle = "#25392c88";
    c.lineWidth = 2.5;
    c.stroke();
    c.strokeStyle =
      unit.team === "enemy"
        ? "#ffd1a9"
        : TYPES[unit.type].heal || TYPES[unit.type].fieldRepair
          ? "#b7f5dd"
          : "#dff3b6";
    c.lineWidth = 1.25;
    c.setLineDash([7, 5]);
    c.stroke();
    if (stats.turnRate && !stats.bombRadius) {
      const z = unitAltitude(unit) + 0.3;
      const points = [p.screen(unit.x, unit.y, z)];
      for (let i = 0; i <= 8; i++) {
        const angle = unit.angle + FIGHTER_FIRE_HALF_ANGLE * (i / 4 - 1);
        points.push(
          p.screen(
            unit.x + range * Math.cos(angle),
            unit.y + range * Math.sin(angle),
            z,
          ),
        );
      }
      c.setLineDash([]);
      p.shape(
        points,
        unit.team === "ally" ? "#bcf3b417" : "#f4b19017",
        unit.team === "ally" ? "#def5bb80" : "#ffbf9680",
        1,
      );
    }
    c.restore();
  }
  buildGrid(p, type, cursor) {
    if (!TYPES[type].tiles) return;
    const structures = this.sim.structures;
    const tile = (x, y) =>
      [
        [x, y],
        [x + 1, y],
        [x + 1, y + 1],
        [x, y + 1],
      ].map((v) => p.screen(...v, 0.025));
    const water = !!TYPES[type].offshore;
    // Ground, range and building occupancy change less often than the pointer or camera.
    const nav = this.sim.nav;
    const signature = [
      nav.version,
      type,
      structures.filter((b) => b.team === "ally" && b.built).length,
    ].join("/");
    if (this.gridNav !== nav || this.gridSignature !== signature) {
      this.gridNav = nav;
      this.gridSignature = signature;
      this.buildTiles = new Int8Array(MAP.size ** 2);
    }
    const view = [
      [0, 0],
      [this.w, 0],
      [0, this.h],
      [this.w, this.h],
    ].map(([x, y]) => this.inverse(x, y));
    const xs = view.map((p) => p.x),
      ys = view.map((p) => p.y);
    const left = Math.max(MAP.left, Math.floor(Math.min(...xs)) - 1),
      top = Math.max(MAP.top, Math.floor(Math.min(...ys)) - 1),
      right = Math.min(MAP.right, Math.ceil(Math.max(...xs)) + 1),
      bottom = Math.min(MAP.bottom, Math.ceil(Math.max(...ys)) + 1);
    for (let x = left; x < right; x++)
      for (let y = top; y < bottom; y++) {
        if (!this.visible(x, y)) continue;
        const index = (y - MAP.top) * MAP.size + x - MAP.left;
        let state = this.buildTiles[index];
        if (!state) {
          if (
            (!TYPES[type].amphibious && water !== inWater(x + 0.5, y + 0.5, this.sim.operation)) ||
            !this.sim.inBuildReach(x + 0.5, y + 0.5, "ally", structures)
          )
            state = -1;
          else
            state = this.sim.tileAvailable(x, y, "ally", type, structures)
              ? 2
              : 1;
          this.buildTiles[index] = state;
        }
        if (state < 0) continue;
        const free = state === 2;
        p.shape(
          tile(x, y),
          free ? "rgba(71,124,92,.21)" : "rgba(66,69,58,.10)",
          free ? "rgba(219,239,197,.77)" : "rgba(82,87,71,.36)",
          0.9,
        );
      }
    if (!cursor) return;
    const fp = this.sim.footprint(type, this.inverse(cursor.x, cursor.y)),
      color = fp.valid ? "#d4f9ac" : "#ffb096";
    for (let x = fp.col; x < fp.col + fp.w; x++)
      for (let y = fp.row; y < fp.row + fp.d; y++) {
        p.shape(
          tile(x, y),
          fp.valid ? "rgba(80,155,88,.65)" : "rgba(174,77,55,.63)",
          color,
          1.65,
        );
      }
    return fp;
  }
  drawResourceMarkers(c, p, radar = false) {
    c.save();
    const r = radar ? 2.4 : 6;
    c.lineWidth = radar ? 0.65 : 1.4;
    c.strokeStyle = "#191c1d";
    for (const site of this.sim.sites) {
      if (!radar && (this.sim.spotted(site) || !this.visible(site.x, site.y))) continue;
      const [x,y] = p.screen(site.x, site.y);
      const oil = (TYPES[site.type].resource || site.type) === "oil";
      c.beginPath();
      c.moveTo(x, y - r);
      if (oil) {
        c.bezierCurveTo(x + r * 1.7, y + r, x - r * 1.7, y + r, x, y - r);
      } else {
        c.lineTo(x + r, y);
        c.lineTo(x, y + r);
        c.lineTo(x - r, y);
      }
      c.closePath();
      c.fillStyle = oil ? "#ffb665" : "#86d9df";
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  drawFog(c, p) {
    const sim = this.sim;
    if (!this.fogCanvas) {
      this.fogCanvas = document.createElement("canvas");
      this.fogCanvas.width = this.fogCanvas.height = MAP.size;
      this.fogContext = this.fogCanvas.getContext("2d");
      this.fogPixels = this.fogContext.createImageData(MAP.size, MAP.size);
    }
    if (this.fogBattle !== sim || this.fogVersion !== sim.sightVersion) {
      const pixels = this.fogPixels.data;
      for (let i = 0; i < sim.explored.length; i++) {
        pixels[i * 4] = 12;
        pixels[i * 4 + 1] = 22;
        pixels[i * 4 + 2] = 26;
        pixels[i * 4 + 3] = sim.visibleTiles[i] ? 0 : sim.explored[i] ? 125 : 255;
      }
      this.fogContext.putImageData(this.fogPixels, 0, 0);
      this.fogBattle = sim;
      this.fogVersion = sim.sightVersion;
    }
    const [x, y] = p.screen(MAP.left, MAP.top);
    const dx = 0.866 * p.scale, dy = 0.45 * p.scale;
    c.save();
    c.transform(dx, dy, -dx, dy, x, y);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.fogCanvas, 0, 0);
    c.restore();
  }
  objectiveMarkers() {
    const hint = this.trainingHint;
    if (hint) return [{x: hint.point.x, y: hint.point.y, radius: hint.radius, label: hint.label}];
    return this.sim.missionMarkers();
  }
  drawCombat(p) {
    const sim = this.sim;
    if (this.effectSim !== sim) {
      this.effectSim = sim;
      this.seenShots = new WeakSet();
      this.bursts = [];
    }
    for (const shot of sim.shots) {
      if (!sim.inSight(shot.x, shot.y) || !sim.inSight(shot.tx, shot.ty)) continue;
      paintShot(p, shot);
      if (shot.heal || !shot.source || this.seenShots.has(shot)) continue;
      this.seenShots.add(shot);
      const stats = TYPES[shot.source];
      if (!stats || !shot.duration) continue;
      const wreck = TYPES[shot.destroyed];
      const large = wreck && !wreck.infantry;
      const explosive = stats.armor || stats.naval || stats.defense ||
        ["rocketeer", "gunship", "aaTrooper", "twinTail"].includes(shot.source);
      if (!shot.bombRadius && !large && !explosive) continue;
      let size = shot.antiAir ? 0.23 : 0.4;
      if (shot.bombRadius) size = 1.24;
      else if (large) size = wreck.speed ? 0.83 : 1.48;
      else if (shot.source === "colossus") size = 0.93;
      // Keep the smoke alive beyond the short-lived tracer. Bound the cost
      // even when several large armies fire on the same tick.
      if (this.bursts.length >= 96) this.bursts.shift();
      this.bursts.push({
        x: shot.tx, y: shot.ty, z: shot.tz ?? 0.37, size,
        start: sim.time + shot.life - shot.duration * (shot.bombRadius ? 0.65 : 0.28),
        duration: 0.56 + size * 0.66,
        seed: Math.round(shot.tx * 5367 + shot.ty * 2467 + sim.time * 1000),
      });
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i], age = sim.time - burst.start;
      if (age >= burst.duration) this.bursts.splice(i, 1);
      else if (age >= 0 && this.visible(burst.x, burst.y, p.scale * 3) &&
          sim.inSight(burst.x, burst.y)) drawBlast(p, burst, age);
    }
  }
  render(selected, mode, box, point, cursor) {
    this.size();
    const p = this.p,
      c = this.ctx;
    let offsetX = 0,
      offsetY = 0;
    if (this.groundCenter) {
      const [x, y] = p.screen(this.groundCenter.x, this.groundCenter.y);
      offsetX = x - p.ox;
      offsetY = y - p.oy;
    }
    if (
      this.dirty ||
      this.terrainVersion !== this.sim.nav.version ||
      this.bridgeView !== this.sim.hq.observedBridgeRaised ||
      Math.abs(offsetX) >= this.groundPad ||
      Math.abs(offsetY) >= this.groundPad
    ) {
      this.drawGround();
      offsetX = offsetY = 0;
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.drawImage(
      this.terrain,
      offsetX - this.groundPad,
      offsetY - this.groundPad,
      this.terrain.width / this.dpr,
      this.terrain.height / this.dpr,
    );
    p.x = p.y = p.rot = 0;
    this.drawWaves(p);
    this.drawFog(c, p);
    this.drawResourceMarkers(c, p);
    for (const mark of this.objectiveMarkers()) {
      if (!this.visible(mark.x, mark.y, 160)) continue;
      const [x,y] = p.screen(mark.x,mark.y);
      const radius = mark.radius * p.scale;
      c.save();
      c.beginPath();
      c.ellipse(x,y, radius * 1.225, radius * .636, 0, 0, Math.PI * 2);
      c.fillStyle = "#66d8e413";
      c.fill();
      c.strokeStyle = this.trainingHint ? "#ffda70" : "#9de9f2";
      c.lineWidth = 2;
      c.setLineDash([7,4]);
      c.stroke();
      c.font = "600 12px system-ui";
      c.textAlign = "center";
      c.lineWidth = 3;
      c.strokeStyle = "#183435";
      c.strokeText(mark.label, x, y - radius * .636 - 5);
      c.fillStyle = "#c9fbff";
      c.fillText(mark.label, x, y - radius * .636 - 5);
      c.restore();
    }
    const footprint = TYPES[mode]?.buildTime
      ? this.buildGrid(p, mode, cursor)
      : null;
    if (selected.length === 1 && !TYPES[mode]?.buildTime) {
      this.rangeRing(p, selected[0]);
      this.drawRoute(p, selected[0]);
    }
    const objects = [
      ...this.map.things,
      ...this.sim.structures,
      ...this.sim.units,
    ]
      .filter((o) => (!o.id || standing(o)) && this.visible(o.x, o.y, 145) &&
        (o.id ? this.sim.spotted(o) : this.sim.inSight(o.x, o.y, this.sim.explored)))
      .sort(
        (a, b) => unitAltitude(a) - unitAltitude(b) || a.x + a.y - (b.x + b.y),
      );
    this.labels = [];
    // Limit new canvases per frame when an entire formation changes direction.
    this.bakesLeft = 1;
    for (let o of objects) {
      p.x = o.x;
      p.y = o.y;
      p.rot = 0;
      if (!o.id) {
        c.globalAlpha = this.sim.inSight(o.x, o.y) ? 1 : 0.32;
        this.scenery(p, o);
        c.globalAlpha = 1;
        continue;
      }
      let sel = selected.includes(o);
      if (sel || this.sim.canPlace(o, mode))
        this.ring(
          p,
          o,
          sel ? "#bcf4cf" : "#f2c378",
          sel ? "rgba(64,113,88,.15)" : "rgba(228,178,98,.23)",
        );
      p.rot = o.angle || 0;
      const pulseAge = this.sim.time - (o.nextPulse - 10);
      if (TYPES[o.type].pulseHeal && pulseAge >= 0 && pulseAge < 0.8) {
        const [cx,cy] = p.screen(o.x,o.y);
        const radius = (0.2 + pulseAge / 0.8 * 6.8) * p.scale;
        c.strokeStyle = "rgba(93,231,197," + (1 - pulseAge / 0.8) + ")";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(cx,cy,radius * 1.225,radius * 0.636,0,0,Math.PI * 2);
        c.stroke();
      }
      const altitude = unitAltitude(o);
      if (altitude) p.shadow(1.55, 0.65);
      p.elevation = altitude;
      if (
        o.angle === undefined &&
        !o.remaining &&
        !TYPES[o.type].defense && !TYPES[o.type].damage &&
        !((o.type === "oil" || o.type === "offshoreOil") && o.built)
      )
        this.paintBuilding(p, o);
      else if (o.angle !== undefined && !altitude) this.paintUnit(p, o);
      else model(p, o.type, { ...o, time: this.sim.time });
      p.elevation = 0;
      p.rot = 0;
      if (o.angle === undefined) {
        const level = damageLevel(o);
        if (level) drawDamage(p, o, this.sim.time, level);
      }
      if (
        o.team === "enemy" ||
        o.hp < o.maxHp ||
        (sel && o.angle !== undefined)
      ) {
        let [x, y] = p.screen(
          o.x,
          o.y,
          o.angle !== undefined ? altitude + 0.9 : 2.65,
        );
        const width = o.hordeBoss ? 44 : 24;
        if (o.designated?.[this.sim.hq.id] > this.sim.time) {
          c.save();
          c.strokeStyle = "#78f5ff";
          c.lineWidth = 2;
          c.beginPath();
          c.arc(x, y - 11, 5, 0, Math.PI * 2);
          c.moveTo(x - 8, y - 11); c.lineTo(x + 8, y - 11);
          c.moveTo(x, y - 19); c.lineTo(x, y - 3);
          c.stroke();
          c.restore();
        } else if (sel && (unitStats(o).stance || o.swarmingUntil > this.sim.time)) {
          c.fillStyle = FACTIONS[o.variant].color;
          c.fillRect(x - 6, y - 7, 12, 2);
        }
        if (o.hordeBoss) {
          c.save();
          c.font = "bold 10px system-ui";
          c.textAlign = "center";
          c.fillStyle = "#392b21";
          c.fillRect(x - 22, y - 17, 44, 15);
          c.fillStyle = "#ffdc91";
          c.fillText("BOSS", x, y - 6);
          c.restore();
        }
        c.fillStyle = "#36473d";
        c.fillRect(x - width / 2, y - 2, width, 3);
        c.fillStyle = COMMANDER_COLORS[o.seat] || (o.hordeBoss ? "#ffd384" : o.team === "enemy" ? "#df9273" : "#bde7ad");
        c.fillRect(x - width / 2, y - 2, width * Math.max(o.hp / o.maxHp, 0), 3);
      }
      if (o.angle === undefined) this.labels.push(o);
    }
    if (footprint) {
      if (TYPES[mode].defense || TYPES[mode].buildRadius)
        this.rangeRing(p, { ...footprint, type: mode });
      p.x = footprint.x;
      p.y = footprint.y;
      p.rot = 0;
      c.save();
      c.globalAlpha = 0.46;
      model(p, mode);
      c.restore();
    }
    p.x = p.y = 0;
    const building = selected.length === 1 ? selected[0] : null;
    if (this.sim.canRally(building) && building.rally) {
      const a = building.rally;
      c.save();
      c.setLineDash([5, 5]);
      p.line(
        [building.x, building.y, 0.05],
        [a.x, a.y, 0.05],
        "#e6e5ba",
        0.035,
      );
      c.restore();
      p.line([a.x, a.y, 0], [a.x, a.y, 0.7], "#4e6153", 0.06);
      p.poly(
        [
          [a.x, a.y, 0.72],
          [a.x + 0.46, a.y, 0.61],
          [a.x, a.y, 0.43],
        ],
        "#e9cd83",
      );
    }
    paintAttackZones(c, p, this.sim, 17);
    this.drawCombat(p);
    if (point && point.until > performance.now()) {
      let [x, y] = p.screen(point.x, point.y);
      c.strokeStyle = "#e4ffe5";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, y, 12, 6, 0, 0, 6.29);
      c.stroke();
    }
    for (let o of this.labels)
      this.label(o, selected.includes(o), this.sim.canPlace(o, mode));
    if (this.trainingHint) {
      const t = this.trainingHint.point;
      const [x,y] = p.screen(t.x, t.y, t.built ? 2.8 : 1);
      const tip = y - 7 - 2 * Math.sin(this.sim.time * 4);
      c.save();
      c.beginPath();
      c.moveTo(x - 7, tip - 9);
      c.lineTo(x + 7, tip - 9);
      c.lineTo(x, tip);
      c.closePath();
      c.fillStyle = "#ffda70";
      c.fill();
      c.strokeStyle = "#493b1e";
      c.stroke();
      c.restore();
    }
    if (box) {
      c.fillStyle = "rgba(156,220,182,.15)";
      c.strokeStyle = "#b8eed2";
      c.fillRect(box.x, box.y, box.w, box.h);
      c.strokeRect(box.x, box.y, box.w, box.h);
    }
  }
  label(o, sel, active) {
    const c = this.ctx,
      isBase = o.type === "hq" || o.type === "enemyHQ";
    const [x, y] = this.p.screen(
      o.x,
      o.y,
      isBase
        ? 3.35
        : o.built
          ? o.type === "metal"
            ? 3.14
            : o.type === "refinery" ? 2.54 : 2
          : o.remaining
            ? 1.8
            : 1.12,
    );
    let name = TYPES[o.type].name.toUpperCase();
    if (o.remaining)
      name +=
        " · " +
        Math.floor(100 * (1 - o.remaining / TYPES[o.type].buildTime)) +
        "%";
    else if (o.built === false) name = TYPES[o.type].siteName.toUpperCase();
    if (o.seat != null) name = "P" + (o.seat+1) + " · " + name;
    c.font = "600 10px ui-monospace, Menlo, monospace";
    let w = c.measureText(name).width + 27,
      h = 21;
    c.fillStyle = active ? "#745b37" : "rgba(19,34,34,.93)";
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 3);
    c.fill();
    c.strokeStyle = sel ? "#c2ffda" : "#f1f6de55";
    c.lineWidth = sel ? 1.5 : 1;
    c.stroke();
    const color =
      o.team === "enemy"
        ? "#e0a083"
        : o.built === false
          ? "#e8bf7a"
          : "#b1d8b8";
    c.fillStyle = COMMANDER_COLORS[o.seat] || color;
    c.beginPath();
    c.arc(x - w / 2 + 10, y, 2.7, 0, 7);
    c.fill();
    c.fillStyle = "#f2f1dd";
    c.textBaseline = "middle";
    c.fillText(name, x - w / 2 + 18, y + 0.6);
    c.strokeStyle = "#465649";
    c.beginPath();
    c.moveTo(x, y + h / 2);
    c.lineTo(x, y + h / 2 + 6);
    c.stroke();
    o.labelRect = [x - w / 2, y - h / 2, w, h];
  }
}
