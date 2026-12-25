"use strict";
const $ = (id) => document.getElementById(id);
const paths = {
  metal: '<path d="m3 15 4-7h9l5 7-3 3H5zM3 15h18M7 8l4 7m5-7-3 7"/>',
  oil: '<path d="M12 2c-2 4-7 8-7 13a7 7 0 0 0 14 0c0-5-5-9-7-13Z"/><path d="M9 15c0 2 1 3 3 3"/>',
  units:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3c0-6 12-6 12 0v3zM16 5a3 3 0 0 1 0 6m1 3c3 0 4 2 4 4v2"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  play: '<path d="m7 4 12 8-12 8z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v.5"/>',
  flag: '<path d="M5 21V4m0 1c5-7 9 5 15-1v10c-6 6-10-6-15 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  focus:
    '<path d="M3 9V4h5m8 0h5v5m0 7v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="3"/>',
  radar:
    '<circle cx="12" cy="12" r="9"/><path d="m12 12 6-7m-2 8a4 4 0 1 1-5-5"/>',
  select:
    '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/><path d="m8 8 8 3-4 2-2 4z"/>',
  commands: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1m-12 5h12"/>',
  patrol:
    '<path d="M4 10a7 7 0 0 1 13-4l2 3m0-5v5h-5M20 14a7 7 0 0 1-13 4l-2-3m0 5v-5h5"/>',
  halt: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  repair:
    '<path d="m4 19 6-6m4-2 5-5m-6 6a5 5 0 0 1 5-7l-3 3 1 2 2 1 3-3a5 5 0 0 1-7 6l-6 6a2 2 0 0 1-3-3l6-6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
};
function icon(s) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[s] +
    "</svg>"
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
const query = new URLSearchParams(location.search);
let sim = new Battle(query.get("operation"), query.get("pressure")),
  field = new Field($("field"), sim),
  selected = [sim.homeAnchor],
  mode = null,
  cursor = null,
  touchFootprint = null,
  patrolStart = null,
  lastPick = null,
  paused = false,
  drag = null,
  box = null,
  point = null,
  messageUntil = 0,
  artKey = "",
  radarBg = null,
  radarKey = "",
  lastUI = -Infinity,
  last = performance.now(),
  ended = false,
  frameId = 0;
function setFaction(battle, id) {
  if (battle.fixedForces) return;
  const index = FACTION_IDS.indexOf(id);
  battle.hq.faction = FACTION_IDS[Math.max(0, index)];
  battle.enemy.faction = FACTION_IDS[(Math.max(0, index) + 1) % FACTION_IDS.length];
  battle.fitArmies();
  battle.updateSight();
}
setFaction(sim, query.get("faction"));
const keys = new Set(),
  canvas = $("field");
let replayingCommand = false;
const battleAudio = new BattleAudio();
function showSoundSetting() {
  const button = $("sound");
  button.innerHTML = icon(battleAudio.enabled ? "sound" : "muted");
  button.setAttribute("aria-pressed", String(battleAudio.enabled));
  button.title = battleAudio.enabled ? "Mute game sounds" : "Enable game sounds";
}
showSoundSetting();
$("sound").onclick = () => {
  battleAudio.setEnabled(!battleAudio.enabled);
  battleAudio.setQuiet(paused);
  showSoundSetting();
  if (!paused) battleAudio.confirm();
};
for (const event of ["pointerdown", "keydown", "click"])
  document.addEventListener(event, () => battleAudio.unlock(), {capture: true});
function notify(s) {
  if (replayingCommand) return;
  $("message").textContent = s;
  messageUntil = performance.now() + 3000;
}
function buildTypes() {
  const types = ["refinery", "barracks", "factory", "metal", "oil", "helipad"];
  if (sim.operation.coastal) types.push("shipyard", "seaRefinery", "offshoreMetal", "offshoreOil");
  types.push("pylon", "turret", "armory", "infantrySchool", "avionicsLab");
  if (sim.operation.coastal) types.push("navalBureau");
  types.push("airTurret");
  if (sim.operation.coastal) types.push("seaTurret");
  const {building, battery} = factionFor(sim.hq);
  types.push(building);
  if (battery) types.push(battery);
  return types;
}
const orders = {
  batch: {name: "Batch", key: "Z", icon: "units", hint: "Train three"},
  reinforce: {name: "Reinforce", key: "N", icon: "patrol", hint: "Repeat batches"},
  strafe: {
    name: "Strafe run",
    key: "S",
    icon: "focus",
    hint: "One ground pass",
    prompt: "Choose enemy ground troops or an area for a strafing pass",
  },
  launchWing: {
    name: "Launch planes",
    key: "F",
    icon: "focus",
    hint: "Choose destination",
    prompt: "Select a destination or enemy for the flight",
  },
  autoLaunch: {
    name: "Auto-launch",
    key: "C",
    icon: "radar",
    hint: "Fighter defense",
  },
  recoverWing: {
    name: "Recover planes",
    key: "J",
    icon: "patrol",
    hint: "Recall assigned wing",
  },
  embark: {
    name: "Embark troops",
    key: "G",
    icon: "units",
    hint: "Choose a beach",
    prompt: "Choose clear shoreline near friendly tanks or infantry",
  },
  disembark: {
    name: "Land troops",
    key: "U",
    icon: "flag",
    hint: "Choose a beach",
    prompt: "Choose clear land at the water’s edge",
  },

  pickup: {
    name: "Pick up infantry",
    key: "G",
    icon: "units",
    hint: "Load nearby squad",
  },
  unload: {
    name: "Unload troops",
    key: "U",
    icon: "flag",
    hint: "Choose open ground",
  },
  dispatch: {
    name: "Hauler routes",
    key: "L",
    icon: "metal",
    hint: "Manage deliveries",
  },
  rally: {
    name: "Set rally",
    key: "P",
    icon: "flag",
    hint: "Choose destination",
  },
  move: { name: "Move", key: "M", icon: "flag", hint: "To destination" },
  attackMove: {
    name: "Attack Move",
    key: "A",
    icon: "focus",
    hint: "Engage on route",
  },
  patrol: { name: "Patrol", key: "T", icon: "patrol", hint: "Guard a route" },
  halt: { name: "Stop", key: "X", icon: "halt", hint: "Clear orders" },
  holdPosition: { name: "Hold Position", key: "Q", icon: "focus", hint: "Fire from here" },
  repair: {
    name: "Repair",
    key: "V",
    icon: "repair",
    hint: "Return to service",
  },
  haul: {
    name: "Assign route",
    key: "R",
    icon: "metal",
    hint: "Choose a site",
  },
};
for (const [type, trade] of Object.entries(RESOURCE_TRADES)) {
  orders[type] = {
    name: "Buy " + trade.to,
    key: type === "buyOil" ? "I" : "K",
    icon: trade.to,
    hint: trade.cost + " " + trade.from + " → " + trade.amount + " " + trade.to,
  };
}
function contextTypes() {
  const o = selected[0];
  if (o?.team === "ally" && TYPES[o.type].research)
    return Object.keys(PROJECTS).filter(
      (k) => PROJECTS[k].facility === o.type && !PROJECTS[k].legacy &&
        (!PROJECTS[k].faction || PROJECTS[k].faction === sim.hq.faction),
    );
  if (sim.canRally(o) && ["refinery", "seaRefinery"].includes(o.type)) return ["dispatch", "rally", ...Object.keys(RESOURCE_TRADES)];
  if (sim.fixedForces && sim.canRally(o)) return ["rally"];
  if (sim.canRally(o)) {
    const batch = selected.length === 1 && sim.batchType(o);
    return [...(TYPES[o.type].produces || []), ...(batch ? ["batch","reinforce"] : []), "rally"];
  }
  const units = selected.filter(
    (u) => u.team === "ally" && u.angle !== undefined,
  );
  if (!units.length) return [];
  return [
    "move",
    ...(units.some((u) => TYPES[u.type].strafeDamage) ? ["strafe"] : []),
    ...(units.some((u) => u.type === "transport") ? ["pickup", "unload"] : []),
    ...(units.some((u) => TYPES[u.type].landingCraft)
      ? ["embark", "disembark"]
      : []),
    ...(units.some((u) => TYPES[u.type].flightDeck)
      ? ["launchWing", "recoverWing", "autoLaunch"]
      : []),
    ...(units.some((u) => !TYPES[u.type].loadSize && !u.passengers)
      ? ["attackMove"]
      : []),
    "patrol",
    ...(units.some((u) => TYPES[u.type].loadSize) ? ["haul"] : []),
    ...(units.some((u) => !TYPES[u.type].infantry) && !(sim.fixedForces && sim.operationId === "breakwater") ? ["repair"] : []),
    ...(units.some(u => !TYPES[u.type].fixedWing) ? ["holdPosition"] : []),
    "halt",
  ];
}
function locked(type) {
  if (type === "batch") return sim.batchBlock(selected[0]);
  if (type === "reinforce") return selected[0]?.built ? "" : "Construction in progress";
  if (Object.hasOwn(RESOURCE_TRADES, type)) return sim.tradeBlock(selected[0], type);
  if (PROJECTS[type]) return sim.researchBlock(selected[0], type);
  if (
    type === "launchWing" &&
    !selected.some((u) => TYPES[u.type].flightDeck && u.passengers.length)
  )
    return "No planes on deck";
  if (
    type === "recoverWing" &&
    !selected.some(
      (u) =>
        TYPES[u.type].flightDeck &&
        sim.wingAtSea(u).some((p) => !p.returningToDeck),
    )
  )
    return "No planes to recall";
  if (["pickup", "unload", "embark", "disembark"].includes(type)) {
    const ship = type === "embark" || type === "disembark";
    const transports = selected.filter((u) =>
      ship ? TYPES[u.type].landingCraft : u.type === "transport",
    );
    if (type === "pickup" || type === "embark")
      return transports.some((u) => occupiedSpace(u) < TYPES[u.type].seats)
        ? ""
        : "Transport at capacity";
    return transports.some((u) => u.passengers.length)
      ? ""
      : "No troops aboard";
  }
  if (type === "dispatch")
    return selected[0]?.built ? "" : "Construction in progress";
  if (type === "repair") {
    const damaged = selected.filter(
      (u) => u.angle !== undefined && !TYPES[u.type].infantry && u.hp < u.maxHp,
    );
    if (!damaged.length) return "Selected vehicles are at full health";
    if (!damaged.some((u) => sim.repairStation(u)))
      return "Build the production building for this unit to repair it";
    return "";
  }
  if (orders[type]) return "";
  if (!TYPES[type].buildTime) return sim.productionBlock(selected, type);
  if (!sim.canBuy(type)) return sim.shortfall(type);
  return "";
}
function thumbnail(cv, type, opts = {}) {
  let r = cv.getBoundingClientRect(),
    d = Math.min(devicePixelRatio || 1, 2);
  if (r.width <= 0 || r.height <= 0) return;
  cv.width = Math.round(r.width * d);
  cv.height = Math.round(r.height * d);
  let c = cv.getContext("2d");
  c.scale(d, d);
  let large = TYPES[type].buildTime || ["hq", "enemyHQ"].includes(type),
    size = large
      ? Math.min(r.width / 5.25, r.height / 3.95)
      : Math.min(r.width / 2.1, r.height / 1.48);
  let p = new Painter(
    c,
    size,
    r.width * 0.5,
    r.height * (large || TYPES[type].altitude ? 0.74 : 0.65),
  );
  const tiles = opts.savedTiles || TYPES[type].tiles;
  if (tiles) p.scale *= Math.min(1.55, 5 / (tiles[0] + tiles[1]));
  if (TYPES[type].infantry) p.scale *= 1.55;
  if (TYPES[type].altitude || TYPES[type].naval || type === "heavyTank")
    p.scale *= 0.78;
  if (type === "monitor") p.scale *= 0.78;
  if (TYPES[type].hullLength) p.scale *= 2.4 / TYPES[type].hullLength;
  if (type === "aegis" || type === "colossus") p.scale *= 0.7;
  model(p, type, TYPES[type].trainTime ? {variant: sim.hq.faction, ...opts} : opts);
}
const cardKeys = "1234567890-=[]";
function drawCards(host, types) {
  host.replaceChildren();
  for (const [i, type] of types.entries()) {
    const b = document.createElement("button");
    b.className = "card";
    b.dataset.type = type;
    const order = orders[type];
    if (order) {
      b.innerHTML =
        '<div class="cardart orderart">' +
        icon(order.icon) +
        "<span>" +
        order.key +
        '</span></div><div class="cardname">' +
        order.name +
        '</div><div class="cardcost">' +
        order.hint +
        "</div>";
      b.title =
        type === "halt"
          ? "Stop (X) · Clear current orders"
          : type === "holdPosition" ? "Hold Position (Q) · Stay here and engage targets in range"
          : type === "repair"
            ? "Repair (V) · 1 metal per 8 HP at a compatible producer"
            : type === "recoverWing"
              ? "Recall assigned aircraft (J)"
              : order.name +
                " (" +
                order.key +
                "), then click the battlefield";
    } else {
      const item = sim.rosterStats(type);
      const [m, o] = item.cost;
      b.innerHTML =
        '<div class="cardart"><canvas></canvas><span>' +
        (cardKeys[i] || "") +
        '</span></div><div class="cardname">' +
        item.name +
        '</div><div class="cardcost"><span>' +
        icon("metal") +
        m +
        "</span>" +
        (o ? '<span class="oilcost">' + icon("oil") + o + "</span>" : "") +
        "<small>" +
        (item.trainTime ? sim.trainingTime(type) : item.buildTime || item.seconds) +
        "s</small></div>";
      if (item.faction && item.buildTime) {
        const faction = FACTIONS[item.faction];
        b.classList.add("faction-card");
        b.style.setProperty("--accent", faction.color);
        b.querySelector(".cardname").textContent = faction.name + " · " + item.name;
        const ability = document.createElement("span");
        ability.className = "ability";
        ability.textContent = item.role;
        b.append(ability);
      }
      b.title =
        item.name +
        " · " +
        m +
        " metal" +
        (o ? ", " + o + " oil" : "") +
        (item.role ? " · " + item.role : "");
    }
    if (type === "batch") {
      const item = sim.rosterStats(sim.batchType(selected[0]));
      const [m,o] = batchCost(item.cost);
      b.querySelector(".cardname").textContent = "3 × " + item.name;
      b.querySelector(".cardcost").innerHTML = '<span>' + icon("metal") + m + '</span>' +
        (o ? '<span class="oilcost">' + icon("oil") + o + '</span>' : '') +
        '<small>' + item.trainTime * 2.5 + 's</small>';
      b.title = "Batch (Z) · Train three " + item.name + " units together for " + m + " metal and " + o + " oil";
    }
    if (type === "reinforce")
      b.title = "Reinforce (N) · Automatically pay for another batch whenever the queue is empty. Toggle off to stop.";
    if (type === "holdPosition") {
      const modes = selected.map(u => STANCES[u.variant]?.[u.type]).filter(Boolean);
      if (modes.length) {
        const name = modes[0].stance;
        const label = name === "Braced" ? "Brace armor" : name === "Deployed" ? "Deploy guns" : "Set up repairs";
        b.querySelector(".cardname").textContent = label;
        b.querySelector(".cardcost").textContent = name === "Braced" ? (sim.hasResearch("ally","entrenchment") ? "+5 armor" : "+3 armor") : name === "Deployed" ? "+4 range" : "3 vehicles";
        b.title = label + " (Q) · Hold position. Move or Stop to pack up.";
      }
    }
    if (TYPES[type]?.tiles) {
      const size = document.createElement("small");
      size.className = "footprint-size";
      size.textContent = TYPES[type].tiles.join(" × ");
      b.querySelector(".cardart").append(size);
      b.title += " · " + size.textContent + " tiles";
    }
    if (PROJECTS[type]?.faction) {
      const effect = document.createElement("small");
      effect.className = "research-effect";
      effect.style.color = FACTIONS[PROJECTS[type].faction].color;
      effect.textContent = {entrenchment: "+2 braced", tracking: "10s marks", recycling: "35% salvage"}[type];
      b.querySelector(".cardart").append(effect);
    }
    if (PROJECTS[type]?.attack || PROJECTS[type]?.protection) {
      const effect = document.createElement("small");
      effect.className = "research-effect";
      effect.textContent = PROJECTS[type].attack
        ? "+" + PROJECTS[type].attack + " attack"
        : "+" + PROJECTS[type].protection + " armor";
      b.querySelector(".cardart").append(effect);
    }
    if (TYPES[type]?.trainTime) {
      const u = sim.rosterStats(type);
      if (sim.hq.faction) b.title += " · " + factionFor(sim.hq).name;
      if (u.damage) b.title += " · " + u.damage + " damage";
      if (u.versusStructure) b.title += " · " + u.versusStructure + " vs buildings";
      if (u.baseProtection) b.title += " · " + u.baseProtection + " armor";
      b.title +=
        " · " +
        u.hp +
        " HP · " +
        u.speed +
        " tiles/s" +
        (u.bombRadius ? " · " + u.bombRadius + " tile blast radius" : u.range ? " · " + u.range + " tiles reach" : "");
    }
    if (Object.hasOwn(RESOURCE_TRADES, type)) b.title = order.name + " (" + order.key + ") · " + order.hint;
    if (type === "autoLaunch") b.title = "Toggle automatic fighter defense (C)";
    if (type === "dispatch")
      b.title = "Manage this refinery’s hauler routes (L)";
    if (TYPES[type]?.requires)
      b.title += " · Requires " + requiredResearch(TYPES[type].requires);
    b.dataset.hint = b.title;
    b.onclick = () => action(type);
    host.append(b);
  }
  for (const cv of host.querySelectorAll("canvas")) {
    const type = cv.closest("button").dataset.type;
    thumbnail(cv, PROJECTS[type]?.preview || type);
  }
}
let routeSignature = "";
function showRoutes(open) {
  if (open) {
    showBuild(false);
    showQueue(false);
    cancelMode();
  }
  $("routePanel").hidden = !open;
  routeSignature = "";
  if (open) updateRoutes();
}
function updateRoutes() {
  if ($("routePanel").hidden) return;
  const refinery = selected[0];
  if (
    !["refinery", "seaRefinery"].includes(refinery?.type) ||
    !refinery.built ||
    !sim.facilities.includes(refinery)
  ) {
    showRoutes(false);
    return;
  }
  const trucks = sim.units.filter(
    (u) => TYPES[u.type].loadSize && u.depot === refinery,
  );
  const friendly = sim.sites.filter((s) => s.team === "ally" && !!TYPES[s.type].offshore === !!TYPES[refinery.type].offshore),
    sites = friendly.filter((s) => s.built);
  const label = (site) =>
    TYPES[site.type].name +
    " " +
    (1 + friendly.filter((s) => s.type === site.type).indexOf(site));
  $("siteReserves").textContent = sites.length
    ? sites
        .map((s) => label(s) + " · " + Math.floor(s.reserve) + "/" + s.capacity)
        .join("   /   ")
    : "Build an extractor to collect resources.";
  const host = $("truckRoutes");
  const signature = [
    refinery.id,
    sim.nav?.version,
    sites.map((s) => s.id).join(","),
    trucks.map((t) => t.id).join(","),
  ].join("/");
  if (signature !== routeSignature) {
    routeSignature = signature;
    host.replaceChildren();
    for (const t of trucks) {
      const row = document.createElement("div");
      row.className = "truck-route";
      const name = document.createElement("label"),
        select = document.createElement("select"),
        detail = document.createElement("small");
      name.textContent = TYPES[t.type].name + " " + t.id;
      select.id = "route-" + t.id;
      name.htmlFor = select.id;
      select.add(new Option("Automatic", "auto"));
      for (const site of sites) {
        const option = new Option(label(site), String(site.id));
        option.disabled = !sim.haulReachable(t, site);
        select.add(option);
      }
      select.onchange = () => {
        const site =
          select.value === "auto"
            ? null
            : sim.sites.find((s) => s.id === Number(select.value));
        if (coop.running) {
          sendCoopCommand({kind: "assign", truck: t.id, site: site?.id});
          return;
        }
        if (sim.assign(t, site))
          notify(
            "Hauler " +
              t.id +
              " · " +
              (site ? label(site) : "Automatic collection"),
          );
        updateRoutes();
      };
      row.append(name, select, detail);
      host.append(row);
    }
    if (!trucks.length) host.textContent = "No haulers currently deliver here.";
  }
  for (const [i, t] of trucks.entries()) {
    const row = host.children[i],
      select = row.querySelector("select");
    const choice = t.manual && t.job ? String(t.job.id) : "auto";
    if (select.value !== choice) select.value = choice;
    row.querySelector("small").textContent = t.service
      ? t.serviceStatus
      : t.stopped
        ? "Holding position"
        : t.cargo
          ? "Delivering " + t.cargo + " " + t.cargoType
          : t.job?.loader === t.id
            ? "Loading " + (TYPES[t.job.type].resource || t.job.type)
            : t.job
              ? "Collecting from " + label(t.job)
              : "Awaiting collection";
  }
}
$("closeRoutes").onclick = () => showRoutes(false);
let constructionRows = [];
function updateConstruction() {
  if ($("buildMenu").hidden) return;
  const builds = sim.structures.filter(
    (b) => b.team === "ally" && b.remaining > 0,
  );
  const host = $("activeBuilds");
  host.hidden = !builds.length;
  if (
    constructionRows.length !== builds.length ||
    builds.some((b, i) => constructionRows[i]?.building !== b)
  ) {
    host.replaceChildren();
    if (builds.length) {
      const title = document.createElement("h3");
      title.textContent = "Under construction";
      host.append(title);
    }
    constructionRows = builds.map((building) => {
      const row = document.createElement("div"),
        cv = document.createElement("canvas"),
        time = document.createElement("small");
      row.append(cv, document.createTextNode(TYPES[building.type].name), time);
      host.append(row);
      thumbnail(cv, building.type, { built: true });
      return { building, time };
    });
  }
  for (const { building, time } of constructionRows)
    time.textContent = Math.ceil(building.remaining) + "s left";
}
let queueSignature = "",
  queueJobs = [];
function showQueue(open) {
  if (open) showBuild(false);
  $("queuePanel").hidden = !open;
  $("openQueue").setAttribute("aria-expanded", String(open));
  queueSignature = "";
  queueJobs = [];
  if (open) updateQueue();
}
function updateQueue() {
  const buildings = selected.filter(
    (b) => sim.canRally(b) && TYPES[b.type].produces,
  );
  const count = buildings.reduce((sum, b) => sum + b.queue.length, 0);
  $("openQueue").textContent = "Queue " + count;
  if ($("queuePanel").hidden) return;
  if (!buildings.length) {
    showQueue(false);
    return;
  }
  const signature = buildings
    .map((b) => b.id + ":" + b.built + ":" + b.queue.map((j) => j.id).join(","))
    .join("/");
  if (signature !== queueSignature) {
    queueSignature = signature;
    queueJobs = [];
    const host = $("queueRows");
    host.replaceChildren();
    for (const [i, b] of buildings.entries()) {
      const name =
        TYPES[b.type].panel + (buildings.length > 1 ? " " + (i + 1) : "");
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = name + " · " + b.queue.length + "/5";
      const portrait = document.createElement("canvas");
      portrait.dataset.model = b.type;
      heading.prepend(portrait);
      section.append(heading);
      if (!b.queue.length) {
        const empty = document.createElement("p");
        empty.textContent = b.built ? "Queue empty" : "Under construction";
        section.append(empty);
      }
      for (const [index, job] of b.queue.entries()) {
        const row = document.createElement("div");
        row.className = "queue-job";
        row.innerHTML =
          '<canvas data-model="' +
          job.type +
          '"></canvas><span class="queue-unit">' +
          (job.batch ? "3 × " : "") + TYPES[job.type].name +
          '<small class="queue-refund"></small></span><span class="queue-stage"></span><button type="button">Cancel</button>';
        const cancel = row.querySelector("button");
        cancel.setAttribute(
          "aria-label",
          "Cancel " + TYPES[job.type].name + " at " + name,
        );
        cancel.onclick = () => {
          if (coop.running) {
            sendCoopCommand({kind: "cancel", building: b.id, job: job.id});
            return;
          }
          const refund = sim.cancelProduction(b, job);
          if (refund)
            notify(
              TYPES[job.type].name +
                " canceled · " +
                refund.metal +
                " metal" +
                (refund.oil ? " and " + refund.oil + " oil" : "") +
                " returned",
            );
          ui();
        };
        queueJobs.push({ job, index, row, cancel });
        section.append(row);
      }
      host.append(section);
      for (const cv of section.querySelectorAll("canvas"))
        thumbnail(cv, cv.dataset.model);
    }
  }
  for (const { job, index, row, cancel } of queueJobs) {
    const [metal, oil] = sim.refundFor(job);
    row.querySelector(".queue-refund").textContent =
      "Refund " + metal + " metal" + (oil ? " · " + oil + " oil" : "");
    row.querySelector(".queue-stage").textContent = index
      ? "Waiting"
      : Math.ceil(job.left) + "s left";
    row.style.setProperty(
      "--progress",
      100 * (1 - job.left / (job.duration || TYPES[job.type].trainTime)) + "%",
    );
    cancel.title =
      "Return " + metal + " metal" + (oil ? " and " + oil + " oil" : "");
  }
}
$("openQueue").onclick = () => showQueue($("queuePanel").hidden);
$("closeQueue").onclick = () => showQueue(false);
function cards() {
  const commands = contextTypes();
  const producer =
    !sim.fixedForces && sim.canRally(selected[0]) && TYPES[selected[0].type].produces;
  $("commandTitle").textContent = producer
    ? TYPES[selected[0].type].panel.toUpperCase() + " PRODUCTION"
    : TYPES[selected[0]?.type]?.research
      ? TYPES[selected[0].type].name.toUpperCase() + " RESEARCH"
      : "ORDERS";
  $("selectProducers").hidden = !producer;
  $("openQueue").hidden = !producer;
  $("selectProducers").textContent = producer
    ? "Select " + TYPES[selected[0].type].plural
    : "";
  drawCards($("cards"), commands);
  if (!commands.length)
    $("cards").textContent =
      TYPES[selected[0]?.type]?.defense
        ? "Fires automatically. " + TYPES[selected[0].type].role + "."
        : "Select a friendly unit or building.";
  if (!$("buildMenu").hidden) drawCards($("buildCards"), buildTypes());
}
$("selectProducers").onclick = () => {
  const type = selected[0]?.type;
  const group = sim.facilities.filter(
    (b) => b.type === type && b.team === "ally" && b.built && b.hp > 0,
  );
  if (group.length) choose(group);
  else notify("Construction in progress");
};
function showBuild(open) {
  if (open && sim.fixedForces) return;
  $("buildMenu").hidden = !open;
  $("openBuild").setAttribute("aria-expanded", String(open));
  if (open) {
    showQueue(false);
    showRoutes(false);
    cancelMode();
    drawCards($("buildCards"), buildTypes());
    ui();
  }
}
$("openBuild").onclick = () => showBuild($("buildMenu").hidden);
$("closeBuild").onclick = () => showBuild(false);
$("mapToggle").onclick = () => {
  const opened = document.querySelector(".radar").classList.toggle("expanded");
  $("mapToggle").setAttribute("aria-expanded", String(opened));
  minimap();
};
function cancelMode() {
  if (replayingCommand) return;
  patrolStart = null;
  mode = null;
  touchFootprint = null;
  $("placement").hidden = true;
  canvas.style.cursor = "default";
}
function action(type) {
  if ((paused && !replayingCommand) || sim.end) {
    notify("Resume the operation to issue orders");
    return;
  }
  if (!replayingCommand && mode === type) {
    cancelMode();
    return;
  }
  const reason = locked(type);
  if (reason) {
    notify(reason);
    return;
  }
  if (coop.running && !replayingCommand && instantCoopAction(type)) {
    sendCoopCommand({kind: "action", type});
    return;
  }
  if (type === "batch" || type === "reinforce") {
    const producer = selected[0];
    if (type === "batch") {
      if (sim.trainBatch(producer)) notify("Three units queued");
    } else {
      producer.reinforce = !producer.reinforce;
      notify(producer.reinforce ? "Automatic reinforcements on" : "Automatic reinforcements off");
    }
    ui();
    return;
  }
  if (PROJECTS[type]) {
    if (sim.startResearch(selected[0], type))
      notify(PROJECTS[type].name + " research started");
    ui();
    return;
  }
  if (Object.hasOwn(RESOURCE_TRADES, type)) {
    if (sim.exchange(selected[0], type)) {
      cancelMode();
      notify("Exchanged " + orders[type].hint);
      ui();
    }
    return;
  }
  if (type === "dispatch") {
    showRoutes($("routePanel").hidden);
    return;
  }
  if (type === "autoLaunch") {
    const decks = selected.filter(
      (u) => TYPES[u.type].flightDeck && u.team === "ally",
    );
    const enabled = decks.some((u) => u.autoLaunch === false);
    for (const deck of decks) deck.autoLaunch = enabled;
    cancelMode();
    notify(
      enabled
        ? "Automatic fighter defense enabled"
        : "Automatic fighter defense on hold",
    );
    ui();
    return;
  }
  if (type === "recoverWing") {
    let count = 0;
    for (const deck of selected.filter(
      (u) => TYPES[u.type].flightDeck && u.team === "ally",
    )) {
      deck.autoLaunch = false;
      count += sim.recoverPlanes(deck);
    }
    cancelMode();
    notify(count + " aircraft returning to deck");
    ui();
    return;
  }
  if (type === "holdPosition") {
    sim.holdPosition(selected);
    cancelMode();
    notify(selected.map(u => unitStats(u).stance).find(Boolean) || "Holding position");
    ui();
    return;
  }
  if (type === "halt") {
    sim.stopUnits(selected);
    cancelMode();
    notify("Orders cleared");
    ui();
    return;
  }
  if (type === "repair") {
    cancelMode();
    repairSelection(selected);
    return;
  }
  if (orders[type]) {
    if (!contextTypes().includes(type)) return;
    patrolStart = null;
    mode = type;
    $("placement").textContent =
      orders[type].prompt ||
      (type === "pickup"
        ? "Select friendly infantry or their pickup point"
        : type === "unload"
          ? "Select open ground for the landing"
          : type === "rally"
            ? "Select a rally point"
            : type === "patrol"
              ? "Select the first patrol point"
              : type === "haul"
                ? "Select an operating mine or oil well"
                : "Select " +
                  (type === "attackMove" ? "an attack-move" : "a move") +
                  " destination");
  } else if (TYPES[type].buildTime) {
    const dims = TYPES[type].tiles;
    if (dims) {
      $("placement").textContent =
        TYPES[type].name +
        " · " +
        dims.join(" × ") +
        (TYPES[type].amphibious ? " · Land or water · " + TYPES[type].buildRadius + "-tile build radius" : TYPES[type].offshore
          ? " · Open water within build range"
          : " · Clear tiles within build range");
    } else {
      const options = sim.sites
        .filter((s) => sim.spotted(s) && sim.canPlace(s, type))
        .sort((a, b) => distance(a, sim.hq) - distance(b, sim.hq));
      if (!options.length) {
        notify("No available " + TYPES[type].siteName.toLowerCase());
        return;
      }
      $("placement").textContent =
        "Select the marked " + TYPES[type].siteName.toLowerCase();
      if (
        !options.some((s) => {
          const [x, y] = field.p.screen(s.x, s.y);
          return x > 60 && x < field.w - 60 && y > 90 && y < field.h - 40;
        })
      )
        field.center(options[0]);
    }
    showBuild(false);
    mode = type;
    touchFootprint = null;
  } else {
    if (sim.train(selected, type)) {
      battleAudio.confirm();
      notify(TYPES[type].name + " queued");
    } else notify(sim.productionBlock(selected, type));
    ui();
    return;
  }
  $("placement").textContent += " · Esc to cancel";
  $("placement").hidden = false;
  canvas.style.cursor = "crosshair";
  ui();
}
const groupButtons = [...$("groups").querySelectorAll("button")];
let lastGroup = null;
function assignGroup(slot) {
  notify(
    sim.saveGroup(slot, selected)
      ? "Group " + (slot + 1) + " assigned"
      : "Select friendly units or matching buildings",
  );
  updateGroups();
}
function recallGroup(slot) {
  const members = sim.groupMembers(slot);
  if (!members.length) return false;
  const now = performance.now();
  if (lastGroup?.slot === slot && now - lastGroup.at < 480) {
    const center = members.reduce(
      (p, u) => ({
        x: p.x + u.x / members.length,
        y: p.y + u.y / members.length,
      }),
      { x: 0, y: 0 },
    );
    field.center(center);
  }
  choose(members);
  lastGroup = { slot, at: now };
  return true;
}
function updateGroups() {
  groupButtons.forEach((button, slot) => {
    const members = sim.groupMembers(slot);
    const active =
      members.length > 0 &&
      members.length === selected.length &&
      members.every((u) => selected.includes(u));
    button.classList.toggle("occupied", !!members.length);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      members.length
        ? "Recall group " + (slot + 1) + ", " + members.length + " members"
        : "Assign selection to group " + (slot + 1),
    );
    button.title = members.length
      ? "Recall group " +
        (slot + 1) +
        " · double-click to center · Shift-click to replace"
      : "Save current selection in group " + (slot + 1);
  });
}
groupButtons.forEach((button, slot) => {
  button.onclick = (e) => {
    if (e.shiftKey || !recallGroup(slot)) assignGroup(slot);
  };
});
function choose(arr) {
  showRoutes(false);
  showQueue(false);
  selected = arr;
  if (sim.operation.scenario === "fieldSchool" && arr.some(u => u.team === "ally" && u.type === "tank"))
    sim.hq.missionState.selectedTank = true;
  artKey = "";
  cancelMode();
  cards();
  ui();
}
let suggestedPlot, highlightedControl;
function trainingPlot(type) {
  if (suggestedPlot && suggestedPlot.type === type && sim.footprint(type, suggestedPlot).valid)
    return suggestedPlot;
  for (let radius = 2; radius <= 10; radius++)
    for (let dx = -radius; dx <= radius; dx++)
      for (let dy = -radius; dy <= radius; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const plot = sim.footprint(type, {x: sim.hq.x + dx, y: sim.hq.y + dy});
        if (plot.valid) return suggestedPlot = {...plot, type};
      }
}
function fieldSchoolHint() {
  if (sim.operation.scenario !== "fieldSchool" || sim.end) return {};
  const step = sim.hq.missionState.step;
  const tank = sim.units.find(u => u.team === "ally" && u.type === "tank");
  const well = sim.sites[1];
  const target = (point, label, radius = 1.5) => point ? {point, label, radius} : {};
  const card = type => ({control: document.querySelector('#cards [data-type="' + type + '"]')});
  if (step === 0) return target(tank, "Select tank");
  if (step === 1 || step === 8) {
    const fight = step === 8, destination = sim.operation.locations[Number(fight)];
    if (fight ? sim.hq.missionState.attackOrdered : tank?.goal && distance(tank.goal, destination) < 2) return {};
    if (!selected.some(u => u.team === "ally" && (u.type === "tank" || (fight && u.type === "infantry"))))
      return target(tank, "Select tank");
    const order = fight ? "attackMove" : "move";
    return mode === order ? target(destination, fight ? "Practice target" : "Driving range") : card(order);
  }
  if (step === 2 || step === 3 || step === 6) {
    const type = step === 2 ? "oil" : step === 3 ? "factory" : "barracks";
    if (sim.structures.some(b => b.team === "ally" && b.type === type && (b.built || b.remaining))) return {};
    if (mode === type) return type === "oil" ? target(well, "Build oil well") :
      target(trainingPlot(type), "Place " + TYPES[type].name.toLowerCase(), 2);
    return {control: $("buildMenu").hidden ? $("openBuild") :
      document.querySelector('#buildCards [data-type="' + type + '"]')};
  }
  if (step === 4 || step === 7) {
    const producer = step === 4 ? "factory" : "barracks", unit = step === 4 ? "truck" : "infantry";
    const buildings = sim.facilities.filter(b => b.type === producer && b.team === "ally" && b.built);
    if (buildings.some(b => b.queue.some(job => job.type === unit))) return {};
    if (buildings.some(b => selected.includes(b))) {
      const hint = card(unit);
      hint.instruction = sim.canBuy(unit) ? "Click " + TYPES[unit].name + " in " + TYPES[producer].panel +
        " Production (" + sim.rosterStats(unit).cost[0] + " metal)." : "Wait for a metal delivery. " + TYPES[unit].name + " costs " + sim.rosterStats(unit).cost[0] + " metal.";
      return hint;
    }
    return target(buildings[0], "Select " + TYPES[producer].name.toLowerCase(), 2.7);
  }
  if (step === 5) {
    const trucks = sim.missionUnits("trainingHauler");
    if (trucks.some(u => u.manual && u.job?.type === "oil")) return {};
    if (!trucks.some(u => selected.includes(u))) return target(trucks[0], "Select new hauler");
    return mode === "haul" ? target(well, "Assign oil well") : card("haul");
  }
  return {};
}
function updateTrainingHint() {
  const hint = fieldSchoolHint();
  field.trainingHint = hint.point ? hint : null;
  if (hint.instruction) $("objective").textContent =
    "Drill " + (sim.hq.missionState.step + 1) + "/9 · " + hint.instruction;
  let control = hint.control;
  if (hint.point && field.p && !field.visible(hint.point.x, hint.point.y, 0)) control = $("locateMission");
  if (highlightedControl !== control) {
    highlightedControl?.classList.remove("training-next");
    control?.classList.add("training-next");
    highlightedControl = control;
  }
}
function ui() {
  if (replayingCommand) return;
  if (selected.some((o) => !standing(o) || o.aboard || !sim.spotted(o))) {
    selected = selected.filter((o) => standing(o) && !o.aboard && sim.spotted(o));
    cancelMode();
    cards();
  }
  let o = selected[0];
  $("metal").textContent = Math.floor(sim.metal);
  $("oil").textContent = Math.floor(sim.oil);
  $("units").textContent = sim.units.reduce(
    (total, u) =>
      total + (u.team === "ally" ? 1 + (u.passengers?.length || 0) : 0),
    0,
  );
  $("clock").textContent = matchClock(sim.time);
  $("objective").textContent = sim.objective();
  $("locateMission").hidden = !sim.operation.port && !sim.missionMarkers().length;
  $("locateMission").textContent = sim.operation.port ? "Locate bridge" : "Locate objective";
  const bridgeControl = $("bridgeControl");
  bridgeControl.hidden = !sim.operation.port;
  if (sim.operation.port) {
    bridgeControl.textContent = sim.hq.observedBridgeRaised ? "Lower bridge" : "Raise bridge";
    const operator = sim.bridgeOperator();
    if (operator !== "ally")
      bridgeControl.textContent = operator === "contested" ? "Bridge contested" : "Crew bridge";
    bridgeControl.disabled = paused || operator === "contested";
    bridgeControl.title = "Select infantry to send them to the bridge, then raise or lower the clear span";
  }
  $("threat").hidden = !sim.alert;
  const warning = sim.alert?.label || "";
  if ($("threatLabel").textContent !== warning) $("threatLabel").textContent = warning;
  $("threat").classList.toggle("under-attack", (sim.alert?.priority || 0) > 1);
  $("zoom").textContent = Math.round(field.zoom * 100) + "%";
  $("status").textContent = paused ? "PAUSED" : "LIVE";
  $("selected-count").textContent =
    String(selected.length).padStart(2, "0") + " SELECTED";
  let label = o ? TYPES[o.type].name : "No selection",
    category = o
      ? o.team === "enemy"
        ? (o.hordeBoss ? "HORDE BOSS" : "HOSTILE")
        : o.remaining
          ? "CONSTRUCTION"
          : o.built === false
            ? "DEPOSIT"
            : o.angle !== undefined
              ? "UNIT"
              : "STRUCTURE"
      : "FIELD COMMAND";
  if (o?.built === false && !o.remaining)
    label = (o.team === "neutral" ? "Unclaimed " : "") + TYPES[o.type].siteName;
  if (selected.length > 1) {
    label = selected.length + " " + (TYPES[o.type].plural || (o.built ? "buildings" : "units"));
    category = "CONTROL GROUP";
  }
  $("name").textContent = label;
  if (o?.variant && selected.length === 1) category += " · " + FACTIONS[o.variant].name;
  $("category").textContent = o?.seat != null ? category + " · P" + (o.seat + 1) : category;
  let hp = selected.reduce((s, x) => s + Math.max(x.hp, 0), 0),
    max = selected.reduce((s, x) => s + x.maxHp, 0);
  $("healthtext").textContent = o?.remaining
    ? Math.ceil(hp) + " / " + max + " HP · " + Math.ceil(o.remaining) + "s to completion"
    : o?.built === false
      ? "UNDEVELOPED"
      : o
        ? Math.ceil(hp) + " / " + max + " HP"
        : "Select a unit or structure";
  $("health").style.width =
    (o && (o.remaining || o.built !== false) ? (100 * hp) / max : 0) + "%";
  let detail = "";
  if (selected.length > 1 && TYPES[o.type].produces)
    detail =
      "One per click · Queues " +
      selected.map((b) => b.queue.length + "/5").join(" · ");
  else if (selected.length > 1 && o.built) detail = TYPES[o.type].name;
  else if (selected.length > 1) {
    const marching = selected.filter((u) => u.march && u.goal);
    detail = selected.every(u => u.holdingPosition) ? "Holding position" : marching.length
      ? marching.some((u) => u.march.crossing)
        ? "Filing across bridge"
        : "Moving in formation"
      : "Right-click to issue an order";
  } else if (o?.remaining) detail = "Under construction";
  else if (o === sim.hq) detail = factionFor(sim.hq).trait;
  else if (o?.faction) detail = factionFor(o).name + " · " + factionFor(o).trait;
  else if (o?.type === "pylon") detail = "Build reach " + TYPES.pylon.buildRadius + " tiles · Sight " + sightRadius(o.type) + " tiles";
  else if (o?.type === "refinery") detail = "Receives shipments · Train more haulers at a Vehicle factory";
  else if (o?.type === "seaRefinery") detail = "Receives shipments · Train sea haulers at a Shipyard";
  else if (TYPES[o?.type]?.research)
    detail = o.project
      ? PROJECTS[o.project.key].name +
        " · " +
        Math.ceil(o.project.left / sim.researchRate(o)) +
        "s remaining"
      : TYPES[o.type].role;
  else if (TYPES[o?.type]?.defense) detail = TYPES[o.type].role;
  else if (sim.fixedForces && o?.type === "factory") detail = "Repair outpost · 32 HP/s";
  else if (o?.built && TYPES[o.type].produces)
    detail = o.queue.length
      ? "Queue " +
        o.queue.length +
        "/5 · " +
        (o.queue[0].batch ? "3 × " : "") + TYPES[o.queue[0].type].name +
        " " +
        Math.ceil(o.queue[0].left) +
        "s"
      : TYPES[o.type].role || "Ready for production";
  else if (o?.built)
    detail =
      Math.floor(o.reserve) +
      " / " +
      o.capacity +
      " stored · " +
      (o.loader ? "Loading" : "Extracting");
  else if (o?.built === false)
    detail = "Build a " + TYPES[o.type].name.toLowerCase() + " here";
  else if (o?.patrol) detail = "Patrolling";
  else if (o?.holdingPosition) detail = unitStats(o).stance || "Holding position";
  else if (o?.retaliation) detail = "Returning fire";
  else if (o?.stopped) detail = "Stopped";
  else if (o?.service)
    detail = o.serviceStatus + " · " + TYPES[o.service.type].name;
  else if (TYPES[o?.type]?.loadSize)
    detail = o.cargo
      ? "Returning · " + o.cargo + " " + o.cargoType
      : o.job?.loader === o.id
        ? "Loading " + (TYPES[o.job.type].resource || o.job.type)
        : o.job
          ? "Hauling " + (TYPES[o.job.type].resource || o.job.type)
          : o.type === "seaHauler" && !o.depot
            ? "Waiting for a reachable sea refinery"
            : "Ready";
  else if (o)
    detail =
      o.team === "enemy"
        ? (o.seat == null ? "Northern garrison" : "Rival commander")
        : o.goal || o.order?.hp > 0
          ? o.order?.hp > 0
            ? "Attacking"
            : o.movement === "attackMove"
              ? "Attack moving"
              : "Moving"
          : TYPES[o.type].role || "Standing by";
  if (selected.length === 1 && TYPES[o?.type]?.turnRate && !o.service) {
    if (o.strafe)
      detail =
        o.strafe.phase === "approach"
          ? "Lining up ground pass"
          : o.strafe.phase === "outbound"
            ? "Leaving strafing pass"
            : "Strafing ground targets";
    else if (o.airTarget?.hp > 0)
      detail =
        o.passLeft > 0
          ? "Flying through attack pass"
          : "Pursuing " + TYPES[o.airTarget.type].name;
    else if (o.carrierDefense) detail = "Flying carrier air cover";
    else if (!o.goal)
      detail = o.stopped ? "Circling · holding fire" : "Circling on station";
  }
  if (selected.length === 1 && o?.returningToDeck)
    detail = "Returning to carrier";
  if (selected.length === 1 && o?.passengers) {
    const stats = TYPES[o.type];
    const activity = o.holdingPosition ? "Holding position · " : o.service
      ? o.serviceStatus + " · "
      : o.mission === "pickup"
        ? "En route to pickup · "
        : o.mission === "unload"
          ? "En route to landing · "
          : "";
    detail =
      activity +
      (stats.flightDeck
        ? o.passengers.length +
          " / " +
          stats.seats +
          " on deck · " +
          sim.wingAtSea(o).length +
          " airborne"
        : stats.landingCraft
          ? occupiedSpace(o) +
            " / " +
            stats.seats +
            " cargo · " +
            o.passengers.length +
            " units aboard"
          : o.passengers.length + " / " + stats.seats + " aboard");
  }
  if (selected.length === 1 && TYPES[o?.type]?.flightDeck && o.replacements?.length) {
    const [job, ...waiting] = o.replacements;
    detail = "Rebuilding " + TYPES[job.type].name + " · " + Math.ceil(job.left) + "s" +
      (waiting.length ? " · " + waiting.length + " queued" : "") + " · " + detail;
  }
  if (o?.march && o.goal && !o.retaliation && selected.length === 1)
    detail = o.march.crossing ? "Forming bridge column" : "Moving in formation";
  if (selected.length === 1 && o?.waypoints?.length)
    detail += " · " + o.waypoints.length + " queued";
  if (selected.length === 1 && TYPES[o?.type]?.bombRadius)
    detail += " · Overhead drop · Blast radius " + unitStats(o).bombRadius + " tiles";
  else if (selected.length === 1 && TYPES[o?.type]?.range)
    detail +=
      " · " +
      (TYPES[o.type].fieldRepair
        ? "Repair"
        : TYPES[o.type].heal
          ? "Heal"
          : "Fire") +
      " range " +
      unitStats(o).range +
      " tiles";
  if (selected.length === 1 && TYPES[o?.type]?.trainTime) {
    const attack = TYPES[o.type].damage && sim.researchBonus(o, "attack"),
      plating =
        (unitStats(o).baseProtection || 0) +
        sim.researchBonus(o, "protection");
    if (TYPES[o.type].airDefense) detail += " · AA range " + TYPES[o.type].airDefense.range + " tiles";
    if (attack) detail += " · +" + attack + " attack";
    if (plating) detail += " · " + plating + " armor";
  }
  if (selected.length === 1 && o?.swarmingUntil > sim.time) detail += " · Swarm fire";
  if (selected.length === 1 && o?.designated?.[sim.hq.id] > sim.time) detail += " · Designated";
  if (o?.reinforce && selected.length === 1) detail += " · Reinforcing";
  $("detail").textContent = detail;
  updateConstruction();
  updateQueue();
  updateRoutes();
  updateGroups();
  const k =
    (o?.type || "") +
    o?.built +
    o?.team +
    (o?.variant || "") +
    (o?.holdingPosition || "") +
    (o?.passengers?.length ?? "") +
    $("portrait").clientWidth +
    "x" +
    $("portrait").clientHeight;
  if (k !== artKey) {
    artKey = k;
    const cv = $("portrait");
    if (o) thumbnail(cv, o.type, o);
    else cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
  }
  document.querySelectorAll(".card").forEach((b) => {
    b.classList.toggle("active", mode === b.dataset.type);
    const reason = locked(b.dataset.type);
    b.classList.toggle("disabled", Boolean(reason));
    b.setAttribute("aria-disabled", String(Boolean(reason)));
    b.title = b.dataset.hint + (reason ? " · " + reason : "");
    if (b.dataset.type === "reinforce") {
      const on = !!selected[0]?.reinforce;
      b.querySelector(".cardcost").textContent = on ? "Repeating" : "Repeat off";
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    if (b.dataset.type === "autoLaunch") {
      const decks = selected.filter((u) => TYPES[u.type].flightDeck);
      const armed = decks.filter((u) => u.autoLaunch !== false).length;
      b.querySelector(".cardcost").textContent =
        armed === decks.length ? "Enabled" : armed ? "Mixed" : "On hold";
      b.setAttribute(
        "aria-pressed",
        armed === decks.length ? "true" : armed ? "mixed" : "false",
      );
    }
    const required = TYPES[b.dataset.type]?.requires;
    if (required)
      b.querySelector(".cardcost small").textContent = sim.hasResearch(
        "ally",
        required,
      )
        ? sim.trainingTime(b.dataset.type) + "s"
        : "Locked";
    if (PROJECTS[b.dataset.type]) {
      const project = selected[0]?.project;
      b.querySelector(".cardcost small").textContent = sim.hasResearch(
        "ally",
        b.dataset.type,
      )
        ? "Done"
        : project?.key === b.dataset.type
          ? Math.ceil(project.left / sim.researchRate(selected[0])) + "s left"
          : Math.ceil(PROJECTS[b.dataset.type].seconds / sim.researchRate(selected[0])) + "s";
    }
  });
  updateTrainingHint();
  while (sim.events.length) notify(sim.events.shift());
  if (performance.now() > messageUntil) $("message").textContent = "";
}
function paintMapTerrain(g, p, w, h, operation, raised = false) {
  g.fillStyle = "#29352b";
  g.fillRect(0, 0, w, h);
  p.c = g;
  p.poly(
    [
      [MAP.left, MAP.top],
      [MAP.right, MAP.top],
      [MAP.right, MAP.bottom],
      [MAP.left, MAP.bottom],
    ],
    operation.overviewLand || "#47523f",
  );
  g.clip();
  for (let v = MAP.left; v <= MAP.right; v += 10)
    p.line([v, MAP.top], [v, MAP.bottom], "#59634f", 0.06);
  for (let v = MAP.top; v <= MAP.bottom; v += 10)
    p.line([MAP.left, v], [MAP.right, v], "#59634f", 0.06);
  p.water(operation, 0, operation.overviewWater || (operation.coastal ? "#5f8687" : "#738f83"));
  for (const mesa of operation.mesas || []) p.poly(mesa, "#ce9c6f");
  for (const road of operation.roads)
    for (let j = 1; j < road.length; j++)
      p.line(road[j - 1], road[j], "#9b977a", operation.port?.ring === road ? 1.8 : 0.35);
  if (operation.port) {
    for (const r of bridgeSpans(operation.port)) {
      for (const side of [-1,1]) {
        const bank = r.x + side*r.w/2;
        p.line([bank,r.y],[raised ? bank-side*2.4 : r.x,r.y], "#e6ba74", 2.6);
      }
    }
  }
}
function minimap() {
  const cv = $("mini"),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2),
    key = [w, h, d, sim.operationId, sim.layout, sim.operation.canyon, sim.operation.port?.spans?.length, sim.operation.eastShore, sim.hq.observedBridgeRaised].join("/"),
    c = cv.getContext("2d"),
    p = radarProjection(w, h);
  if (key !== radarKey) {
    radarKey = key;
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
    radarBg = document.createElement("canvas");
    radarBg.width = cv.width;
    radarBg.height = cv.height;
    const g = radarBg.getContext("2d");
    g.scale(d, d);
    paintMapTerrain(g, p, w, h, sim.operation, sim.hq.observedBridgeRaised);
    for (const o of field.map.things) {
      const [x, y] = p.screen(o.x, o.y);
      g.fillStyle = o.type === "pine" ? "#334332" : "#737965";
      g.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  c.setTransform(d, 0, 0, d, 0, 0);
  c.drawImage(radarBg, 0, 0, w, h);
  field.drawFog(c, p);
  field.drawResourceMarkers(c, p, true);
  for (const o of [...sim.structures, ...sim.units]) {
    if (!standing(o) || !sim.spotted(o) || (TYPES[o.type].extractionRate && !o.built && !o.remaining)) continue;
    const [x, y] = p.screen(o.x, o.y),
      r = o.angle === undefined ? 2 : 1.5;
    c.fillStyle =
      o.team === "neutral"
        ? "#edcd70"
        : o.team === "enemy"
          ? "#e39c76"
          : o.built === false
            ? "#d9bd7a"
            : "#c4ddb1";
    if (o.seat != null) c.fillStyle = COMMANDER_COLORS[o.seat];
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const focus =
    selected.length === 1 && selected[0].team === "ally" ? selected[0] : null;
  const dest = focus?.strafe?.aim || focus?.rally || focus?.goal;
  if (dest) {
    const [sx, sy] = p.screen(focus.x, focus.y),
      [x, y] = p.screen(dest.x, dest.y);
    c.save();
    c.strokeStyle = "#e1d191";
    c.setLineDash([2, 2]);
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(x, y);
    c.stroke();
    c.setLineDash([]);
    c.strokeRect(x - 2, y - 2, 4, 4);
    c.restore();
  }
  for (const mark of field.objectiveMarkers()) {
    const [x, y] = p.screen(mark.x, mark.y);
    c.beginPath();
    c.arc(x, y, 4, 0, Math.PI * 2);
    c.strokeStyle = field.trainingHint ? "#ffda70" : "#8ce9f2";
    c.lineWidth = 1.5;
    c.stroke();
  }
  if (sim.alert && (sim.alert.priority <= 1 || !sim.attackZones.length)) {
    const [x, y] = p.screen(sim.alert.x, sim.alert.y);
    c.beginPath();
    c.arc(x, y, 4 + (sim.time % 1.2) * 4, 0, Math.PI * 2);
    c.strokeStyle = "#ffc294";
    c.lineWidth = 1.5;
    c.stroke();
  }
  const corners = [
    [0, 0],
    [field.w, 0],
    [field.w, field.h],
    [0, field.h],
  ].map(([x, y]) => {
    const q = field.inverse(x, y);
    return p.screen(q.x, q.y);
  });
  p.c = c;
  p.shape(corners, "#c4dda515", "#d3e6c3", 1);
  paintAttackZones(c, p, sim, 5);
}
const mini = $("mini");
function miniGround(e) {
  const r = mini.getBoundingClientRect();
  const q = radarProjection(r.width, r.height).groundPoint(
    e.clientX - r.left,
    e.clientY - r.top,
  );
  return q.x >= MAP.left &&
    q.x <= MAP.right &&
    q.y >= MAP.top &&
    q.y <= MAP.bottom
    ? q
    : null;
}
function panMini(e) {
  const q = miniGround(e);
  if (q) field.center(q);
}
mini.oncontextmenu = (e) => e.preventDefault();
mini.onpointerdown = (e) => {
  if (paused || sim.end) return;
  const q = miniGround(e);
  if (!q) return;
  const hasMapOrder = [
    "rally",
    "move",
    "attackMove",
    "patrol",
    "pickup",
    "unload",
    "embark",
    "disembark",
    "launchWing",
    "strafe",
  ].includes(mode);
  if (e.button === 2 || (e.button === 0 && hasMapOrder)) {
    e.preventDefault();
    if (mode && !hasMapOrder) {
      cancelMode();
      return;
    }
    if (mode === "patrol" && e.button === 2) {
      cancelMode();
      return;
    }
    if (order(q, null, mode || "context", e.shiftKey) !== false) cancelMode();
  } else if (e.button === 0) {
    mini.setPointerCapture(e.pointerId);
    panMini(e);
  }
};
mini.onpointermove = (e) => {
  if (mini.hasPointerCapture(e.pointerId) && e.buttons & 1) panMini(e);
};
$("bridgeControl").onclick = () => {
  if (paused) return;
  if (coop.running && !replayingCommand) { sendCoopCommand({kind:"bridge"}); return; }
  if (sim.bridgeOperator() === "ally") sim.bridgeOrder();
  else {
    const crew = selected.filter(u => u.team === "ally" && TYPES[u.type].infantry && u.hp > 0 && !u.aboard);
    const port = sim.operation.port;
    if (!crew.length) notify("Select infantry first. Train infantry at a barracks.");
    else {
      for (const station of [port.house, port.eastHouse].filter(Boolean)) {
        const group = crew.filter(u => (port.eastHouse && u.x > port.deck.x ? port.eastHouse : port.house) === station);
        if (group.length) sim.command(group, {x:station.x, y:station.y+1.5}, null, "move");
      }
      notify("Infantry moving to bridge controls");
    }
  }
  ui();
};
let markerIndex = 0;
$("locateMission").onclick = () => {
  if (sim.operation.port) { field.center(sim.operation.port.deck); return; }
  const marks = field.objectiveMarkers();
  if (marks.length) field.center(marks[markerIndex++ % marks.length]);
};
$("threat").onclick = () => {
  if (sim.alert) field.center(sim.alert);
};
function coords(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function pick(p) {
  for (const o of field.labels.slice().reverse()) {
    if (!sim.spotted(o)) continue;
    let [x, y, w, h] = o.labelRect || [];
    if (p.x >= x && p.x < x + w && p.y >= y && p.y < y + h) return o;
  }
  const ground = field.inverse(p.x, p.y + field.scale * 0.3);
  let best = null,
    score = 1;
  for (let o of [...sim.structures, ...sim.units]) {
    if (!standing(o) || !sim.spotted(o)) continue;
    let base = o.type === "hq" || o.type === "enemyHQ",
      unit = o.angle !== undefined;
    let [x, y] = field.p.screen(
      o.x,
      o.y,
      base ? 0.62 : unit ? unitAltitude(o) + 0.24 : 0.3,
    );
    let w = unit ? (TYPES[o.type].infantry ? 0.28 : 0.8) : base ? 2.3 : 1.4;
    let h = unit ? 0.46 : base ? 1.38 : 1.05;
    let hullOffset = 0;
    if (TYPES[o.type].hullLength) {
      // Test the projected hull segment so a click near the bow selects the ship.
      const reach = TYPES[o.type].hullLength * 0.45;
      const [bx, by] = field.p.screen(
        o.x + reach * Math.cos(o.angle),
        o.y + reach * Math.sin(o.angle),
        0.24,
      );
      const dx = bx - x,
        dy = by - y;
      const along = bound(
        ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy || 1),
        -1,
        1,
      );
      hullOffset = 0.04 * along * along;
      x += along * dx;
      y += along * dy;
    }
    let v =
      ((x - p.x) / Math.max(8, w * field.scale)) ** 2 +
      ((y - p.y) / Math.max(9, h * field.scale)) ** 2 +
      hullOffset;
    const dims = o.savedTiles || TYPES[o.type].tiles;
    if (dims) {
      const baseHit = Math.max(
        Math.abs(ground.x - o.x) / (dims[0] / 2),
        Math.abs(ground.y - o.y) / (dims[1] / 2),
      );
      v = Math.min(baseHit, (v * 6) / (dims[0] * dims[1]));
    }
    if (v < score) {
      best = o;
      score = v;
    }
  }
  return best;
}
function repairSelection(units, station) {
  const sent = units.filter((u) => sim.requestRepair(u, station));
  if (sent.length) {
    notify(
      sent.length === 1
        ? TYPES[sent[0].type].name + " returning for repair"
        : sent.length + " vehicles returning for repair",
    );
    ui();
  }
  return sent.length;
}
function order(ground, obj, kind = "context", append = false) {
  if ((paused && !replayingCommand) || sim.end) return;
  if (coop.running && !replayingCommand && (kind !== "patrol" || patrolStart)) {
    sendCoopCommand({kind: "order", order: kind, ground, target: obj?.id, append,
      patrol: patrolStart && {x: patrolStart.x, y: patrolStart.y}});
    return true;
  }
  if (
    selected.length &&
    selected.every((o) => sim.canRally(o)) &&
    (kind === "rally" || kind === "context")
  ) {
    for (const building of selected) sim.setRally(building, ground);
    notify("Rally point set");
    return;
  }
  let units = selected.filter(
    (o) => o.team === "ally" && o.angle !== undefined,
  );
  if (!units.length) {
    notify("Select a hauler or combat unit first");
    return;
  }
  if (kind === "patrol") {
    point = { ...ground, until: performance.now() + 700 };
    if (!patrolStart) {
      patrolStart = { ...ground, until: Infinity };
      $("placement").textContent = "Select the second patrol point · Esc to cancel";
      return false;
    }
    sim.command(units, patrolStart, null, "patrol", false, ground);
    battleAudio.confirm();
    notify("Patrol route set");
    return true;
  }
  const groundTarget =
    obj?.team === "enemy" &&
    TYPES[obj.type].trainTime &&
    !TYPES[obj.type].altitude &&
    !TYPES[obj.type].naval;
  if (kind === "strafe" || (kind === "context" && groundTarget && !append)) {
    const aim = groundTarget ? obj : ground;
    const strafers = units.filter(
      (u) =>
        TYPES[u.type].strafeDamage &&
        (kind === "strafe" || TYPES[u.type].airOnly),
    );
    if (strafers.length) {
      for (const u of strafers) sim.startStrafe(u, aim);
      point = { x: aim.x, y: aim.y, until: performance.now() + 700 };
      notify("Strafing pass ordered");
      units = units.filter((u) => !strafers.includes(u));
    }
    if (kind === "strafe" || !units.length) return strafers.length > 0;
  }
  if (kind === "launchWing") {
    const target = obj?.team === "enemy" ? obj : null;
    const count = units
      .filter((u) => TYPES[u.type].flightDeck)
      .reduce((n, u) => n + sim.launchWing(u, target || ground, target), 0);
    notify(count + " aircraft launched");
    return count > 0;
  }
  if (
    kind === "context" &&
    obj?.team === "ally" &&
    TYPES[obj.type].flightDeck &&
    units.some((u) => TYPES[u.type].fixedWing)
  ) {
    const count = sim.recoverPlanes(obj, units);
    notify(
      count ? count + " aircraft returning to deck" : "No available deck slots",
    );
    return count > 0;
  }
  const transports = units.filter(
    (u) => u.type === "transport" || TYPES[u.type].landingCraft,
  );
  const directPickup =
    kind === "context" &&
    obj?.team === "ally" &&
    transports.length === units.length &&
    transports.some((u) => cargoSpace(u, obj) > 0);
  if (
    directPickup ||
    ["pickup", "unload", "embark", "disembark"].includes(kind)
  ) {
    const mission =
      kind === "unload" || kind === "disembark" ? "unload" : "pickup";
    const eligible = transports.filter((u) =>
      directPickup
        ? cargoSpace(u, obj) > 0
        : kind === "embark" || kind === "disembark"
          ? TYPES[u.type].landingCraft
          : u.type === "transport",
    );
    const dest =
      mission === "pickup" &&
      obj?.team === "ally" &&
      eligible.some((u) => cargoSpace(u, obj) > 0)
        ? obj
        : ground;
    if (!eligible.filter((u) => sim.airlift(u, dest, mission)).length) {
      notify(
        eligible.some((u) => TYPES[u.type].landingCraft)
          ? "Choose clear land close to the shore"
          : mission === "unload"
            ? "Choose open land for a loaded transport"
            : "No seats available",
      );
      return false;
    }
    point = { x: dest.x, y: dest.y, until: performance.now() + 700 };
    notify(
      mission === "pickup"
        ? "Transport dispatched to pickup"
        : "Transport dispatched to landing",
    );
    return true;
  }
  if (
    kind === "context" &&
    obj?.team === "ally" &&
    obj.built &&
    TYPES[obj.type].produces &&
    repairSelection(units, obj)
  )
    return;
  if (
    kind === "context" &&
    obj?.team === "enemy" &&
    (TYPES[obj.type].altitude || units.some((u) => TYPES[u.type].airOnly))
  ) {
    units = units.filter((u) => canEngage(u, obj) ||
      (TYPES[u.type].airDefense && TYPES[obj.type].altitude && !obj.aboard));
    if (!units.length) {
      notify("Selected units cannot engage this target");
      return;
    }
  }
  let dest = kind === "context" && obj?.team === "enemy" ? obj : ground;
  if (kind === "haul") units = units.filter((u) => TYPES[u.type].loadSize);
  sim.command(units, dest, obj, kind === "haul" ? "context" : kind, append);
  battleAudio.confirm();
  point = { ...dest, until: performance.now() + 700 };
  notify(
    append
      ? "Waypoint ordered"
      : kind === "attackMove"
        ? "Attack Move order received"
        : (kind === "context" || kind === "haul") &&
            sim.sites.includes(obj) &&
            obj.built &&
            units.every((u) => TYPES[u.type].loadSize)
          ? units.some(u => u.job === obj) ? "Hauling route assigned" : "Choose a reachable extractor for this hauler"
          : kind === "context" && obj?.team === "enemy"
            ? "Attack order received"
            : "Move order received",
  );
}
function instantCoopAction(type) {
  return !!(Object.hasOwn(RESOURCE_TRADES, type) || PROJECTS[type] || TYPES[type]?.trainTime ||
    ["batch", "reinforce", "autoLaunch", "recoverWing", "holdPosition", "halt", "repair"].includes(type));
}
function sendCoopCommand(command) {
  coop.submit({...command, units: selected.map(o => o.id)});
}
function applyCoopCommand(cmd, mine) {
  if (!cmd || !Array.isArray(cmd.units) || sim.end) return;
  const entities = new Map([...sim.structures, ...sim.units].map(o => [o.id, o]));
  const ally = id => {
    const o = entities.get(id);
    return o?.team === "ally" && standing(o) && !o.aboard ? o : null;
  };
  const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= MAP.left && p.x <= MAP.right && p.y >= MAP.top && p.y <= MAP.bottom;
  const selection = selected, patrol = patrolStart, marker = point;
  let built, feedback;
  selected = [...new Set(cmd.units.map(ally).filter(Boolean))];
  replayingCommand = true;
  try {
    if (cmd.kind === "order" && validPoint(cmd.ground) &&
        (cmd.order === "context" || contextTypes().includes(cmd.order)) &&
        (cmd.order !== "patrol" || validPoint(cmd.patrol))) {
      patrolStart = cmd.patrol;
      const target = entities.get(cmd.target);
      order(cmd.ground, target && sim.spotted(target) ? target : null, cmd.order, cmd.append === true);
    } else if (cmd.kind === "action" && contextTypes().includes(cmd.type) && instantCoopAction(cmd.type)) {
      feedback = locked(cmd.type);
      if (!feedback) {
        action(cmd.type);
        if (Object.hasOwn(RESOURCE_TRADES, cmd.type)) feedback = "Exchanged " + orders[cmd.type].hint;
      }
    } else if (cmd.kind === "build" && buildTypes().includes(cmd.type) && validPoint(cmd.ground)) {
      const site = TYPES[cmd.type].tiles ? cmd.ground : sim.sites.find(s => s.id === cmd.site && sim.spotted(s));
      built = sim.build(site, cmd.type);
      if (built) field.dirty = true;
      feedback = built ? TYPES[cmd.type].name + " construction started" : "Construction unavailable at this site";
    } else if (cmd.kind === "bridge" && sim.operation.port) {
      $("bridgeControl").onclick();
    } else if (cmd.kind === "assign") {
      const truck = ally(cmd.truck), site = ally(cmd.site);
      if (truck && TYPES[truck.type].loadSize && (!cmd.site || sim.sites.includes(site)))
        sim.assign(truck, site);
    } else if (cmd.kind === "cancel") {
      const building = ally(cmd.building), job = building?.queue?.find(j => j.id === cmd.job);
      if (job) sim.cancelProduction(building, job);
    }
  } finally {
    replayingCommand = false;
    selected = selection;
    patrolStart = patrol;
    if (!mine) point = marker;
  }
  if (mine && built) choose([built]);
  if (mine && feedback) notify(feedback);
}
function click(p, e) {
  const o = pick(p);
  if (mode) {
    if (e.button === 2) {
      cancelMode();
      return;
    }
    if (orders[mode]) {
      if (
        mode === "haul" &&
        (!sim.sites.includes(o) || !o.built || o.team !== "ally")
      ) {
        notify("Select an operating mine or oil well");
        return;
      }
      if (order(field.inverse(p.x, p.y), o, mode, e.shiftKey) !== false)
        cancelMode();
    } else {
      const onGrid = TYPES[mode].tiles;
      const site = onGrid ? sim.footprint(mode, field.inverse(p.x, p.y)) : o;
      if (
        onGrid &&
        e.pointerType === "touch" &&
        site.valid &&
        (!touchFootprint ||
          touchFootprint.col !== site.col ||
          touchFootprint.row !== site.row)
      ) {
        touchFootprint = site;
        cursor = p;
        notify("Tap the footprint again to build");
        return;
      }
      if (coop.running && !paused) {
        if (!site || (onGrid && !site.valid)) return notify("Choose a valid construction site");
        sendCoopCommand({kind: "build", type: mode, ground: {x: site.x, y: site.y}, site: o?.id});
        return;
      }
      const built = !paused && sim.build(site, mode);
      if (built) {
        field.dirty = true;
        battleAudio.confirm();
        notify(TYPES[mode].name + " construction started");
        cancelMode();
        choose([built]);
      } else
        notify(
          onGrid && TYPES[mode].offshore
            ? "Place the entire footprint on clear water within friendly build range"
            : onGrid
              ? "Use clear tiles within friendly build range and leave the exit open"
              : "Select the marked " + TYPES[mode].siteName.toLowerCase(),
        );
    }
    return;
  }
  if (
    e.button === 0 &&
    o?.team === "ally" &&
    (o.angle !== undefined || o.built || o.remaining || sim.canRally(o))
  ) {
    const now = performance.now();
    if (lastPick?.id === o.id && now - lastPick.at < 450) {
      const group = sim.nearbyUnits(o);
      lastPick = null;
      if (group.length) {
        choose(group);
        notify(group.length + " nearby selected");
      } else notify("No friendly units nearby");
      return;
    }
    lastPick = { id: o.id, at: now };
  } else lastPick = null;
  if (
    e.button === 2 ||
    (e.pointerType === "touch" &&
      selected.some((u) => u.angle !== undefined && u.team === "ally") &&
      (!o ||
        o.team === "enemy" ||
        (sim.sites.includes(o) &&
          o.built &&
          selected.some((u) => TYPES[u.type].loadSize))))
  ) {
    order(field.inverse(p.x, p.y), o, "context", e.shiftKey);
    return;
  }
  if (o) {
    if (e.shiftKey && o.team === "ally" && TYPES[o.type].produces) {
      choose([
        ...new Set([
          ...selected.filter((b) => b.team === "ally" && b.type === o.type),
          o,
        ]),
      ]);
    } else if (e.shiftKey && o.team === "ally" && o.angle !== undefined) {
      choose([
        ...new Set([
          ...selected.filter((u) => u.team === "ally" && u.angle !== undefined),
          o,
        ]),
      ]);
    } else choose([o]);
  } else choose([]);
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (drag) return;
  showBuild(false);
  cursor = coords(e);
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  const p = coords(e);
  drag = {
    start: p,
    additive: e.shiftKey,
    last: p,
    id: e.pointerId,
    pan: e.button === 1 || e.altKey || e.pointerType === "touch",
    moved: false,
  };
};
canvas.onpointerleave = () => {
  if (!touchFootprint) cursor = null;
};
canvas.onpointermove = (e) => {
  cursor = coords(e);
  if (!drag || drag.id !== e.pointerId) return;
  let p = coords(e),
    d = Math.hypot(p.x - drag.start.x, p.y - drag.start.y);
  if (d > 5) drag.moved = true;
  if (drag.moved) {
    if (drag.pan) {
      let a = field.inverse(drag.last.x, drag.last.y),
        b = field.inverse(p.x, p.y);
      field.pan(a.x - b.x, a.y - b.y);
    } else {
      box = {
        x: Math.min(p.x, drag.start.x),
        y: Math.min(p.y, drag.start.y),
        w: Math.abs(p.x - drag.start.x),
        h: Math.abs(p.y - drag.start.y),
      };
    }
  }
  drag.last = p;
};
canvas.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  let p = coords(e);
  if (!drag.moved && e.button !== 1) click(p, e);
  else if (box && !mode) {
    const inside = (o, height) => {
      const [x, y] = field.p.screen(o.x, o.y, height);
      return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
    };
    let group = sim.units.filter(u => u.team === "ally" && u.hp > 0 && !u.aboard &&
      inside(u, unitAltitude(u) + 0.2));
    const additive = drag.additive || e.shiftKey;
    const priorUnits = selected.filter(u => u.team === "ally" && u.angle !== undefined);
    if (additive && (group.length || priorUnits.length))
      group = [...new Set([...priorUnits, ...group])];
    else if (!group.length) {
      const byType = new Map();
      for (const b of sim.structures) {
        if (b.team !== "ally" || !b.built || b.hp <= 0 || !inside(b, 0)) continue;
        if (!byType.has(b.type)) byType.set(b.type, []);
        byType.get(b.type).push(b);
      }
      if (additive && selected[0]?.team === "ally" && selected[0].built) {
        group = [...new Set([...selected, ...(byType.get(selected[0].type) || [])])];
      } else {
        for (const matches of byType.values())
          if (matches.length > group.length) group = matches;
      }
    }
    if (!additive || group.length) choose(group);
  }
  drag = null;
  box = null;
};
canvas.onpointercancel = () => {
  drag = null;
  box = null;
};
function zoom(n, anchor) {
  field.zoomBy(n, anchor);
  field.size();
  ui();
}
canvas.onwheel = (e) => {
  e.preventDefault();
  const p = coords(e);
  zoom(e.deltaY < 0 ? 0.1 : -0.1, field.inverse(p.x, p.y));
};
$("zin").onclick = () => zoom(0.1);
$("zout").onclick = () => zoom(-0.1);
$("home").onclick = () => {
  const target = sim.homeAnchor;
  if (target) { field.center(target); choose([target]); }
};
function dialog(title, body, actions) {
  const d = $("dialog");
  $("dismiss").hidden = false;
  $("dialogtitle").textContent = title;
  $("dialogbody").innerHTML = body;
  const ac = $("dialogactions");
  ac.replaceChildren();
  for (let [name, fn] of actions) {
    let b = document.createElement("button");
    b.textContent = name;
    b.onclick = fn;
    ac.append(b);
  }
  if (!d.open) d.showModal();
  keys.clear();
}
function resume() {
  if (sim.end) return;
  paused = false;
  battleAudio.setQuiet(document.hidden);
  last = performance.now();
  requestFrame();
  $("dialog").close();
  $("pause").innerHTML = icon("pause");
  $("pause").setAttribute("aria-label", "Pause game");
  ui();
}
function stop() {
  paused = true;
  battleAudio.setQuiet(true);
  $("pause").innerHTML = icon("play");
  $("pause").setAttribute("aria-label", "Resume game");
  ui();
}
function checkpointKey(id) {
  return "iron-basin.checkpoint.v1." + id;
}
function checkpointNote(message) {
  let note = $("checkpointNote");
  if (!note) {
    note = document.createElement("p");
    note.id = "checkpointNote";
    note.setAttribute("role", "status");
    $("dialogbody").append(note);
  }
  note.textContent = message;
}
function saveCheckpoint() {
  try {
    const text = packCheckpoint(sim, {
      camera: { x: field.cx, y: field.cy, zoom: field.zoom },
      selection: selected,
    });
    localStorage.setItem(checkpointKey(sim.operationId), text);
    pauseMenu();
    checkpointNote("Checkpoint saved on this device.");
  } catch {
    checkpointNote(
      "This browser could not save the checkpoint. Your operation is still paused.",
    );
  }
}
function loadCheckpoint(id) {
  let saved;
  try {
    saved = unpackCheckpoint(localStorage.getItem(checkpointKey(id)));
    if (saved.battle.operationId !== id) throw new Error("Operation mismatch");
  } catch {
    checkpointNote(
      "This checkpoint could not be read. You can resume your current operation.",
    );
    return;
  }
  enterOperation(saved.battle, saved.terrain, saved.camera, saved.selection);
  notify(saved.battle.operation.name + " checkpoint loaded");
}
function checkpointAction(id) {
  try {
    const text = localStorage.getItem(checkpointKey(id));
    if (!text) return null;
    const raw = JSON.parse(text);
    if (raw.operation !== id || !Number.isFinite(raw.state?.time))
      throw new Error();
    return [
      "Continue " + OPERATIONS[id].name + " · " + matchClock(raw.state.time),
      () => loadCheckpoint(id),
    ];
  } catch {
    return null;
  }
}
function matchClock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function pauseMenu() {
  if (coop.running) return coop.show();
  if (sim.end) return;
  stop();
  dialog(
    "Operation paused",
    "<p>Save one checkpoint per operation on this device. Saving again replaces that operation’s checkpoint.</p>",
    [
      ["Resume", resume],
      ["Save checkpoint", saveCheckpoint],
      ...[checkpointAction(sim.operationId)].filter(Boolean),
      ["Restart operation", confirmRestart],
      ["Choose operation", operationMenu],
    ],
  );
}
function confirmRestart() {
  dialog(
    "Restart " + sim.operation.name + "?",
    "<p>This will reset your units, buildings, and resource stockpiles.</p>",
    [
      ["Restart", restart],
      ["Back", pauseMenu],
    ],
  );
}
function resultMenu() {
  const rows = [
    ["Metal delivered", "metalDelivered"],
    ["Oil delivered", "oilDelivered"],
    ["Units produced", "produced"],
    ["Units lost", "lost"],
  ];
  const summary =
    '<table class="results"><thead><tr><th>After action</th><th>Your base</th><th>Enemy</th></tr></thead><tbody>' +
    rows
      .map(
        ([label, key]) =>
          "<tr><th>" +
          label +
          "</th><td>" +
          sim.stats.ally[key] +
          "</td><td>" +
          sim.stats.enemy[key] +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>";
  dialog(
    sim.end,
    "<p>" +
      sim.operation.name +
      " · " +
      (versus.match ? sim.players.length + " commanders · " : PRESSURES[sim.pressure].name + " pressure · ") +
      Math.floor(sim.time / 60) +
      "m " +
      Math.floor(sim.time % 60) +
      "s</p>" +
      (sim.operation.scenario === "lastLight" ? "<p>Waves cleared · " + sim.hq.missionState.cleared + "</p>" : "") +
      summary,
    coop.running
      ? [["Lobby", () => { $("dialog").close(); coop.show(); }]]
      : [["Play again", restart], ["Choose operation", operationMenu]],
  );
  $("dismiss").hidden = true;
}
function operationMenu() {
  if (coop.running) return coop.show();
  stop();
  dialog(
    "Choose operation",
    "<p>New commander? Start with Field School. Choose a mission below to deploy, or continue a saved operation.</p>",
    Object.keys(OPERATIONS).map(checkpointAction).filter(Boolean),
  );
  const pressure = document.createElement("div");
  pressure.className = "pressure-setting";
  pressure.innerHTML =
    '<label for="pressureMode">Enemy pressure</label><select id="pressureMode"></select><small></small>';
  const select = pressure.querySelector("select");
  for (const [id, difficulty] of Object.entries(PRESSURES))
    select.add(new Option(difficulty.name, id));
  select.value = sim.pressure;
  const describe = () => {
    pressure.querySelector("small").textContent = PRESSURES[select.value].description;
  };
  select.onchange = describe;
  describe();
  const picker = factionPicker("operationFaction", sim.hq.faction || "ironclad");
  $("dialogbody").append(picker.row, pressure);
  const cards = document.createElement("div");
  cards.className = "operation-list";
  const roster = Object.entries(OPERATIONS).sort(([,a],[,b]) => Number(!!b.scenario) - Number(!!a.scenario));
  for (const [id, op] of roster) {
    if (id === "fieldSchool" || id === "foothold") {
      const heading = document.createElement("h3");
      heading.textContent = op.scenario ? "Training and specialist missions" : "Skirmishes";
      cards.append(heading);
    }
    const button = document.createElement("button");
    button.innerHTML =
      '<canvas class="operation-preview" aria-hidden="true"></canvas><span class="operation-number">OPERATION ' +
      op.number +
      "</span><strong>" +
      op.name +
      "</strong><span>" +
      op.brief +
      "</span><b>Deploy →</b>";
    button.setAttribute("aria-label", "Deploy to " + op.name);
    const preview = button.querySelector("canvas");
    preview.width = 312;
    preview.height = 164;
    const context = preview.getContext("2d"),
      projection = radarProjection(preview.width, preview.height);
    paintMapTerrain(context, projection, preview.width, preview.height, op);
    context.fillStyle = "#e5ca76";
    const deposits = [...op.frontier, ...(op.deposits || []), ...(op.expansionSurvey || [])].map(([, x, y]) => [x, y]);
    for (const [wx, wy] of op.fixedForces ? [] : [...deposits, ...(op.nearbyFields || nearbyFields[id])]) {
      const [x, y] = projection.screen(wx, wy);
      context.fillRect(x - 1, y - 1, 2, 2);
    }
    for (const [point, color] of [
      [id === "breakwater" ? {x:12,y:4} : id === "coldStart" ? {x:-9,y:3} : (op.home || BASE), "#cde8ac"],
      [id === "breakwater" ? op.locations[0] : op.enemy, "#efae8a"],
    ]) {
      const [x, y] = projection.screen(point.x, point.y);
      context.fillStyle = color;
      context.fillRect(x - 3, y - 3, 6, 6);
    }
    button.onclick = () => startOperation(id, select.value, picker.select.value);
    cards.append(button);
  }
  $("dialogbody").append(cards);
}
function restart() {
  startOperation(sim.operationId);
}
function startOperation(id, pressure = sim.pressure, faction = sim.hq.faction) {
  const battle = new Battle(id, pressure);
  setFaction(battle, faction);
  const terrain = generateTerrain(battle);
  battle.nav = new Navigation(battle, terrain.things);
  const home = battle.homeAnchor;
  const center = battle.fixedForces || battle.operation.home ? home : { x:-0.18, y:-1.33 };
  enterOperation(battle, terrain, { x:center.x, y:center.y, zoom:1 }, [home]);
  notify(sim.operation.name + " underway");
}
function enterOperation(battle, terrain, camera, selection) {
  if (!battle.hq.faction) setFaction(battle, "ironclad");
  sim = battle;
  const id = sim.operationId;
  field.sim = sim;
  field.map = terrain;
  const url = new URL(location.href);
  if (id === "foothold") url.searchParams.delete("operation");
  else url.searchParams.set("operation", id);
  if (sim.pressure === "standard") url.searchParams.delete("pressure");
  else url.searchParams.set("pressure", sim.pressure);
  if (sim.hq.faction) url.searchParams.set("faction", sim.hq.faction);
  history.replaceState(null, "", url);
  updateMission();
  field.cx = camera.x;
  field.cy = camera.y;
  field.zoom = camera.zoom;
  field.dirty = true;
  field.labels = [];
  point = cursor = drag = box = null;
  ended = false;
  cancelMode();
  showBuild(false);
  lastPick = lastGroup = null;
  choose(selection);
  resume();
}
function updateMission() {
  $("vsArmy").hidden = !versus.match;
  $("openBuild").hidden = sim.fixedForces;
  const homeLabel = sim.fixedForces ? (sim.operationId === "coldStart" ? "Center on repair outpost" : "Center on fleet") : "Center on HQ";
  $("home").title = homeLabel + " (H)";
  $("home").setAttribute("aria-label",homeLabel);
  markerIndex = 0;
  $("operationNumber").textContent = versus.match ? "VERSUS · P" + (sim.seat + 1) : "OPERATION " + sim.operation.number;
  if (!sim.fixedForces) $("operationNumber").textContent += " · " + factionFor(sim.hq).name;
  $("operationName").textContent = sim.operation.name;
  $("mapName").textContent = sim.operation.name;
  $("operations").title =
    "Choose operation · " + PRESSURES[sim.pressure].name + " pressure";
}
$("vsArmy").onclick = () => choose(sim.units.filter(u =>
  u.team === "ally" && u.hp > 0 && !u.aboard && !TYPES[u.type].loadSize));
$("operations").onclick = operationMenu;
function manual() {
  if (sim.end) return;
  if (!coop.running) stop();
  dialog("Field manual", "", [["Return to field", resume]]);
  $("dialogbody").append($("manualContent").content.cloneNode(true));
  const producer = $("rosterProducer");
  const preview = $("rosterFaction");
  if (sim.fixedForces) preview.add(new Option("Mission units", ""));
  for (const id of FACTION_IDS) preview.add(new Option(FACTIONS[id].name, id));
  preview.value = sim.hq.faction || "";
  for (const type of ["factory", "barracks", "helipad", "shipyard"]) {
    producer.add(
      new Option(
        TYPES[type].name + (type === "shipyard" ? " · Coastal operations" : ""),
        type,
      ),
    );
  }
  function showSpecialists() {
    const special = !!TYPES[producer.value]?.faction;
    if (TYPES[producer.lastElementChild.value].faction) producer.lastElementChild.remove();
    const type = FACTIONS[preview.value]?.building;
    if (type) producer.add(new Option(TYPES[type].name, type, false, special));
  }
  showSpecialists();
  const current = selected[0]?.type;
  const source = TYPES[current]?.produces ? current :
    Object.keys(TYPES).find(type => TYPES[type].produces?.includes(current));
  if (TYPES[source]?.faction) {
    preview.value = TYPES[source].faction;
    showSpecialists();
  }
  if (source) producer.value = source;
  const display = () => {
    const body = $("rosterBody"),
      roles = $("rosterRoles");
    body.replaceChildren();
    roles.replaceChildren();
    for (const type of TYPES[producer.value].produces) {
      const u = ROSTERS[preview.value]?.[type] || TYPES[type],
        row = body.insertRow(),
        name = document.createElement("th");
      name.scope = "row";
      name.textContent = u.name;
      row.append(name);
      for (const value of [
        u.cost.join(" / "),
        u.trainTime + "s",
        u.hp,
        u.bombRadius ? "Overhead" : u.range ?? "—",
      ])
        row.insertCell().textContent = value;
      const line = document.createElement("p"),
        label = document.createElement("b");
      label.textContent = u.name + " · ";
      let description = u.role + ". " + u.speed + " tiles/s.";
      const mode = STANCES[preview.value]?.[type];
      if (mode) description += " Q · " + mode.stance + " (" +
        (mode.stance === "Braced" ? "+3 armor" : mode.stance === "Repair station" ? "3 patients at range 5" : "range " + mode.range + " with splash") + ").";
      if (preview.value === "farwatch" && SPOTTERS.has(type)) description += " Hits mark targets for 6 seconds.";
      if (preview.value === "farwatch" && PRECISION.has(type)) description += " Deals 35% more damage to marked targets.";
      if (preview.value === "guild" && SWARM.has(type)) description += " Swarm fire with 5 nearby fighters.";
      if (preview.value === "guild" && BATCHES[producer.value] === type) description += " Z orders three at once.";
      if (u.requires)
        description += " Requires " + requiredResearch(u.requires) + ".";
      if (u.damage)
        description += " " + u.damage + " damage every " + u.reload + "s.";
      if (u.baseProtection)
        description +=
          " Absorbs " + u.baseProtection + " damage per hit before research.";
      if (u.pulseHeal) description += " Restores " + u.pulseHeal + " HP every 10 seconds.";
      if (u.bombRadius) description += " Blast radius " + u.bombRadius + " tiles.";
      if (u.splash)
        description +=
          " Other surface enemies within " +
          u.splash +
          " tiles of impact take half damage before armor.";
      if (u.dualTarget)
        description += " Hits another eligible enemy in range when available.";
      if (u.versusTank) description += " " + u.versusTank + " vs armor.";
      if (u.versusAir) description += " " + u.versusAir + " vs air.";
      if (u.versusNaval) description += " " + u.versusNaval + " vs vessels.";
      if (u.turnRate)
        description +=
          " Banks through firing passes. Select the fighter to see its forward firing cone.";
      if (u.strafeDamage)
        description +=
          " S orders a single ground pass with up to three bursts of " +
          u.strafeDamage +
          " damage. " +
          (u.airOnly
            ? "Automatic fire targets aircraft."
            : "Focus fire makes repeated passes against surface targets.");
      else if (u.airOnly) description += " Engages aircraft only.";
      if (u.flightDeck)
        description +=
          " Launch the interceptor and strike aircraft with F and click a destination. J recalls the wing and holds automatic launches. C toggles automatic fighter defense. Right-click the carrier with friendly fixed-wing planes to fill up to four slots.";
      else if (u.landingCraft)
        description +=
          " G picks up friendly troops at a clear beach. U unloads them on a beach. The hold has eight spaces. Infantry use one, supply trucks use two and armored vehicles use three.";
      else if (u.seats)
        description +=
          " Press G and click near friendly infantry to pick up. Press U and click open land to unload.";
      if (u.versusInfantry)
        description += " " + u.versusInfantry + " vs infantry.";
      if (u.versusStructure)
        description += " " + u.versusStructure + " vs buildings.";
      if (u.fieldRepair)
        description +=
          " Restores up to " +
          u.fieldRepair +
          (u.naval
            ? " vessel HP per metal every "
            : " vehicle HP per metal every ") +
          u.reload +
          "s.";
      if (u.heal)
        description +=
          " Restores " + u.heal + " infantry HP every " + u.reload + "s.";
      if (u.altitude) description += " Flies over water and buildings.";
      if (u.airDefense)
        description += " Independent anti-air gun deals " + u.airDefense.damage +
          " damage every " + u.airDefense.reload + "s within " + u.airDefense.range + " tiles.";
      line.append(label, description);
      roles.append(line);
    }
  };
  preview.onchange = () => {
    showSpecialists();
    display();
  };
  producer.onchange = display;
  display();
}
$("pause").onclick = () => (paused ? resume() : pauseMenu());
$("help").onclick = manual;
$("manual").onclick = manual;
function closeDialog() {
  if (sim.end) resultMenu();
  else resume();
}
$("dismiss").onclick = closeDialog;
$("dialog").oncancel = (e) => {
  e.preventDefault();
  closeDialog();
};
addEventListener("keydown", (e) => {
  if ($("lobby").open || e.target instanceof HTMLSelectElement) return;
  const k = e.key.toLowerCase();
  if ($("dialog").open) {
    if (k === " " && e.target.tagName !== "BUTTON" && !sim.end) {
      e.preventDefault();
      resume();
    }
    return;
  }
  const number = /^Digit([1-4])$/.exec(e.code);
  if (number && !e.metaKey) {
    const slot = +number[1] - 1;
    const fieldShortcut =
      $("buildMenu").hidden &&
      !(
        selected[0] &&
        (TYPES[selected[0].type].produces || TYPES[selected[0].type].research)
      );
    if (
      e.ctrlKey ||
      e.altKey ||
      (fieldShortcut && sim.groupMembers(slot).length)
    ) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.ctrlKey) assignGroup(slot);
        else if (!recallGroup(slot))
          notify("Group " + (slot + 1) + " is empty");
      }
      return;
    }
  }
  if (k === " " && e.target.tagName === "BUTTON") return;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))
    e.preventDefault();
  keys.add(k);
  if (e.repeat) return;
  if (k === "escape") {
    cancelMode();
    showBuild(false);
    showQueue(false);
    showRoutes(false);
  }
  if (k === "b") showBuild($("buildMenu").hidden);
  if (k === " ") pauseMenu();
  if (k === "h") $("home").click();
  if (k === "?" || k === "f1") {
    e.preventDefault();
    manual();
  }
  const command = Object.keys(orders).find(
    (type) =>
      orders[type].key.toLowerCase() === k && contextTypes().includes(type),
  );
  if (command) action(command);
  if (k.length === 1 && cardKeys.includes(k)) {
    let type = ($("buildMenu").hidden ? contextTypes() : buildTypes())[
      cardKeys.indexOf(k)
    ];
    if (type) action(type);
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => {
  keys.clear();
  drag = null;
  box = null;
});
function requestFrame() {
  if (!frameId && !document.hidden) frameId = requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", () => {
  battleAudio.setQuiet(document.hidden || paused);
  if (document.hidden) {
    cancelAnimationFrame(frameId);
    frameId = 0;
    keys.clear();
  } else {
    last = performance.now();
    requestFrame();
  }
});
function frame(now) {
  frameId = 0;
  if (document.hidden) return;
  let dt = bound((now - last) / 1000, 0, 0.08);
  last = now;
  if (!paused && !document.hidden) {
    if (!coop.running) sim.tick(dt);
    battleAudio.update(sim, field);
    if (sim.end && !ended) {
      ended = true;
      stop();
      resultMenu();
    }
  }
  let x = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0),
    y = (keys.has("arrowdown") ? 1 : 0) - (keys.has("arrowup") ? 1 : 0);
  if (x || y)
    field.pan(((x + y) * dt * 5) / field.zoom, ((y - x) * dt * 5) / field.zoom);
  field.render(selected, mode, box, mode === "patrol" && patrolStart ? patrolStart : point, cursor);
  if (now - lastUI > 150) {
    ui();
    minimap();
    lastUI = now;
  }
  if (!paused) requestFrame();
}
if (sim.fixedForces || sim.operation.home) field.center(sim.homeAnchor);
updateMission();
cards();
new ResizeObserver(() => {
  artKey = "";
  cards();
  ui();
  requestFrame();
}).observe($("dock"));
new ResizeObserver(requestFrame).observe($("arena"));
requestFrame();

if (query.has("multiplayer")) coop.show();
