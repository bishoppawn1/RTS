"use strict";

// Entity references are saved as IDs so a restored hauler, loading bay, and
// control group all refer to the same objects. Terrain is regenerated from the map.
const CHECKPOINT_VERSION = 1;
const matchFields = [
  "time",
  "metal",
  "oil",
  "enemyStock",
  "id",
  "orderId",
  "nextDecision",
  "recruitIndex",
  "oilDelivered",
  "stats",
  "alert",
  "shots",
];
function packCheckpoint(battle, view) {
  if (battle.end) throw new Error("This operation has ended");
  const entities = [...new Set([battle.hq, battle.enemy, ...battle.structures]), ...battle.units];
  for (const u of battle.units)
    if (u.passengers) entities.push(...u.passengers);
  const byId = new Map(entities.map((o) => [o.id, o]));
  const records = entities.map((o) => {
    const { labelRect, ...record } = o;
    return record;
  });
  const state = Object.fromEntries(matchFields.map((k) => [k, battle[k]]));
  const payload = {
    version: CHECKPOINT_VERSION,
    progressiveConstruction: true,
    revisedAirframes: true,
    operation: battle.operationId,
    layout: battle.layout,
    ...(battle.fixedForces ? { fixedForces: true } : {}),
    ...(battle.operation.canyon ? { canyon: true } : {}),
    ...(battle.operation.port?.eastHouse ? { meridianCrossing: battle.operation.port.spans ? 2 : true } : {}),
    mapSize: MAP.size,
    explored: battle.explored.join(""),
    eastShore: !!battle.operation.eastShore,
    pressure: battle.pressure,
    attackZones: battle.attackZones,
    state,
    units: battle.units,
    facilities: battle.facilities,
    sites: battle.sites,
    hq: battle.hq,
    enemy: battle.enemy,
    groups: battle.groups.map((_, i) => battle.groupMembers(i, true)),
    navVersion: battle.nav?.version || 1,
    records,
    view,
  };
  return JSON.stringify(payload, function (key, value) {
    if (value && typeof value === "object" && byId.get(value.id) === value)
      return { ref: value.id };
    // An order targeting a removed unit is equivalent to a completed attack.
    if (
      value &&
      typeof value === "object" &&
      Number.isInteger(value.id) &&
      value.team &&
      value.hp <= 0 &&
      this !== records &&
      byId.get(value.id) !== value
    )
      return null;
    return value;
  });
}
function unpackCheckpoint(text) {
  const raw = JSON.parse(text);
  const invalid = () => {
    throw new Error("Checkpoint data is incomplete or incompatible");
  };
  if (
    !raw ||
    raw.version !== CHECKPOINT_VERSION ||
    !Object.hasOwn(OPERATIONS, raw.operation) ||
    (raw.eastShore !== undefined && typeof raw.eastShore !== "boolean") ||
    !Object.hasOwn(PRESSURES, raw.pressure) ||
    !raw.state ||
    !Array.isArray(raw.records) ||
    !Array.isArray(raw.units) ||
    !Array.isArray(raw.facilities) ||
    !Array.isArray(raw.sites) ||
    (raw.berths !== undefined && !Array.isArray(raw.berths)) ||
    !Array.isArray(raw.groups) ||
    raw.groups.length !== 4
  )
    invalid();
  const byId = new Map();
  const oldFootprints = {
    factory: [3, 3],
    helipad: [3, 2],
    shipyard: [3, 2],
    turret: [2, 2],
  };
  for (const obj of raw.records) {
    if (
      raw.berths &&
      obj &&
      !obj.savedTiles &&
      Object.hasOwn(oldFootprints, obj.type)
    )
      obj.savedTiles = oldFootprints[obj.type];
    // Preserve older facilities in place, including paid orders, repairs and occupied cells.
    if (obj?.type === "motorPool" || obj?.type === "airfield") {
      const pool = obj.type === "motorPool";
      obj.type = pool ? "factory" : "helipad";
      obj.savedTiles = pool ? [3, 2] : [4, 3];
      if (obj.remaining > 0)
        obj.remaining =
          (obj.remaining / (pool ? 10 : 15)) * TYPES[obj.type].buildTime;
    }
    if (obj?.type === "lab")
      obj.type = obj.project?.key === "heavyHulls" ? "navalBureau" : "armory";
    if (Array.isArray(obj?.designs) && obj.designs.includes("fieldSystems"))
      obj.designs = [
        ...new Set(
          obj.designs.flatMap((key) =>
            key === "fieldSystems" ? PROJECTS.fieldSystems.grants : [key],
          ),
        ),
      ];
    if (
      obj?.savedTiles &&
      !(
        Array.isArray(obj.savedTiles) &&
        obj.savedTiles.length === 2 &&
        obj.savedTiles.every((n) => Number.isInteger(n) && n >= 1 && n <= 4)
      )
    )
      invalid();
    if (
      obj?.project &&
      (!Object.hasOwn(PROJECTS, obj.project.key) ||
        PROJECTS[obj.project.key].facility !== obj.type ||
        !Number.isFinite(obj.project.left) ||
        obj.project.left <= 0)
    )
      invalid();
    if (
      obj?.designs &&
      (!["hq", "enemyHQ"].includes(obj.type) ||
        !Array.isArray(obj.designs) ||
        !obj.designs.every((k) => Object.hasOwn(PROJECTS, k)))
    )
      invalid();
    if (
      !obj ||
      !Number.isSafeInteger(obj.id) ||
      obj.id < 1 ||
      byId.has(obj.id) ||
      !Object.hasOwn(TYPES, obj.type) ||
      !(
        ["ally", "enemy"].includes(obj.team) ||
        (obj.team === "neutral" &&
          obj.contested &&
          !obj.built &&
          !obj.remaining &&
          TYPES[obj.type]?.extractionRate)
      ) ||
      ![obj.x, obj.y, obj.hp, obj.maxHp].every(Number.isFinite) ||
      obj.maxHp <= 0
    )
      invalid();
    if (!raw.revisedAirframes && TYPES[obj.type].fixedWing) {
      const oldHp = { interceptor: 135, twinTail: 165, strikeJet: 160, bomber: 195, maritimePlane: 145 };
      const upgradedMax = Math.round(obj.maxHp * TYPES[obj.type].hp / oldHp[obj.type]);
      obj.hp = obj.hp / obj.maxHp * upgradedMax;
      obj.maxHp = upgradedMax;
    }
    if (!raw.progressiveConstruction && obj.remaining > 0 && TYPES[obj.type].buildTime && obj.hp > 0) {
      const capacity = constructionCapacity(obj);
      const damage = obj.maxHp - obj.hp;
      // Preserve a surviving legacy site even if its old damage exceeds its new capacity.
      obj.hp = Math.min(capacity, Math.max(1, capacity - damage));
    }
    // Resume aircraft from older checkpoints, including those parked on a helipad.
    delete obj.fuel;
    delete obj.onPad;
    delete obj.fuelPad;
    delete obj.fuelSlot;
    delete obj.divert;
    if (
      obj.replacements !== undefined &&
      (!TYPES[obj.type].flightDeck ||
        !Array.isArray(obj.replacements) ||
        obj.replacements.length > TYPES[obj.type].seats ||
        !obj.replacements.every((job) =>
          TYPES[job?.type]?.fixedWing && Number.isFinite(job.left) &&
          job.left > 0 && job.left <= Math.max(TYPES[job.type].trainTime, ROSTERS[obj.variant]?.[job.type]?.trainTime || 0) * CARRIER_BUILD_MULTIPLIER
        ))
    ) invalid();
    if (
      obj.march &&
      (!Number.isSafeInteger(obj.march.id) ||
        !Number.isFinite(obj.march.length) ||
        !Number.isSafeInteger(obj.march.rank) ||
        ![-1, 0, 1].includes(obj.march.crossing))
    )
      invalid();
    if (obj.strafe) {
      const r = obj.strafe;
      if (
        !TYPES[obj.type].strafeDamage ||
        !["approach", "attack", "outbound"].includes(r.phase) ||
        ![
          r.aim?.x,
          r.aim?.y,
          r.entry?.x,
          r.entry?.y,
          r.remaining,
          r.burstWait,
        ].every(Number.isFinite) ||
        r.remaining <= 0 ||
        r.burstWait < 0 ||
        !Number.isInteger(r.rounds) ||
        r.rounds < 0 ||
        r.rounds > 3
      )
        invalid();
    }
    if (
      obj.queue &&
      (!Array.isArray(obj.queue) ||
        !obj.queue.every(
          (job) =>
            job &&
            TYPES[obj.type].produces?.includes(job.type) &&
            (!job.batch || (job.batch === true && job.variant === "guild" && BATCHES[obj.type] === job.type)) &&
            Number.isFinite(job.left),
        ))
    )
      invalid();
    byId.set(obj.id, {});
  }
  function resolve(value) {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(resolve);
    if (Object.hasOwn(value, "ref")) {
      if (!byId.has(value.ref)) invalid();
      return byId.get(value.ref);
    }
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolve(v)]),
    );
  }
  for (const obj of raw.records) {
    const restored = byId.get(obj.id);
    for (const [key, value] of Object.entries(obj)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype")
        invalid();
      restored[key] = resolve(value);
    }
    if (restored.path?.length) restored.pathEnd = restored.path.at(-1);
  }
  if (raw.layout !== undefined && ![1, 2, 3, 4, 5, 6, 7, 8, 9].includes(raw.layout)) invalid();
  const legacyMission = (raw.operation === "portMeridian" && !raw.meridianCrossing) ||
    (raw.operation === "safePassage" && !raw.canyon) ||
    (OPERATIONS[raw.operation].fixedForces && !raw.fixedForces);
  const savedOperation = raw.operation === "portMeridian" && raw.meridianCrossing === true ? riverbankPortMeridian : null;
  const b = new Battle(raw.operation, raw.pressure, raw.layout ?? 1, legacyMission, savedOperation);
  if (b.operation.coastal && !raw.eastShore)
    b.operation = { ...b.operation, eastShore: false };
  if (raw.attackZones !== undefined) {
    if (!Array.isArray(raw.attackZones) || !raw.attackZones.every(z =>
      z && [z.x, z.y, z.until].every(Number.isFinite))) invalid();
    b.attackZones = raw.attackZones;
  }
  const terrain = generateTerrain(b);
  for (const k of matchFields) {
    if (!Object.hasOwn(raw.state, k)) invalid();
    b[k] = resolve(raw.state[k]);
  }
  for (const k of [
    "time",
    "metal",
    "oil",
    "id",
    "orderId",
    "nextDecision",
    "recruitIndex",
  ])
    if (!Number.isFinite(b[k]) || b[k] < 0) invalid();
  if (
    b.id < Math.max(...byId.keys()) ||
    !b.enemyStock ||
    ![b.enemyStock.metal, b.enemyStock.oil].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) ||
    !Array.isArray(b.shots)
  )
    invalid();
  for (const team of ["ally", "enemy"])
    if (
      !["metalDelivered", "oilDelivered", "produced", "lost"].every(
        (k) => Number.isFinite(b.stats?.[team]?.[k]) && b.stats[team][k] >= 0,
      )
    )
      invalid();
  const entityLists = ["units", "facilities", "sites"];
  for (const k of entityLists) {
    b[k] = resolve(raw[k]);
    if (!b[k].every((o) => o && byId.get(o.id) === o)) invalid();
  }
  // Old coastal saves contain permanent shipyard plots. Keep paid construction
  // and operational yards in place and retire unused map markers.
  for (const marker of resolve(raw.berths || [])) {
    if (marker?.type !== "shipyard" || !b.facilities.includes(marker))
      invalid();
    if (!marker.built && !marker.remaining) {
      marker.hp = 0;
      b.facilities = b.facilities.filter((b) => b !== marker);
    }
  }
  const embarked = new Set();
  for (const carrier of b.units) {
    if (carrier.aboard) invalid();
    if (carrier.homeDeck !== undefined || carrier.returningToDeck) {
      const deck = byId.get(carrier.homeDeck);
      if (
        !TYPES[carrier.type].fixedWing ||
        !deck ||
        !TYPES[deck.type].flightDeck ||
        deck.team !== carrier.team ||
        !b.units.includes(deck)
      )
        invalid();
    }
    if (!TYPES[carrier.type].seats && !carrier.passengers) continue;
    if (
      !TYPES[carrier.type].seats ||
      !Array.isArray(carrier.passengers) ||
      carrier.passengers.length > TYPES[carrier.type].seats
    )
      invalid();
    for (const u of carrier.passengers) {
      if (
        !u ||
        !u.aboard ||
        byId.get(u.id) !== u ||
        !cargoSpace(carrier, u) ||
        (TYPES[carrier.type].flightDeck && u.homeDeck !== carrier.id) ||
        u.team !== carrier.team ||
        u.hp <= 0 ||
        embarked.has(u)
      )
        invalid();
      embarked.add(u);
    }
    if (
      occupiedSpace(carrier) > TYPES[carrier.type].seats ||
      (TYPES[carrier.type].flightDeck &&
        b.freeDeckSlots(carrier) < 0)
    )
      invalid();
  }
  b.groups = resolve(raw.groups);
  if (
    !b.groups.every(
      (group) =>
        Array.isArray(group) && group.every((o) => o && byId.get(o.id) === o),
    )
  )
    invalid();
  b.hq = resolve(raw.hq);
  b.enemy = resolve(raw.enemy);
  if (
    b.hq?.type !== "hq" ||
    b.enemy?.type !== "enemyHQ" ||
    !b.units.every((o) => TYPES[o.type].trainTime) ||
    !b.facilities.every((o) => Array.isArray(o.queue) && TYPES[o.type].tiles) ||
    !b.sites.every((o) => TYPES[o.type].extractionRate)
  )
    invalid();
  b.fitArmies();
  let relocatedBattery = false;
  if (b.operation.scenario === "breakwater") {
    for (const battery of b.facilities)
      if (battery.missionRole === "battery" && battery.type === "turret") battery.type = "shoreBattery";
    for (const [i, point] of b.operation.locations.entries()) {
      // Update surviving mission pieces at their original western-bank stations.
      for (const battery of b.facilities) {
        if (battery.missionRole !== "battery" || battery.y !== point.y || battery.x !== (i === 0 ? 2 : 1)) continue;
        battery.x = point.x;
        relocatedBattery = true;
      }
      for (const boat of b.units) {
        if (boat.missionRole === "screen" && boat.x === 9 && boat.y === point.y + 2) {
          boat.x = point.x - 6;
          boat.y = point.y;
        }
      }
    }
  }
  if (b.operation.scenario) {
    const state = b.hq.missionState;
    if (!Number.isSafeInteger(state?.step) || state.step < 0) invalid();
    if (b.operation.scenario === "fieldSchool") {
      if (state.drills === undefined) {
        if (state.step > 6) invalid();
        if (state.step >= 4) state.step += 2;
        state.drills = 9;
        for (const u of b.units)
          if (u.team === "ally" && u.type === "truck" &&
              b.facilities.some(f => f.type === "factory" && f.id === u.sourceId))
            u.missionRole = "trainingHauler";
      }
      if (state.drills !== 9 || state.step > 8) invalid();
    }
    if (b.operation.scenario === "relayWatch") {
      if (!Number.isFinite(state.held) || state.held < 0) invalid();
      if (state.relayWave !== undefined || state.relayCountdown !== undefined) {
        if (!Number.isSafeInteger(state.relayWave) || state.relayWave < 1 ||
            !Number.isFinite(state.relayCountdown) || state.relayCountdown < 0 || state.relayCountdown > 22) invalid();
      }
    }
    if (b.operation.scenario === "lastLight" && (!Number.isSafeInteger(state.wave) || state.wave < 0 ||
        !Number.isSafeInteger(state.cleared) || state.cleared < 0 || state.cleared > state.wave ||
        !Number.isFinite(state.nextWave) || typeof state.waiting !== "boolean" ||
        (state.hordeSeed !== undefined && (!Number.isSafeInteger(state.hordeSeed) ||
          state.hordeSeed < 0 || state.hordeSeed > 0xffffffff)))) invalid();
  }
  const bounds = [ORIGINAL_MAP, PREVIOUS_MAP, CAMPAIGN_MAP, MAP].find(map => map.size === (raw.mapSize ?? 80));
  if (!bounds) invalid();
  if (!b.fixedForces && bounds.size < CAMPAIGN_MAP.size) {
    for (const [type, x, y] of [...OUTER_DEPOSITS, ...b.operation.frontier])
      if (!b.sites.some(site => site.x === x && site.y === y)) b.addDeposit(type, x, y);
  }
  // Add offshore surveys to existing modern coastal saves without moving occupied structures.
  if (!b.fixedForces && b.layout >= 7 && !b.sites.some(site => TYPES[site.type].offshore)) {
    for (const [type, x, y] of offshoreFields(b.operation))
      if (!b.structures.some(o => Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 3))
        b.addDeposit(type, x, y);
  }
  b.explored.fill(0);
  if (raw.explored !== undefined) {
    if (typeof raw.explored !== "string" || raw.explored.length !== bounds.size ** 2 ||
        /[^01]/.test(raw.explored)) invalid();
    for (let row = 0; row < bounds.size; row++) {
      const start = row * bounds.size;
      const offset = (row + bounds.top - MAP.top) * MAP.size + bounds.left - MAP.left;
      b.explored.set(Array.from(raw.explored.slice(start, start + bounds.size), Number), offset);
    }
  }
  b.updateSight();
  b.nav = new Navigation(b, terrain.things);
  if (!Number.isSafeInteger(raw.navVersion) || raw.navVersion < 1) invalid();
  b.nav.version = raw.navVersion;
  // Earlier checkpoints used a smaller navigation mesh. Replan in-flight paths.
  if (relocatedBattery || bounds !== MAP || raw.berths || Object.hasOwn(raw.state, "nextRaid"))
    for (const u of b.units) delete u.pathKey;
  const camera = raw.view?.camera;
  const selection = resolve(raw.view?.selection || []);
  if (
    !camera ||
    ![camera.x, camera.y, camera.zoom].every(Number.isFinite) ||
    !Array.isArray(selection)
  )
    invalid();
  return {
    battle: b,
    terrain,
    camera: {
      x: bound(camera.x, MAP.left, MAP.right),
      y: bound(camera.y, MAP.top, MAP.bottom),
      zoom: bound(camera.zoom, CAMERA_ZOOM.min, CAMERA_ZOOM.max),
    },
    selection: selection.filter(
      (o) => o && byId.get(o.id) === o && standing(o) && !o.aboard,
    ),
  };
}
