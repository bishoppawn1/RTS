"use strict";
const RESOURCE_TRADES = {
  buyOil: {from: "metal", cost: 60, to: "oil", amount: 20},
  buyMetal: {from: "oil", cost: 20, to: "metal", amount: 40},
};
const FACTIONS = {
  ironclad: {name: "Ironclad", trait: "Brace armor and deploy repair crawlers with Q", building: "bastion", color: "#ffb064"},
  farwatch: {name: "Farwatch", trait: "Mark targets with scouts and deploy artillery with Q", building: "observatory", battery: "siegeBattery", color: "#74e5ee"},
  guild: {name: "Foundry Guild", trait: "Queue batches, rally swarms and salvage wrecks", building: "forge", color: "#f4da70"},
};
const FACTION_IDS = Object.keys(FACTIONS);
function factionFor(hq) {
  return Object.hasOwn(FACTIONS, hq.faction) ? FACTIONS[hq.faction] : FACTIONS.ironclad;
}
const TYPES = {
  bastion: {
    faction: "ironclad", name: "Bastion", panel: "Bastion", plural: "bastions", tiles: [3, 2],
    cost: [220, 0], buildTime: 14, hp: 900, effectRadius: 7, produces: ["warden", "lifeline"],
    role: "Restores 20 HP to friendly units within 7 tiles every 8 seconds",
  },
  observatory: {
    faction: "farwatch", name: "Siege works", panel: "Siege works", plural: "siege works", tiles: [3, 2],
    cost: [180, 0], buildTime: 12, hp: 520, produces: ["outrider", "kite"],
    role: "Trains Lancer siege vehicles and Kite aircraft",
  },
  siegeBattery: {
    faction: "farwatch", name: "Siege battery", tiles: [2, 2],
    cost: [200, 0], buildTime: 14, hp: 520, defense: "ground",
    range: 13, damage: 34, versusStructure: 80, reload: 4, splash: 1.8,
    role: "Bombards ground targets within 13 tiles, especially buildings",
  },
  forge: {
    faction: "guild", name: "Turbo forge", panel: "Turbo forge", plural: "turbo forges", tiles: [3, 2],
    cost: [210, 0], buildTime: 13, hp: 680, effectRadius: 8, produces: ["riveter", "arcRover"],
    role: "Speeds up research at friendly labs within 8 tiles by 25%",
  },
  warden: {
    name: "Warden", role: "Heavy armor absorbs 7 damage per hit", baseProtection: 7,
    armor: true, cost: [205, 40], hp: 460, trainTime: 14, speed: 1.1, range: 5.8, damage: 28, reload: 1.8,
  },
  lifeline: {
    name: "Lifeline", role: "Restores 24 HP to other friendly units within 7 tiles every 10 seconds",
    armor: true, cost: [155, 30], hp: 170, trainTime: 10, speed: 1.7, range: 4, damage: 8, reload: 1.4, pulseHeal: 24,
  },
  outrider: {
    name: "Lancer", role: "Mobile siege vehicle with long reach against buildings",
    cost: [170, 35], hp: 125, trainTime: 10, speed: 1.65, sight: 12, range: 9, damage: 16, versusStructure: 52, reload: 2.8,
  },
  kite: {
    name: "Kite", role: "Air support that engages two targets from 8 tiles away",
    cost: [195, 65], hp: 150, trainTime: 12, altitude: 1.7, speed: 2.65, sight: 18,
    antiAir: true, dualTarget: true, range: 8, damage: 14, reload: 1.4,
  },
  riveter: {
    name: "Riveter", role: "Repairs friendly vehicles for 14 HP per metal",
    armor: true, cost: [75, 10], hp: 95, trainTime: 4, speed: 2.2, range: 4, fieldRepair: 14, reload: 1.2,
  },
  arcRover: {
    name: "Arc rover", role: "Hits up to three ground targets per volley",
    armor: true, cost: [125, 30], hp: 130, trainTime: 6, speed: 2, range: 5.8, damage: 16, salvoTargets: 3, reload: 1.5,
  },
  hq: { name: "Command HQ", hp: 1600 },
  enemyHQ: { name: "Enemy outpost", hp: 820 },
  refinery: {
    name: "Refinery",
    cost: [150, 0],
    hp: 640,
    buildTime: 10,
    tiles: [3, 2],
  },
  barracks: {
    name: "Barracks",
    cost: [110, 0],
    hp: 520,
    buildTime: 8,
    tiles: [3, 2],
    plural: "barracks",
    panel: "Barracks",
    produces: [
      "infantry",
      "rocketeer",
      "gunner",
      "medic",
      "mechanic",
      "marksman",
      "breacher",
      "skirmisher",
      "aaTrooper",
      "surgeon",
    ],
  },
  factory: {
    name: "Vehicle factory",
    cost: [190, 0],
    hp: 760,
    buildTime: 14,
    tiles: [4, 3],
    plural: "factories",
    panel: "Factory",
    produces: [
      "truck",
      "lightTank",
      "tank",
      "heavyTank",
      "scoutCar",
      "flakCarrier",
      "siegeGun",
      "tankDestroyer",
      "recoveryCrawler",
      "guardTank",
      "colossus",
    ],
  },
  shipyard: {
    name: "Shipyard",
    tiles: [4, 3],
    offshore: true,
    coastal: true,
    cost: [175, 20],
    hp: 660,
    buildTime: 12,
    plural: "shipyards",
    panel: "Shipyard",
    produces: [
      "seaHauler",
      "patrolBoat",
      "monitor",
      "torpedoBoat",
      "tender",
      "frigate",
      "destroyer",
      "battleship",
      "cutter",
      "rocketBarge",
      "missileCruiser",
      "carrier",
      "landingShip",
      "leviathan",
    ],
  },
  pylon: {
    name: "Construction pylon",
    role: "Extends construction and reveals terrain on land or water",
    buildTime: 12,
    cost: [60, 0],
    hp: 340,
    tiles: [1, 1],
    buildRadius: 18,
    sight: 26,
    amphibious: true,
  },
  carrier: {
    name: "Aircraft carrier",
    role: "Mobile flight deck with an interceptor and a strike aircraft",
    cost: [640, 225],
    hp: 850,
    trainTime: 32,
    naval: true,
    airDefense: { range: 8, damage: 24, reload: 1.6 },
    hullLength: 5.8,
    seats: 4,
    flightDeck: true,
    speed: 0.72,
    requires: "carrierAviation",
  },
  landingShip: {
    name: "Landing ship",
    role: "Ferries infantry and armored vehicles between beaches",
    cost: [200, 55],
    hp: 330,
    trainTime: 13,
    naval: true,
    airDefense: { range: 5, damage: 9, reload: 1.6 },
    seats: 8,
    landingCraft: true,
    pickupRange: 2.2,
    speed: 1.35,
    requires: "amphibiousLift",
  },
  patrolBoat: {
    name: "Patrol boat",
    cost: [130, 45],
    hp: 210,
    trainTime: 8,
    naval: true,
    airDefense: { range: 7.2, damage: 20, reload: 1.65 },
    speed: 1.65,
    range: 7.2,
    damage: 20,
    reload: 1.65,
    role: "Coastal fire support",
  },
  monitor: {
    name: "Coastal monitor",
    cost: [230, 85],
    hp: 325,
    trainTime: 14,
    naval: true,
    airDefense: { range: 6, damage: 15, reload: 1.6 },
    speed: 0.82,
    range: 8.8,
    damage: 30,
    versusStructure: 70,
    reload: 3.4,
    role: "Shore bombardment",
  },
  helipad: {
    name: "Helipad",
    cost: [200, 25],
    hp: 540,
    buildTime: 12,
    tiles: [3, 3],
    plural: "helipads",
    panel: "Helipad",
    produces: [
      "helicopter",
      "transport",
      "interceptor",
      "strikeJet",
      "gunship",
      "medevac",
      "maritimePlane",
      "twinTail",
      "aegis",
      "bomber",
    ],
  },
  surgeon: {
    name: "Field surgeon",
    role: "Treats up to three wounded infantry per cycle",
    cost: [115, 20],
    hp: 65,
    trainTime: 9,
    infantry: true,
    speed: 1.03,
    range: 3.2,
    heal: 10,
    patients: 3,
    reload: 1.5,
    requires: "fieldTriage",
  },
  twinTail: {
    turnRate: 3.9,
    strafeDamage: 16,
    fixedWing: true,
    name: "Twin-tail fighter",
    role: "Engages two aircraft per volley",
    cost: [240, 95],
    hp: 260,
    trainTime: 14,
    altitude: 2.2,
    airOnly: true,
    antiAir: true,
    speed: 4.8,
    range: 7.4,
    damage: 30,
    reload: 0.65,
    dualTarget: true,
    requires: "flightCoordination",
  },
  breacher: {
    name: "Breacher",
    role: "Close-range infantry for attacking structures",
    cost: [70, 0],
    hp: 100,
    trainTime: 6,
    infantry: true,
    speed: 0.96,
    range: 3.8,
    damage: 9,
    versusStructure: 26,
    reload: 1.35,
  },
  skirmisher: {
    name: "Skirmisher",
    role: "Fast infantry for scouting and flanking",
    cost: [40, 0],
    hp: 47,
    trainTime: 3,
    infantry: true,
    speed: 1.65,
    range: 4.2,
    damage: 6,
    reload: 0.85,
  },
  aaTrooper: {
    name: "Air-defense trooper",
    role: "Foot-mobile air defense",
    cost: [75, 5],
    hp: 68,
    trainTime: 6,
    infantry: true,
    airOnly: true,
    antiAir: true,
    speed: 1.07,
    range: 7.5,
    damage: 26,
    reload: 1.65,
  },
  recoveryCrawler: {
    name: "Recovery crawler",
    role: "Armored repair vehicle for tanks and haulers",
    cost: [125, 15],
    hp: 185,
    trainTime: 8,
    armor: true,
    speed: 0.94,
    range: 3,
    fieldRepair: 10,
    reload: 1.5,
  },
  guardTank: {
    name: "Guard tank",
    role: "Close escort with built-in plating",
    cost: [165, 40],
    hp: 225,
    trainTime: 9,
    armor: true,
    speed: 0.96,
    range: 5.2,
    damage: 12,
    versusInfantry: 20,
    reload: 1.1,
    baseProtection: 3,
  },
  medevac: {
    name: "Medevac helicopter",
    role: "Treats infantry across terrain",
    cost: [145, 45],
    hp: 150,
    trainTime: 9,
    altitude: 1.35,
    speed: 1.95,
    range: 3.7,
    heal: 17,
    reload: 1.35,
  },
  maritimePlane: {
    fixedWing: true,
    name: "Maritime patrol plane",
    role: "Long-range air support against ships",
    cost: [185, 55],
    hp: 225,
    trainTime: 11,
    altitude: 1.75,
    speed: 3.6,
    range: 7.3,
    damage: 15,
    versusNaval: 52,
    reload: 1.65,
  },
  cutter: {
    name: "Harbor cutter",
    role: "Cheap, quick coastal patrol",
    cost: [80, 0],
    hp: 105,
    trainTime: 5,
    naval: true,
    airDefense: { range: 5.1, damage: 8, reload: 1 },
    speed: 2.2,
    range: 5.1,
    damage: 8,
    versusInfantry: 14,
    reload: 1,
  },
  rocketBarge: {
    name: "Rocket barge",
    role: "Bombards clusters of surface enemies",
    cost: [195, 55],
    hp: 215,
    trainTime: 12,
    naval: true,
    airDefense: { range: 5.5, damage: 12, reload: 1.65 },
    speed: 0.77,
    range: 8.2,
    damage: 30,
    splash: 1.45,
    reload: 3.3,
  },
  missileCruiser: {
    name: "Missile cruiser",
    role: "Engages two targets per volley",
    cost: [395, 135],
    hp: 535,
    trainTime: 22,
    naval: true,
    airDefense: { range: 10, damage: 42, reload: 1.4 },
    hullLength: 4.7,
    speed: 1.02,
    range: 9.2,
    damage: 26,
    reload: 2.55,
    dualTarget: true,
    requires: "heavyHulls",
  },
  turret: {
    name: "Defense turret",
    role: "Engages ground units and buildings",
    cost: [135, 0],
    hp: 390,
    buildTime: 9,
    tiles: [1, 1],
    defense: "ground",
    range: 7.4,
    damage: 22,
    versusTank: 32,
    reload: 1.65,
  },
  shoreBattery: {
    name: "Shore battery", role: "Engages ships in the channel", tiles: [1, 1],
    hp: 390, defense: "shore", range: 9.1, damage: 16, reload: 2.4,
  },
  airTurret: {
    name: "Air-defense turret", role: "Engages aircraft",
    tiles: [1, 1], cost: [145, 0], hp: 360, buildTime: 10,
    defense: "air", range: 9.5, damage: 30, reload: 1.5,
  },
  seaTurret: {
    name: "Sea-defense battery", role: "Engages ships and aircraft from an offshore platform",
    tiles: [2, 2], coastal: true, offshore: true, cost: [210, 35], hp: 680,
    buildTime: 14, defense: "sea", range: 14, damage: 30, versusNaval: 65, reload: 2.4,
  },
  armory: {
    name: "Armory",
    role: "Ground vehicle weapons, plating and chassis",
    research: true,
    cost: [185, 30],
    hp: 480,
    buildTime: 12,
    tiles: [3, 2],
  },
  infantrySchool: {
    name: "Infantry school",
    role: "Infantry training and protection",
    research: true,
    cost: [105, 0],
    hp: 390,
    buildTime: 9,
    tiles: [2, 2],
  },
  avionicsLab: {
    name: "Avionics lab",
    role: "Aircraft weapons and gunship designs",
    research: true,
    cost: [160, 35],
    hp: 430,
    buildTime: 12,
    tiles: [3, 2],
  },
  navalBureau: {
    name: "Naval bureau",
    role: "Ship protection and capital ship designs",
    research: true,
    coastal: true,
    cost: [160, 30],
    hp: 460,
    buildTime: 12,
    tiles: [3, 2],
  },
  tankDestroyer: {
    name: "Tank destroyer",
    role: "Long-range anti-armor vehicle",
    cost: [205, 60],
    hp: 170,
    trainTime: 11,
    armor: true,
    speed: 1.12,
    range: 8.2,
    damage: 14,
    versusTank: 54,
    reload: 2.55,
    requires: "advancedChassis",
  },
  marksman: {
    name: "Marksman",
    role: "Long-range infantry specialist",
    cost: [90, 5],
    hp: 55,
    trainTime: 7,
    infantry: true,
    speed: 1.05,
    range: 8.4,
    damage: 9,
    versusInfantry: 28,
    reload: 2.1,
    requires: "precisionTraining",
  },
  siegeGun: {
    name: "Siege gun",
    role: "Long-range fire against buildings",
    cost: [235, 65],
    hp: 165,
    trainTime: 13,
    armor: true,
    speed: 0.76,
    range: 9.4,
    damage: 19,
    versusStructure: 60,
    reload: 3.1,
    requires: "advancedChassis",
  },
  gunship: {
    name: "Assault gunship",
    role: "Armored helicopter for close air support",
    cost: [245, 95],
    hp: 280,
    trainTime: 15,
    altitude: 1.45,
    speed: 1.58,
    range: 6.5,
    damage: 23,
    versusInfantry: 34,
    reload: 1.05,
    requires: "assaultAviation",
  },
  frigate: {
    name: "Escort frigate",
    role: "Fleet air defense",
    cost: [255, 75],
    hp: 365,
    trainTime: 15,
    naval: true,
    airDefense: { range: 9, damage: 39, reload: 1.65 },
    hullLength: 3.5,
    speed: 1.38,
    range: 8.1,
    damage: 19,
    reload: 1.65,
  },
  destroyer: {
    name: "Destroyer",
    role: "Hunts ships and escorts the battle line",
    cost: [345, 105],
    hp: 510,
    trainTime: 19,
    naval: true,
    airDefense: { range: 8.9, damage: 28, reload: 1.8 },
    hullLength: 4.3,
    speed: 1.23,
    range: 8.9,
    damage: 28,
    versusNaval: 62,
    reload: 2.45,
    requires: "heavyHulls",
  },
  battleship: {
    name: "Battleship",
    role: "Heavy shore bombardment",
    cost: [490, 165],
    hp: 790,
    trainTime: 27,
    naval: true,
    airDefense: { range: 8, damage: 32, reload: 1.8 },
    hullLength: 5.4,
    speed: 0.65,
    range: 10.4,
    damage: 54,
    versusStructure: 98,
    reload: 3.85,
    requires: "heavyHulls",
  },
  colossus: {
    name: "Colossus siege crawler", role: "Seismic shell damages nearby surface enemies",
    cost: [2400, 850], trainTime: 80, hp: 3200, armor: true, requires: "advancedChassis",
    speed: 0.62, range: 12, damage: 180, versusStructure: 360, reload: 5, splash: 4.5,
  },
  leviathan: {
    name: "Leviathan dreadnought", role: "Broadside strikes up to four surface targets",
    cost: [3000, 1200], trainTime: 95, hp: 3900, naval: true,
    airDefense: { range: 14, damage: 80, reload: 1.6 }, hullLength: 6.2, requires: "heavyHulls",
    speed: 0.68, range: 14, damage: 120, versusStructure: 210, reload: 4.5, salvoTargets: 4,
  },
  aegis: {
    name: "Aegis sky fortress", role: "Restoration pulse heals nearby friendly units",
    cost: [1800, 950], trainTime: 70, hp: 1900, altitude: 2.1, requires: "assaultAviation",
    speed: 1.45, range: 9.5, damage: 82, reload: 1.7, antiAir: true, pulseHeal: 150,
  },
  scoutCar: {
    name: "Scout car",
    role: "Fast anti-infantry raider",
    cost: [70, 0],
    hp: 90,
    trainTime: 5,
    armor: true,
    speed: 3.8,
    range: 5,
    damage: 6,
    versusInfantry: 13,
    reload: 0.8,
  },
  flakCarrier: {
    name: "Flak carrier",
    role: "Mobile air defense",
    cost: [145, 35],
    hp: 180,
    trainTime: 9,
    armor: true,
    antiAir: true,
    speed: 1.18,
    range: 7.4,
    damage: 9,
    versusAir: 30,
    reload: 1.35,
  },
  transport: {
    name: "Transport helicopter",
    role: "Airlifts up to six infantry",
    cost: [155, 50],
    hp: 185,
    trainTime: 10,
    altitude: 1.55,
    speed: 2.05,
    seats: 6,
    pickupRange: 2.2,
  },
  interceptor: {
    turnRate: 4.2,
    strafeDamage: 14,
    fixedWing: true,
    name: "Interceptor",
    role: "Fast air-to-air fighter",
    cost: [160, 65],
    hp: 225,
    trainTime: 10,
    altitude: 2.15,
    antiAir: true,
    airOnly: true,
    speed: 5.2,
    range: 7.1,
    damage: 36,
    reload: 0.55,
  },
  bomber: {
    name: "Basin bomber",
    role: "Bombing passes against clustered ground troops",
    cost: [260, 95], trainTime: 18, hp: 320,
    fixedWing: true, groundOnly: true, altitude: 2, speed: 3.5, turnRate: 2.15,
    range: 4.8, damage: 110, versusStructure: 30, reload: 1.05, bombRadius: 3.2,
  },
  strikeJet: {
    turnRate: 3.0,
    strafeDamage: 20,
    fixedWing: true,
    name: "Strike aircraft",
    role: "Air support against armor",
    cost: [220, 85],
    hp: 250,
    trainTime: 13,
    altitude: 1.85,
    speed: 4.1,
    range: 6.4,
    damage: 24,
    versusTank: 72,
    reload: 0.65,
  },
  torpedoBoat: {
    name: "Torpedo boat",
    role: "Fast anti-ship attacker",
    cost: [140, 40],
    hp: 155,
    trainTime: 8,
    naval: true,
    airDefense: { range: 5.5, damage: 10, reload: 1.2 },
    speed: 2.05,
    range: 6.4,
    damage: 10,
    versusNaval: 44,
    reload: 2.05,
  },
  tender: {
    name: "Fleet tender",
    role: "Repairs nearby friendly vessels",
    cost: [135, 25],
    hp: 205,
    trainTime: 9,
    naval: true,
    airDefense: { range: 5, damage: 8, reload: 1.5 },
    speed: 1.25,
    range: 3.25,
    fieldRepair: 9,
    reload: 1.5,
  },
  helicopter: {
    name: "Scout helicopter",
    cost: [165, 65],
    hp: 145,
    trainTime: 10,
    altitude: 1.65,
    antiAir: true,
    speed: 2.25,
    range: 5.7,
    damage: 20,
    reload: 1.25,
    role: "Fast air support",
  },
  offshoreMetal: {
    name: "Seabed mine", siteName: "Seabed metal deposit", resource: "metal",
    coastal: true, offshore: true, cost: [165, 0], hp: 520, buildTime: 9, extractionRate: 16,
  },
  offshoreOil: {
    name: "Offshore oil rig", siteName: "Offshore oil field", resource: "oil",
    coastal: true, offshore: true, cost: [180, 0], hp: 500, buildTime: 10, extractionRate: 12,
  },
  seaRefinery: {
    name: "Sea refinery", role: "Receives metal and oil from sea haulers",
    tiles: [3, 2], coastal: true, offshore: true, cost: [170, 0], hp: 650, buildTime: 12,
  },
  seaHauler: {
    name: "Sea hauler", role: "Ferries offshore metal and oil to a sea refinery",
    naval: true, cost: [110, 0], hp: 170, trainTime: 7, speed: 2.6,
    loadSize: 85, loadTime: 1.2, airDefense: { range: 5, damage: 8, reload: 1.5 },
  },
  metal: {
    name: "Metal mine",
    extractionRate: 12,
    siteName: "Metal deposit",
    cost: [140, 0],
    hp: 500,
    buildTime: 7,
  },
  oil: {
    name: "Oil well",
    extractionRate: 8,
    siteName: "Oil field",
    cost: [160, 0],
    hp: 460,
    buildTime: 8,
  },
  truck: {
    name: "Hauler",
    cost: [85, 0],
    hp: 95,
    trainTime: 4,
    speed: 2.5,
    loadSize: 60,
    loadTime: 1,
    role: "Transports metal and oil",
  },
  infantry: {
    name: "Infantry",
    role: "Rifle infantry",
    cost: [45, 0],
    hp: 70,
    trainTime: 4,
    infantry: true,
    antiAir: true,
    speed: 1.12,
    range: 4.6,
    damage: 8,
    reload: 0.85,
  },
  rocketeer: {
    name: "Rocketeer",
    cost: [75, 0],
    hp: 65,
    trainTime: 6,
    infantry: true,
    speed: 1,
    range: 6.7,
    damage: 12,
    reload: 1.8,
    versusTank: 42,
    versusAir: 32,
    antiAir: true,
    role: "Anti-tank infantry",
  },
  medic: {
    name: "Field medic",
    cost: [60, 0],
    hp: 65,
    trainTime: 5,
    infantry: true,
    speed: 1.08,
    range: 2.6,
    heal: 12,
    reload: 1.2,
    role: "Heals nearby infantry",
  },
  mechanic: {
    name: "Field mechanic",
    cost: [85, 0],
    hp: 65,
    trainTime: 6,
    infantry: true,
    speed: 1.05,
    range: 2.2,
    fieldRepair: 5,
    reload: 1.5,
    role: "Repairs nearby armored vehicles and haulers",
  },
  gunner: {
    name: "Machine gunner",
    cost: [65, 0],
    hp: 90,
    trainTime: 5,
    infantry: true,
    speed: 0.78,
    range: 5,
    damage: 5,
    reload: 0.55,
    versusInfantry: 13,
    antiAir: true,
    role: "Anti-infantry specialist",
  },
  lightTank: {
    name: "Light tank",
    cost: [105, 25],
    hp: 155,
    trainTime: 6,
    armor: true,
    speed: 1.5,
    range: 5.4,
    damage: 17,
    reload: 1.4,
    role: "Fast raiding armor",
  },
  heavyTank: {
    name: "Heavy tank",
    cost: [295, 95],
    hp: 470,
    trainTime: 13,
    armor: true,
    speed: 0.66,
    range: 7,
    damage: 55,
    reload: 2.45,
    role: "Heavy assault armor",
  },
  tank: {
    armor: true,
    role: "General-purpose armor",
    name: "Battle tank",
    cost: [180, 55],
    hp: 280,
    trainTime: 8,
    speed: 0.95,
    range: 6.3,
    damage: 32,
    reload: 1.9,
  },
};
// Each rectangle contains whole world tiles, with exclusive upper bounds.
const BUILD_ZONES = [
  [-9, -6, 0, 1],
  [2, -7, 9, 1],
  [-7, 3, 5, 9],
  [3, 1, 10, 7],
];
const FORWARD_ZONES = [
  [-21, -28, -13, -20],
  [-7, -25, 0, -18],
];
const ENEMY_ZONES = [[-17, -49, 1, -39]];
const BUILD_RADIUS = 10;
const PROJECTS = {
  entrenchment: {
    faction: "ironclad", facility: "armory", name: "Entrenchment",
    preview: "guardTank", cost: [150, 35], seconds: 20,
    role: "Braced armor absorbs 2 more damage per hit",
  },
  tracking: {
    faction: "farwatch", facility: "armory", name: "Target tracking",
    preview: "outrider", cost: [125, 40], seconds: 18,
    role: "Marks last 10 seconds instead of 6",
  },
  recycling: {
    faction: "guild", facility: "armory", name: "Recycling",
    preview: "riveter", cost: [100, 25], seconds: 15,
    role: "Recover 35% of a wreck’s metal cost instead of 20%",
  },
  vehicleWeapons: {
    facility: "armory",
    name: "Vehicle weapons I",
    cost: [100, 20],
    seconds: 14,
    preview: "tank",
    role: "+3 damage per ground vehicle hit",
    attack: 3,
  },
  vehicleWeapons2: {
    facility: "armory",
    name: "Vehicle weapons II",
    requires: "vehicleWeapons",
    cost: [155, 40],
    seconds: 20,
    preview: "heavyTank",
    role: "Another +3 damage per ground vehicle hit",
    attack: 3,
  },
  vehiclePlating: {
    facility: "armory",
    name: "Vehicle plating I",
    cost: [100, 20],
    seconds: 14,
    preview: "lightTank",
    role: "Ground vehicles absorb 2 damage per hit",
    protection: 2,
  },
  vehiclePlating2: {
    facility: "armory",
    name: "Vehicle plating II",
    requires: "vehiclePlating",
    cost: [155, 40],
    seconds: 20,
    preview: "flakCarrier",
    role: "Ground vehicles absorb another 2 damage per hit",
    protection: 2,
  },
  advancedChassis: {
    facility: "armory",
    name: "Advanced chassis",
    cost: [135, 35],
    seconds: 18,
    preview: "tankDestroyer",
    role: "Unlocks siege guns and tank destroyers at factories",
  },
  precisionTraining: {
    facility: "infantrySchool",
    name: "Precision training",
    cost: [70, 10],
    seconds: 12,
    preview: "marksman",
    role: "Unlocks marksmen at barracks",
  },
  infantryWeapons: {
    facility: "infantrySchool",
    name: "Infantry weapons I",
    cost: [80, 15],
    seconds: 13,
    preview: "infantry",
    role: "+2 damage per infantry hit",
    attack: 2,
  },
  infantryWeapons2: {
    facility: "infantrySchool",
    name: "Infantry weapons II",
    requires: "infantryWeapons",
    cost: [120, 30],
    seconds: 18,
    preview: "gunner",
    role: "Another +2 damage per infantry hit",
    attack: 2,
  },
  fieldTriage: {
    facility: "infantrySchool",
    name: "Field triage",
    cost: [105, 30],
    seconds: 16,
    preview: "surgeon",
    role: "Unlocks field surgeons at barracks",
  },
  bodyArmor: {
    facility: "infantrySchool",
    name: "Body armor I",
    cost: [80, 15],
    seconds: 13,
    preview: "gunner",
    role: "Infantry absorb 1 damage per hit",
    protection: 1,
  },
  bodyArmor2: {
    facility: "infantrySchool",
    name: "Body armor II",
    requires: "bodyArmor",
    cost: [120, 30],
    seconds: 18,
    preview: "breacher",
    role: "Infantry absorb another 1 damage per hit",
    protection: 1,
  },

  assaultAviation: {
    facility: "avionicsLab",
    name: "Assault aviation",
    cost: [125, 40],
    seconds: 18,
    preview: "gunship",
    role: "Unlocks assault gunships at helipads",
  },
  airWeapons: {
    facility: "avionicsLab",
    name: "Aircraft weapons I",
    cost: [120, 35],
    seconds: 16,
    preview: "interceptor",
    role: "+3 damage per aircraft hit",
    attack: 3,
  },
  airWeapons2: {
    facility: "avionicsLab",
    name: "Aircraft weapons II",
    requires: "airWeapons",
    cost: [180, 55],
    seconds: 22,
    preview: "strikeJet",
    role: "Another +3 damage per aircraft hit",
    attack: 3,
  },
  airArmor: {
    facility: "avionicsLab",
    name: "Airframe armor I",
    cost: [115, 30],
    seconds: 15,
    preview: "transport",
    role: "Aircraft absorb 2 damage per hit",
    protection: 2,
  },
  airArmor2: {
    facility: "avionicsLab",
    name: "Airframe armor II",
    requires: "airArmor",
    cost: [170, 50],
    seconds: 21,
    preview: "gunship",
    role: "Aircraft absorb another 2 damage per hit",
    protection: 2,
  },
  flightCoordination: {
    facility: "avionicsLab",
    name: "Flight coordination",
    cost: [150, 45],
    seconds: 20,
    preview: "twinTail",
    role: "Unlocks twin-tail fighters at helipads",
  },

  carrierAviation: {
    facility: "navalBureau",
    name: "Carrier aviation",
    cost: [205, 70],
    seconds: 25,
    preview: "carrier",
    role: "Unlocks aircraft carriers at shipyards",
  },
  amphibiousLift: {
    facility: "navalBureau",
    name: "Amphibious lift",
    cost: [110, 25],
    seconds: 15,
    preview: "landingShip",
    role: "Unlocks landing ships at shipyards",
  },
  heavyHulls: {
    facility: "navalBureau",
    name: "Heavy hulls",
    cost: [175, 55],
    seconds: 24,
    preview: "battleship",
    role: "Unlocks destroyers, battleships and missile cruisers at shipyards",
  },
  navalWeapons: {
    facility: "navalBureau",
    name: "Naval weapons I",
    cost: [130, 35],
    seconds: 17,
    preview: "patrolBoat",
    role: "+4 damage per naval hit",
    attack: 4,
  },
  navalWeapons2: {
    facility: "navalBureau",
    name: "Naval weapons II",
    requires: "navalWeapons",
    cost: [195, 60],
    seconds: 24,
    preview: "destroyer",
    role: "Another +4 damage per naval hit",
    attack: 4,
  },
  hullPlating: {
    facility: "navalBureau",
    name: "Hull reinforcement I",
    cost: [130, 35],
    seconds: 17,
    preview: "frigate",
    role: "Ships absorb 3 damage per hit",
    protection: 3,
  },
  hullPlating2: {
    facility: "navalBureau",
    name: "Hull reinforcement II",
    requires: "hullPlating",
    cost: [195, 60],
    seconds: 24,
    preview: "battleship",
    role: "Ships absorb another 3 damage per hit",
    protection: 3,
  },

  // Restored games can finish an already paid project under its original terms.
  fieldSystems: {
    facility: "armory",
    legacy: true,
    name: "Field systems",
    grants: ["advancedChassis", "precisionTraining", "assaultAviation"],
    role: "Vehicle, infantry and aircraft designs unlocked",
  },
};
function requiredResearch(key) {
  const project = PROJECTS[key];
  return project.name + " at the " + TYPES[project.facility].name;
}
// Each chassis keeps the shared controls, research and transport rules of its class.
// The three columns are Ironclad, Farwatch and Foundry Guild.
const ROSTERS = {ironclad: {}, farwatch: {}, guild: {}};
function design(hp, metal, oil, trainTime, changes = {}) {
  return {hp, cost: [metal, oil], trainTime, ...changes};
}
function variants(type, ironclad, farwatch, guild) {
  for (const [id, changes] of Object.entries({ironclad, farwatch, guild}))
    ROSTERS[id][type] = {...TYPES[type], ...changes};
}

variants("infantry",
  design(110, 70, 0, 6, {damage: 10, baseProtection: 1, speed: 0.94, reload: 0.98}),
  design(60, 45, 0, 4, {range: 6, reload: 1.05}),
  design(42, 25, 0, 2, {damage: 6, range: 4}));
variants("gunner",
  design(145, 100, 0, 8, {damage: 7, speed: 0.65, reload: 0.65}),
  design(80, 75, 0, 6, {range: 6.5}),
  design(60, 40, 0, 2.5, {damage: 4}));
variants("rocketeer",
  design(105, 100, 0, 8, {versusTank: 54}),
  design(55, 90, 0, 7, {range: 8.3, versusStructure: 32}),
  design(40, 45, 0, 3, {versusAir: 21, versusTank: 27}));
variants("medic",
  design(105, 80, 0, 6, {heal: 20}),
  design(55, 65, 0, 5, {range: 4}),
  design(40, 35, 0, 2.5, {heal: 9}));
variants("mechanic",
  design(105, 110, 0, 7, {fieldRepair: 14}),
  design(60, 90, 0, 6, {range: 3.8}),
  design(45, 50, 0, 3, {fieldRepair: 7}));
variants("surgeon",
  design(110, 145, 25, 11, {patients: 4}),
  design(55, 125, 20, 9, {range: 5}),
  design(48, 70, 10, 4, {patients: 2}));
variants("marksman",
  design(90, 120, 10, 9, {baseProtection: 2}),
  design(48, 110, 10, 8, {range: 11, sight: 14}),
  design(38, 60, 5, 4, {range: 7}));
variants("breacher",
  design(160, 100, 0, 8, {versusStructure: 36}),
  design(85, 85, 0, 7, {range: 5.5, versusStructure: 34}),
  design(65, 40, 0, 3, {versusStructure: 18}));
variants("skirmisher",
  design(72, 55, 0, 4, {damage: 8}),
  design(42, 45, 0, 3, {range: 5.4}),
  design(32, 20, 0, 1.5, {damage: 4, speed: 1.95}));
variants("aaTrooper",
  design(110, 105, 10, 8, {damage: 34}),
  design(55, 90, 10, 6, {range: 9.5}),
  design(45, 45, 5, 3, {damage: 18}));
variants("truck", design(145, 105, 0, 5), design(90, 85, 0, 4, {sight: 15}), design(70, 60, 0, 2.5));
variants("scoutCar",
  design(145, 95, 0, 6, {speed: 3.2, baseProtection: 2}),
  design(80, 80, 0, 5, {range: 6.5, sight: 19}),
  design(55, 40, 0, 2.5, {damage: 4}));
variants("lightTank",
  design(235, 155, 40, 9, {damage: 22, baseProtection: 2, speed: 1.2, reload: 1.48}),
  design(145, 105, 30, 7, {range: 7, reload: 1.32}),
  design(95, 65, 15, 3, {damage: 12}));
variants("tank",
  design(430, 265, 80, 12, {damage: 42, baseProtection: 4, speed: 0.75, reload: 2}),
  design(255, 175, 55, 9, {range: 8.5, versusStructure: 48}),
  design(155, 90, 25, 4, {damage: 21, range: 5.4}));
variants("heavyTank",
  design(710, 425, 135, 18, {damage: 72, baseProtection: 6, speed: 0.52, reload: 3.05, versusStructure: 100}),
  design(395, 295, 95, 15, {range: 9.2, versusStructure: 85}),
  design(285, 175, 55, 7, {damage: 36, range: 6}));
variants("guardTank",
  design(360, 240, 55, 13, {baseProtection: 8, speed: 0.76}),
  design(195, 175, 45, 10, {range: 7.1}),
  design(145, 95, 25, 5, {baseProtection: 2, damage: 9}));
variants("flakCarrier",
  design(285, 200, 45, 12, {versusAir: 38}),
  design(155, 160, 40, 10, {range: 9.6}),
  design(110, 90, 20, 4.5, {versusAir: 20}));
variants("tankDestroyer",
  design(270, 295, 85, 15, {baseProtection: 4, speed: 0.88, reload: 2.9}),
  design(145, 235, 70, 12, {range: 11.5, sight: 14}),
  design(105, 120, 35, 6, {range: 6.9, versusTank: 44}));
variants("siegeGun",
  design(265, 330, 95, 18, {damage: 28, versusStructure: 78, speed: 0.58, reload: 3.6}),
  design(135, 265, 80, 15, {range: 10, sight: 12, versusStructure: 96, speed: 0.58}),
  design(95, 140, 40, 7, {range: 8, versusStructure: 42}));
variants("recoveryCrawler",
  design(285, 175, 20, 11, {baseProtection: 3}),
  design(155, 135, 20, 8, {range: 5}),
  design(115, 75, 10, 4, {fieldRepair: 8}));
variants("colossus",
  design(4550, 3450, 1200, 105, {damage: 220, baseProtection: 12, speed: 0.48, reload: 6}),
  design(2550, 2650, 950, 88, {range: 12, sight: 15, versusStructure: 475}),
  design(2050, 1550, 550, 46, {damage: 115, versusStructure: 225, splash: 3.5}));
variants("helicopter",
  design(225, 230, 90, 14, {damage: 25, speed: 1.92, reload: 1.32}),
  design(145, 165, 65, 11, {range: 7.2}),
  design(88, 95, 35, 5, {damage: 13}));
variants("gunship",
  design(425, 365, 135, 20, {damage: 30, baseProtection: 3, speed: 1.3}),
  design(230, 265, 110, 16, {range: 8.4}),
  design(175, 150, 55, 8, {damage: 16, versusInfantry: 22}));
variants("transport", design(285, 200, 65, 13), design(160, 165, 55, 10, {pickupRange: 4}), design(120, 90, 30, 5));
variants("medevac", design(230, 195, 60, 12, {heal: 22}), design(130, 155, 50, 9, {range: 5.5}), design(95, 85, 25, 5, {heal: 12}));
variants("interceptor", design(320, 215, 85, 13, {damage: 44}), design(195, 175, 70, 11, {range: 8.7}), design(140, 95, 35, 5, {damage: 24, strafeDamage: 9}));
variants("twinTail", design(375, 325, 130, 18, {damage: 37}), design(225, 265, 105, 15, {range: 9.2}), design(165, 145, 60, 7, {damage: 20, strafeDamage: 11}));
variants("bomber",
  design(490, 355, 125, 23, {damage: 140, versusStructure: 45}),
  design(270, 290, 105, 20, {versusStructure: 75, bombRadius: 3.6}),
  design(195, 150, 55, 9, {damage: 72, versusStructure: 22, bombRadius: 2.6}));
variants("strikeJet",
  design(365, 295, 110, 17, {versusTank: 90}),
  design(210, 245, 95, 14, {range: 8, versusStructure: 45}),
  design(155, 130, 50, 7, {damage: 16, versusTank: 48, strafeDamage: 13}));
variants("maritimePlane", design(335, 245, 75, 14, {versusNaval: 65}), design(190, 205, 60, 12, {range: 9.6}), design(135, 115, 35, 6, {versusNaval: 34}));
variants("aegis", design(2900, 2450, 1250, 88, {baseProtection: 8}), design(1550, 2050, 1050, 78, {range: 13}), design(1150, 1100, 575, 38, {damage: 55, pulseHeal: 95}));
variants("seaHauler", design(260, 145, 0, 9), design(150, 115, 0, 7, {sight: 16}), design(110, 65, 0, 4));
variants("cutter", design(165, 110, 0, 7, {damage: 11}), design(90, 85, 0, 5, {range: 6.7}), design(65, 45, 0, 2.5, {damage: 6}));
variants("patrolBoat", design(320, 180, 60, 11, {damage: 26}), design(175, 145, 50, 9, {range: 9.3}), design(135, 80, 25, 4, {damage: 14}));
variants("monitor", design(480, 315, 110, 18, {baseProtection: 4}), design(270, 255, 95, 16, {range: 12, versusStructure: 105}), design(190, 140, 50, 7, {damage: 20, versusStructure: 47}));
variants("tender", design(305, 180, 35, 12, {fieldRepair: 13}), design(175, 145, 30, 9, {range: 5}), design(125, 80, 15, 5, {fieldRepair: 6}));
variants("torpedoBoat", design(225, 185, 55, 10, {versusNaval: 56}), design(130, 155, 45, 9, {range: 8.4}), design(100, 85, 25, 4, {versusNaval: 30}));
variants("rocketBarge", design(325, 265, 75, 16, {damage: 39}), design(180, 225, 65, 14, {range: 11.8, splash: 2.1}), design(135, 115, 35, 6, {damage: 20}));
variants("missileCruiser", design(815, 535, 180, 28, {damage: 34}), design(455, 435, 155, 24, {range: 12.8}), design(325, 240, 80, 11, {damage: 18}));
variants("frigate", design(550, 350, 100, 19, {baseProtection: 4}), design(310, 280, 85, 16, {range: 10.4}), design(225, 155, 45, 8, {damage: 13}));
variants("destroyer", design(775, 465, 145, 25, {damage: 37}), design(430, 380, 120, 21, {range: 11.6}), design(320, 205, 65, 10, {damage: 19}));
variants("battleship", design(1190, 730, 240, 38, {damage: 70, baseProtection: 6, speed: 0.51, reload: 4.5}), design(660, 540, 185, 30, {range: 14, sight: 17, versusStructure: 140}), design(480, 295, 100, 14, {damage: 36, versusStructure: 65}));
variants("landingShip", design(505, 275, 75, 17), design(280, 215, 60, 13, {sight: 17}), design(205, 125, 35, 7));
variants("carrier", design(1290, 865, 300, 42, {baseProtection: 5}), design(725, 675, 250, 34, {sight: 20}), design(550, 410, 145, 18));
variants("leviathan", design(5650, 4250, 1600, 128, {damage: 155, speed: 0.55}), design(3250, 3350, 1300, 105, {range: 18, sight: 21, versusStructure: 275}), design(2450, 1950, 740, 54, {damage: 80, versusStructure: 140}));

// Stationary modes share the normal Hold Position order. Moving or stopping
// clears the stance, so sight, targeting, armor and the HUD all change together.
const STANCES = {ironclad: {}, farwatch: {}};
function stance(id, types, name, changes) {
  for (const type of types) {
    const base = ROSTERS[id][type] || TYPES[type];
    STANCES[id][type] = {...base, stance: name, ...changes(base)};
  }
}
stance("ironclad", ["lightTank","tank","heavyTank","guardTank","warden","colossus"], "Braced",
  s => ({baseProtection: (s.baseProtection || 0) + 3}));
stance("ironclad", ["recoveryCrawler"], "Repair station",
  () => ({range: 5, patients: 3}));
stance("farwatch", ["siegeGun","outrider","colossus","rocketBarge","monitor"], "Deployed",
  s => ({range: s.range + 4, sight: s.range + 6, splash: Math.max(1.8, s.splash || 0)}));
function batchCost(cost) {
  return cost.map(amount => Math.ceil(amount * 2.5));
}
const BATCHES = {barracks:"infantry", factory:"lightTank", helipad:"helicopter", shipyard:"patrolBoat", forge:"arcRover"};
const SWARM = new Set(["infantry","gunner","skirmisher","lightTank","tank","arcRover"]);
const SPOTTERS = new Set(["scoutCar","marksman","kite"]);
const PRECISION = new Set(["tankDestroyer","siegeGun","outrider","colossus","monitor","rocketBarge","siegeBattery","strikeJet"]);
function unitStats(unit) {
  return (unit.holdingPosition && STANCES[unit.variant]?.[unit.type]) ||
    ROSTERS[unit.variant]?.[unit.type] || TYPES[unit.type];
}

function unitResearchFacility(stats) {
  if (!stats.trainTime) return null;
  if (stats.infantry) return "infantrySchool";
  if (stats.naval) return "navalBureau";
  return stats.altitude ? "avionicsLab" : "armory";
}
const BASE = { x: -1.6, y: 1.2 };
function sightRadius(type, stats = TYPES[type]) {
  if (stats.sight) return stats.sight;
  return stats.altitude || type === "scoutCar" ? 15 : Math.max(11, (stats.range || 0) + 3);
}
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function unitAltitude(unit) {
  return unit.deckAltitude ?? TYPES[unit.type]?.altitude ?? 0;
}
const FIGHTER_FIRE_HALF_ANGLE = Math.PI / 10;
const CARRIER_ALERT_RANGE = 11;
const CARRIER_BUILD_MULTIPLIER = 6;
function flyFighterHeading(u, heading, dt, bombingApproach = false) {
  const stats = unitStats(u);
  // Allow a full turning radius before the boundary, including during a fly-through.
  const margin = bombingApproach ? 0 : 0.5 + (2 * stats.speed) / stats.turnRate;
  let dx = Math.cos(heading),
    dy = Math.sin(heading);
  if (u.x < MAP.left + margin) dx = Math.max(dx, 0.75);
  else if (u.x > MAP.right - margin) dx = Math.min(dx, -0.75);
  if (u.y < MAP.top + margin) dy = Math.max(dy, 0.75);
  else if (u.y > MAP.bottom - margin) dy = Math.min(dy, -0.75);
  const error = Math.atan2(dy, dx) - u.angle;
  const turn = bound(
    Math.atan2(Math.sin(error), Math.cos(error)),
    -stats.turnRate * dt,
    stats.turnRate * dt,
  );
  u.angle += turn;
  const bank = dt > 0 ? (turn / (stats.turnRate * dt)) * 0.68 : 0;
  u.bank = (u.bank || 0) + (bank - (u.bank || 0)) * Math.min(1, dt * 6);
  const step = stats.speed * dt;
  Object.assign(
    u,
    mapPoint(u.x + Math.cos(u.angle) * step, u.y + Math.sin(u.angle) * step),
  );
}
function onFighterNose(u, target) {
  const dx = target.x - u.x,
    dy = target.y - u.y;
  // A 36-degree forward cone, centered on the rendered heading.
  return (
    dx * Math.cos(u.angle) + dy * Math.sin(u.angle) >
    Math.hypot(dx, dy) * Math.cos(FIGHTER_FIRE_HALF_ANGLE)
  );
}
// Circular footprints in map tiles. The broad phase uses cells wider than
// the largest pair of radii, so contacts only span neighboring cells.
function movementLayer(type) {
  const t = TYPES[type];
  return t.altitude ? 2 : t.naval ? 1 : 0;
}
function unitRadius(type) {
  const t = TYPES[type];
  if (type === "truck") return 0;
  if (t.naval) return t.hullLength ? Math.min(1.2, t.hullLength * 0.24) : 0.65;
  if (t.infantry) return 0.24;
  if (type === "heavyTank") return 0.57;
  return t.altitude ? 0.42 : 0.48;
}
function displaceUnit(unit, dx, dy, nav) {
  if (unit.holdingPosition) return;
  const grid = nav && !TYPES[unit.type].altitude && nav.gridFor(unit);
  const next = {
    x: bound(unit.x + dx, MAP.left, MAP.right),
    y: bound(unit.y + dy, MAP.top, MAP.bottom),
  };
  if (!grid || grid[nav.cell(next)]) {
    unit.x = next.x;
    unit.y = next.y;
  } else if (dx && grid[nav.cell({ x: next.x, y: unit.y })]) {
    unit.x = next.x;
  } else if (dy && grid[nav.cell({ x: unit.x, y: next.y })]) {
    unit.y = next.y;
  }
}
function separatePair(u, v, radius, nav) {
  const gap = radius + unitRadius(v.type);
  let dx = u.x - v.x,
    dy = u.y - v.y;
  const squared = dx * dx + dy * dy;
  if (squared >= (gap - 0.002) ** 2) return false;
  u.inTraffic = v.inTraffic = true;
  const d = Math.sqrt(squared);
  // Slip sideways in a flying pass so contact never cancels forward airspeed.
  const jet = TYPES[u.type].turnRate ? u : TYPES[v.type].turnRate ? v : null;
  if (jet) {
    const nx = -Math.sin(jet.angle),
      ny = Math.cos(jet.angle);
    const lateral = dx * nx + dy * ny;
    const along = dx * ny - dy * nx;
    const width = Math.sqrt(Math.max(0, gap * gap - along * along));
    const side =
      lateral < -0.0001 ? -1 : lateral > 0.0001 ? 1 : u.id > v.id ? 1 : -1;
    const offset = (side * (width - Math.abs(lateral))) / 2;
    displaceUnit(u, nx * offset, ny * offset, nav);
    displaceUnit(v, -nx * offset, -ny * offset, nav);
    return true;
  }
  if (d > 0.0001) {
    dx /= d;
    dy /= d;
  } else {
    const angle = (u.id * 13 + v.id * 7) * 2.399963;
    dx = Math.cos(angle);
    dy = Math.sin(angle);
  }
  // Short corrections keep units on their own side of terrain boundaries.
  const push = Math.min(0.2, (gap - d) / 2);
  displaceUnit(u, dx * push, dy * push, nav);
  displaceUnit(v, -dx * push, -dy * push, nav);
  return true;
}
function cargoSpace(carrier, unit) {
  const hold = TYPES[carrier.type],
    cargo = TYPES[unit.type];
  if (hold.flightDeck) return cargo.fixedWing ? 1 : 0;
  if (hold.landingCraft && unit.type === "truck") return 2;
  if (hold.landingCraft && cargo.armor) return 3;
  return hold.seats && cargo.infantry ? 1 : 0;
}
function constructionCapacity(building) {
  return building.maxHp * bound(1 - building.remaining / TYPES[building.type].buildTime, 0, 1);
}
function standing(entity) {
  // A newly placed foundation has zero HP until the first construction tick.
  return entity.hp > 0 || (entity.hp === 0 && entity.remaining > 0 &&
    entity.remaining === TYPES[entity.type].buildTime);
}
function occupiedSpace(carrier) {
  return carrier.passengers.reduce((sum, u) => sum + cargoSpace(carrier, u), 0);
}
function canEngage(unit, target) {
  const weapon = TYPES[unit.type];
  return !target.aboard && weaponCanTarget(weapon, TYPES[target.type]);
}
function followingMove(unit) {
  return unit.goal && unit.movement === "move" && !unit.order;
}
function activeOpponent(unit, target) {
  return target && target.hp > 0 && (unit.seat == null ? target.team !== unit.team : target.seat !== unit.seat) && target.team !== "neutral" &&
    !target.aboard && (target.built !== false || target.remaining > 0);
}
function weaponCanTarget(weapon, target) {
  if (weapon.defense === "shore") return !!target.naval;
  if (weapon.defense === "ground") return !target.altitude && !target.naval;
  if (weapon.defense === "air") return !!target.altitude;
  if (weapon.defense === "sea") return !!(target.naval || target.altitude);
  if (weapon.groundOnly && (target.altitude || target.naval)) return false;
  return (
    !!weapon.damage && (target.altitude ? !!weapon.antiAir : !weapon.airOnly)
  );
}
function matchupDamage(weapon, target) {
  if (!target.trainTime && weapon.versusStructure)
    return weapon.versusStructure;
  if (target.altitude && weapon.versusAir) return weapon.versusAir;
  if (target.naval && weapon.versusNaval) return weapon.versusNaval;
  if (target.armor && weapon.versusTank) return weapon.versusTank;
  if (target.infantry && weapon.versusInfantry) return weapon.versusInfantry;
  return weapon.damage;
}
// Static matchup priorities keep target selection cheap as armies grow.
const targetRanks = new Map();
for (const weapon of [TYPES, ...Object.values(ROSTERS), ...Object.values(STANCES)].flatMap(Object.values)) {
  if (!weapon.damage) continue;
  const ranks = {};
  for (const [name, target] of Object.entries(TYPES)) {
    const specialist = matchupDamage(weapon, target) > weapon.damage;
    ranks[name] = !weaponCanTarget(weapon, target)
      ? -1
      : Number(specialist) * 2 + Number(!!target.damage);
  }
  targetRanks.set(weapon, ranks);
}
function bound(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
const HORDE_FORMATIONS = [
  { name: "Infantry advance", roster: ["infantry", "gunner", "infantry", "rocketeer"] },
  { name: "Air and armor", roster: ["lightTank", "helicopter", "gunner", "tank", "rocketeer"] },
  { name: "Pincer attack", split: true, roster: ["lightTank", "scoutCar", "infantry", "gunner", "rocketeer"] },
  { name: "Armored column", roster: ["tank", "infantry", "lightTank", "gunner"] },
];
const HORDE_BOSSES = [
  { type: "heavyTank", health: 2.5 },
  { type: "gunship", health: 3.5 },
  { type: "colossus", health: 1.25 },
];

const REPAIR_HP_PER_METAL = 8;

class Battle {
  constructor(operationId = "foothold", pressure = "standard", layout = 9, legacyMission = false, savedOperation = null) {
    this.operationId = Object.hasOwn(OPERATIONS, operationId)
      ? operationId
      : "foothold";
    this.layout = layout;
    this.operation = savedOperation ||
      (legacyMission && this.operationId === "portMeridian" && layout >= 8 && originalPortMeridian) ||
      (legacyMission && this.operationId === "safePassage" && originalConvoy) ||
      (layout === 1 && PREVIOUS_OPERATIONS[this.operationId]) ||
      (layout < 4 && EARLIER_FRONTS[this.operationId]) ||
      (layout === 4 && WESTERN_CAMPS[this.operationId]) ||
      (layout < 7 && COMPACT_FRONTS[this.operationId]) ||
      (layout <= 7 && ORIGINAL_SKIRMISHES[this.operationId]) ||
      OPERATIONS[this.operationId];
    this.fixedForces = !!this.operation.fixedForces && !legacyMission;
    this.id = 0;
    this.orderId = 0;
    this.groups = [[], [], [], []];
    this.time = 0;
    this.metal = this.fixedForces ? 0 : 420;
    this.oil = 0;
    this.enemyStock = { metal: 420, oil: 0 };
    this.nextDecision = 3;
    this.pressure = Object.hasOwn(PRESSURES, pressure) ? pressure : "standard";
    const counters = () => ({
      metalDelivered: 0,
      oilDelivered: 0,
      produced: 0,
      lost: 0,
    });
    this.stats = { ally: counters(), enemy: counters() };
    this.alert = null;
    this.attackZones = [];
    this.recruitIndex = 0;
    this.events = [];
    this.shots = [];
    this.units = [];
    this.facilities = [];
    this.end = "";
    this.oilDelivered = false;
    this.hq = this.make("hq", this.operation.home || BASE);
    this.enemy = this.make("enemyHQ", this.operation.enemy, "enemy");
    this.sites = [];
    if (!this.fixedForces) this.prepareStartingBases(layout);
    this.prepareMission();
    if (!this.fixedForces && layout >= 7) for (const field of offshoreFields(this.operation)) this.addDeposit(...field);
    if (!this.fixedForces && layout >= 9)
      for (const deposit of this.operation.expansionSurvey || []) this.addDeposit(...deposit);
    this.visibleTiles = new Uint8Array(MAP.size ** 2);
    this.explored = new Uint8Array(MAP.size ** 2);
    this.updateSight();
  }
  prepareStartingBases(layout) {
    const shift = this.operation.shift || { x: 0, y: 0 };
    const spareFields = layout >= 6 ? (this.operation.spareFields || expansionFields[this.operationId]) : [[-9, 3.4], [-10, -9]];
    const crossing = !!this.operation.port?.eastHouse;
    const opening = crossing ? [
      ["metal",-81,-18,true], ["oil",-84,-23,false],
      ["metal",81,-18,true,"enemy"], ["oil",84,-23,false,"enemy"],
    ] : [
      ["metal", 0, -5.5, true],
      ["oil", this.operation.oil.x, this.operation.oil.y, false],
      ["metal", ...spareFields[0], false],
      ["oil", ...spareFields[1], false],
      ["metal", this.campX(-12), -44 + shift.y, true, "enemy"],
      ["oil", this.campX(-13), -48 + shift.y, false, "enemy"],
      ...(this.operation.enemySpare || []).map(([x,y], i) => [i ? "oil" : "metal", x, y, false, "enemy"]),
    ];
    this.sites = opening.map(([type, x, y, built, team]) => ({
      ...this.make(type, { x, y }, team),
      built,
      reserve: built ? 65 : 0,
      capacity: 160,
      loader: null,
    }));
    const midfield = this.operation.deposits || [
      ["metal", -18, -24],
      ["oil", -4, -21],
    ];
    const outer = this.operation.ocean || this.operation.enemySpare || crossing ? [] : OUTER_DEPOSITS;
    for (const deposit of [...midfield, ...outer, ...this.operation.frontier])
      this.addDeposit(...deposit);
    if (this.operation.scenario) this.spawn("tank", { x: 2.2, y: 3.9 });
    if (this.operation.scenario && !crossing)
      this.spawn("tank", { x: this.campX(-4.5), y: -42.3 + shift.y }, "enemy");
    for (const [team, x, y] of [
      ["ally", crossing ? -84.5 : -3.5, crossing ? -12 : -3],
      ["enemy", crossing ? 84.5 : this.campX(-9.5), crossing ? -12 : -47 + shift.y],
    ]) {
      const refinery = {
        ...this.make("refinery", { x, y }, team),
        built: true,
        remaining: 0,
        queue: [],
      };
      this.facilities.push(refinery);
      const truck = this.deploy(refinery, "truck");
      truck.job = this.sites.find(
        (site) => site.team === team && site.type === "metal" && site.built,
      );
    }
    if (layout >= 3)
      (this.operation.nearbyFields || nearbyFields[this.operationId]).forEach(([x, y], i) =>
        this.addDeposit(i % 2 ? "oil" : "metal", x, y));
    if (this.operation.port && !crossing) {
      this.hq.bridgeRaised = false;
      this.spawn("infantry", {x:2,y:-3});
      this.spawn("destroyer", {x:16,y:-20});
      this.spawn("landingShip", {x:19,y:-25});
    }
    if (this.operation.canyon) this.sites = this.sites.filter(s => !onMesa(s.x, s.y, this.operation));
  }
  prepareMission() {
    const id = this.operation.scenario;
    if (!id) return;
    const points = this.operation.locations;
    const state = (this.hq.missionState = { step: 0 });
    if (id === "fieldSchool") state.drills = 9;
    const unit = (type, point, role, team = "ally") => {
      const u = this.spawn(type, point, team);
      u.missionRole = role;
      return u;
    };
    if (id === "safePassage") {
      for (let i = 0; i < 3; i++) this.stopUnits([unit("truck", { x: -6 - i, y: 4 }, "convoy")]);
      const garrisons = this.operation.canyon ? [
        ["gunner", "infantry"], ["rocketeer", "gunner"], ["lightTank", "infantry"],
        ["rocketeer", "infantry"], ["gunner", "rocketeer"], ["lightTank", "gunner"],
      ] : points.slice(1).map(() => ["gunner", "rocketeer"]);
      points.slice(1).forEach((p, i) => {
        for (const [j, type] of garrisons[i].entries())
          this.holdPosition([unit(type, { x: p.x + j, y: p.y + j }, "picket", "enemy")]);
      });
      unit("lightTank", { x: -4, y: 5 }, "escort");
      if (this.operation.canyon) {
        unit("heavyTank", { x: -4, y: 7 }, "escort");
        unit("gunner", { x: -6, y: 6 }, "escort");
        unit("mechanic", { x: -7, y: 7 }, "escort");
      }
    } else if (id === "coldStart") {
      if (this.fixedForces) {
        const factory = this.make("factory", {x:-9,y:3});
        this.facilities.push({...factory, built:true, remaining:0, queue:[]});
        for (const [type, dx, dy] of [["tankDestroyer", -3, 3], ["rocketeer", -2, 4]]) {
          const guard = unit(type, {x: this.enemy.x + dx, y: this.enemy.y + dy}, "outpostGuard", "enemy");
          this.holdPosition([guard]);
        }
      }
      for (const [i, p] of points.entries()) {
        const u = unit(["lightTank", "tank", "heavyTank"][i], p, "salvage");
        u.hp = Math.ceil(u.maxHp * 0.2);
        if (this.fixedForces) this.metal += Math.ceil((u.maxHp-u.hp) / REPAIR_HP_PER_METAL);
      }
    } else if (id === "airBridge") {
      unit("transport", { x: -3, y: 5 }, "rescue");
      for (let i = 0; i < 6; i++)
        unit(
          "infantry",
          { x: points[0].x + (i % 3) - 1, y: points[0].y + Math.floor(i / 3) },
          "survivor",
        );
      for (let i = 0; i < 2; i++)
        this.holdPosition([
          unit("gunner", { x: points[0].x + 10, y: points[0].y + 3 + i }, "patrol", "enemy"),
        ]);
    } else if (id === "breakwater") {
      for (const p of points) {
        const b = this.make("shoreBattery", p, "enemy");
        Object.assign(b, { built: true, remaining: 0, queue: [], missionRole: "battery" });
        this.facilities.push(b);
      }
      for (const [i, type] of ["monitor", "patrolBoat", "patrolBoat"].entries())
        unit(type, { x: 12 + i * 2, y: 4 }, "fleet");
      for (let i = 1; i < points.length; i++)
        this.holdPosition([unit("patrolBoat", { x: points[i].x - 6, y: points[i].y }, "screen", "enemy")]);
    } else if (id === "relayWatch") {
      state.held = 0;
      this.holdPosition([unit("gunner", points[0], "sentry", "enemy")]);
    } else if (id === "lastLight") {
      Object.assign(state, { wave: 0, cleared: 0, waiting: true, nextWave: 55, hordeSeed: Math.floor(Math.random() * 0x100000000) });
      this.metal += 200;
    }
  }
  missionUnits(role) {
    return this.units.filter((u) => u.missionRole === role && u.hp > 0);
  }
  hordePlan() {
    const state = this.hq.missionState;
    const wave = state.wave + Number(state.waiting);
    // An older checkpoint can contain an original single-front wave still in combat.
    if (state.hordeSeed === undefined && !state.waiting)
      return { wave, name: "Ground assault", lanes: [(wave - 1) % 3] };

    const cycle = Math.floor((wave - 1) / 5);
    const slot = (wave - 1) % 5;
    // The match seed permutes each set of four formations. Previewing or reloading never rerolls it.
    const roll = Math.imul((state.hordeSeed ?? this.operation.seed) ^ (cycle + 1), 2654435761) >>> 0;
    const first = cycle === 0 ? 0 : roll >>> 30;
    const stride = cycle === 0 || (roll & 0x10000) ? 1 : 3;
    const formation = HORDE_FORMATIONS[(first + slot * stride) % 4];
    const boss = slot === 4 ? HORDE_BOSSES[cycle % HORDE_BOSSES.length] : null;
    const lanes = [(wave - 1 + ((roll >>> 8) % 3)) % 3];
    if (boss ? wave % 10 === 0 : formation.split)
      lanes.push((lanes[0] + 1 + (roll >>> 31)) % 3);
    const name = boss ? "Boss · " + TYPES[boss.type].name + " with air escort" : formation.name;
    const roster = boss ? HORDE_FORMATIONS[1].roster : formation.roster;
    return { wave, name, lanes, roster, boss };
  }
  launchHorde() {
    const state = this.hq.missionState;
    state.hordeSeed ??= this.operation.seed;
    const { wave, name, lanes, roster, boss } = this.hordePlan();
    const difficulty = { relaxed: -1, standard: 0, veteran: 2 }[this.pressure];
    const count = Math.min(36, 3 + wave + difficulty);
    for (let i = 0; i < count; i++) {
      const from = this.operation.locations[lanes[i % lanes.length]];
      const rank = Math.floor(i / lanes.length);
      const point = { x: from.x + rank % 4, y: from.y + Math.floor(rank / 4) };
      const leader = boss && i === 0;
      let type = roster[i % roster.length];
      if (leader) type = boss.type;
      else if (wave >= 8 && i === count - 1) type = "heavyTank";
      else if (wave >= 6 && type === "helicopter" && rank % 2) type = "gunship";
      const spawn = TYPES[type].altitude ? point : this.nav?.snap(point) || point;
      const u = this.spawn(type, spawn, "enemy");
      u.missionRole = "horde";
      if (leader) u.hordeBoss = true;
      const scaling = 1 + Math.max(0, wave - 8) * 0.08;
      u.maxHp = u.hp = Math.ceil(u.maxHp * scaling * (leader ? boss.health : 1));
      this.command([u], this.hq, null, "attackMove");
    }
    state.wave = wave;
    state.waiting = false;
    this.warn("Wave " + wave + " · " + name, this.operation.locations[lanes[0]], 1, 12);
  }
  launchRelayWave(state) {
    const [relay] = this.operation.locations;
    const [north, west] = this.operation.relayApproaches;
    const wave = (state.relayWave || 0) + 1;
    const approach = wave % 2 ? north : west;
    const squads = [["infantry", "infantry"], ["lightTank", "infantry", "rocketeer"], ["gunner", "infantry", "infantry"]];
    const squad = squads[(wave - 1) % squads.length];
    for (const [i,type] of squad.entries()) {
      const start = {x:approach.x + i, y:approach.y};
      const u = this.spawn(type, this.nav?.snap(start) || start, "enemy");
      u.missionRole = "relayAssault";
      this.command([u], {x:relay.x + i - 1, y:relay.y}, null, "attackMove");
    }
    state.relayWave = wave;
    state.relayCountdown = 22;
    this.warn("Relay wave " + wave + " from the " + (wave % 2 ? "north" : "west"), approach, 1, 8);
  }
  bridgeOperator() {
    const {house, eastHouse} = this.operation.port;
    let team = null;
    for (const u of this.units) {
      if (u.hp <= 0 || u.aboard || !TYPES[u.type].infantry) continue;
      if (distance(u,house) > 2.8 && (!eastHouse || distance(u,eastHouse) > 2.8)) continue;
      if (team && team !== u.team) return "contested";
      team = u.team;
    }
    return team;
  }
  bridgeOrder(team = "ally") {
    if (!this.operation.port || this.end) return false;
    const operator = this.bridgeOperator();
    const spans = bridgeSpans(this.operation.port);
    const occupied = this.units.some(u => u.hp > 0 && !u.aboard && !TYPES[u.type].altitude &&
      spans.some(r => insidePortRect(u.x,u.y,r, TYPES[u.type].hullLength ? TYPES[u.type].hullLength / 2 : unitRadius(u.type))));
    if (operator !== team || occupied) {
      if (team === "ally") this.events.push(operator === "contested" ? "Bridge house contested" :
        operator !== team ? "Station infantry beside a bridge control house" : "Clear the crossing first");
      return false;
    }
    this.hq.bridgeRaised = !this.hq.bridgeRaised;
    if (team === "ally" || spans.some(r => this.inSight(r.x,r.y))) this.hq.observedBridgeRaised = this.hq.bridgeRaised;
    this.nav?.rebuild();
    return true;
  }
  missionMarkers() {
    const id = this.operation.scenario;
    if (!id) return [];
    const p = this.operation.locations,
      state = this.hq.missionState;
    const mark = (point, label, radius = 2) => (point ? [{ x: point.x, y: point.y, label, radius }] : []);
    switch (id) {
      case "fieldSchool":
        switch (state.step) {
          case 0:
            return mark(
              this.units.find((u) => u.team === "ally" && u.type === "tank"),
              "Select tank",
            );
          case 1:
            return mark(p[0], "Driving range");
          case 2:
            return mark(this.sites[1], "Oil field");
          case 3:
          case 6: {
            const type = state.step === 3 ? "factory" : "barracks";
            const building = this.facilities.find(b => b.team === "ally" && b.type === type);
            return building ? mark(building, TYPES[type].name) : mark(this.hq, "Build near HQ", 5);
          }
          case 4:
          case 7: {
            const type = state.step === 4 ? "factory" : "barracks";
            return mark(this.facilities.find(b => b.built && b.team === "ally" && b.type === type), TYPES[type].name);
          }
          case 5:
            return [...mark(this.missionUnits("trainingHauler")[0], "New hauler", 1),
              ...mark(this.sites[1], "Oil well")];
          default:
            return mark(p[1], "Practice target");
        }
      case "relayWatch":
        return mark(p[0], "Relay", 5);
      case "safePassage":
        return [
          ...mark(p[0], "Roadhead", 4),
          ...(this.operation.canyon ? [...mark(p[2], "Copper Narrows"), ...mark(p[3], "Open basin"), ...mark(p[5], "Western gate")] : []),
          ...this.missionUnits("convoy")
            .filter((u) => !u.evacuated)
            .flatMap((u) => mark(u, "Convoy", 1)),
        ];
      case "coldStart":
        if (state.step === 3 || state.assault) return mark(this.enemy, this.enemy.hp > 0 ? "Enemy outpost" : "Secure the outpost", 8);
        return this.missionUnits("salvage")
          .filter((u) => !u.restored)
          .flatMap((u) => mark(u, "Damaged tank", 1));
      case "breakwater":
        return this.facilities
          .filter((b) => b.missionRole === "battery" && b.hp > 0)
          .flatMap((b) => mark(b, "Shore battery"));
      case "airBridge":
        return !this.units.some((u) => u.passengers?.some((v) => v.missionRole === "survivor")) &&
          this.missionUnits("survivor").some((u) => distance(u, p[1]) > 4)
          ? [...mark(p[0], "Pick up squad"), ...mark(p[1], "Landing zone", 4)]
          : mark(p[1], "Landing zone", 4);
      case "lastLight": {
        const plan = this.hordePlan();
        return plan.lanes.map((lane, i) => ({
          ...p[lane],
          label: i > 0 ? "Flanking approach" : plan.boss ? "Boss approach" : state.waiting ? "Next approach" : "Horde approach",
          radius: 3,
        }));
      }
      case "oilRun":
        return mark(this.sites[1], "Home oil field");
    }
  }
  updateMissionRules(dt) {
    const id = this.operation.scenario;
    const state = this.hq.missionState,
      p = this.operation.locations;
    if (id === "fieldSchool") {
      const ally = this.units.filter((u) => u.team === "ally" && u.hp > 0);
      const completed = [
        state.selectedTank,
        ally.some((u) => u.type === "tank" && distance(u, p[0]) <= 2),
        this.sites.some((s) => s.team === "ally" && s.type === "oil" && s.built),
        this.facilities.some(b => b.team === "ally" && b.type === "factory" && b.built),
        this.missionUnits("trainingHauler").length > 0,
        state.hauledOil,
        this.facilities.some((b) => b.team === "ally" && b.type === "barracks" && b.built),
        ally.some((u) => u.type === "infantry" && u.sourceId),
        state.attackOrdered && !this.missionUnits("practice").length,
      ];
      if (completed[state.step]) {
        state.step++;
        if (state.step === 8) {
          const target = this.spawn("truck", p[1], "enemy");
          target.missionRole = "practice";
          this.stopUnits([target]);
        }
        if (state.step === 9) this.end = "Field training complete";
      }
    } else if (id === "oilRun") {
      if (this.stats.ally.oilDelivered >= 650) this.end = "Oil contract fulfilled";
      else if (this.time >= 360) this.end = "Evacuation deadline missed";
    } else if (id === "relayWatch") {
      const occupying = this.units.filter(
        (u) => u.hp > 0 && TYPES[u.type].damage && movementLayer(u.type) === 0 && distance(u, p[0]) <= 5,
      );
      const defending = occupying.some((u) => u.team === "ally");
      if (defending) {
        state.relayCountdown = (state.relayCountdown || 0) - dt;
        if (state.relayCountdown <= 0) this.launchRelayWave(state);
      }
      state.held =
        defending && !occupying.some((u) => u.team === "enemy")
          ? state.held + dt
          : 0;
      if (state.held >= 45) this.end = "Signal transmitted";
    } else if (id === "safePassage") {
      const convoy = this.missionUnits("convoy");
      for (const truck of convoy)
        if (!truck.evacuated && distance(truck, p[0]) <= 4) {
          truck.evacuated = true;
          state.step++;
          this.stopUnits([truck]);
        }
      if (state.step >= 2) this.end = "Convoy delivered";
      else if (
        state.step +
          convoy.filter((u) => !u.evacuated).length +
          this.units
            .flatMap((u) => u.passengers || [])
            .filter((u) => u.missionRole === "convoy" && !u.evacuated).length <
        2
      )
        this.end = "Convoy lost";
    } else if (id === "breakwater") {
      if (!this.facilities.some((b) => b.missionRole === "battery")) this.end = "Channel reopened";
      else if (this.fixedForces && !this.missionUnits("fleet").length) this.end = "Fleet lost";
    } else if (id === "coldStart") {
      const tanks = this.missionUnits("salvage");
      const embarked = this.units.flatMap(u => u.passengers || []).filter(u => u.missionRole === "salvage" && u.hp > 0);
      if (state.step < 3) {
        for (const u of tanks)
          if (!u.restored && u.hp >= u.maxHp) {
            u.restored = true;
            state.step++;
          }
        if (state.step === 3) this.notice("Column restored · take your tanks to the marked enemy outpost");
        else if (!this.fixedForces && state.step + [...tanks, ...embarked].filter(u => !u.restored).length < 3)
          this.end = "Recovery tank lost";
        else if (this.fixedForces && !this.facilities.some(b => b.team === "ally" && b.type === "factory"))
          this.end = "Repair outpost lost";
      }
      if (this.fixedForces && !state.assault && tanks.some(u => distance(u, this.enemy) <= 14))
        state.assault = true;
      if ((this.fixedForces || state.step === 3) && !tanks.length && !embarked.length) this.end = "Recovery column lost";
      else if ((state.step === 3 || state.assault) && this.enemy.hp <= 0 && tanks.some(u => distance(u, this.enemy) <= 8))
        this.end = "Outpost secured";
    } else if (id === "airBridge") {
      if (!state.patrolMoving && this.time >= 90) {
        this.command(this.missionUnits("patrol"), p[0], null, "attackMove");
        state.patrolMoving = true;
        this.warn("Patrol entering the pickup zone", p[0], 1, 12);
      }
      const onGround = this.missionUnits("survivor");
      const aboard = this.units
        .flatMap((u) => u.passengers || [])
        .filter((u) => u.missionRole === "survivor");
      const home = onGround.filter((u) => distance(u, p[1]) <= 4);
      if (home.length >= 4) this.end = "Squad extracted";
      else if (onGround.length + aboard.length < 4) this.end = "Rescue team lost";
      else if (this.time >= 240) this.end = "Extraction window closed";
    } else if (id === "lastLight") {
      if (state.waiting && this.time >= state.nextWave) {
        this.launchHorde();
      } else if (!state.waiting && !this.missionUnits("horde").length) {
        state.cleared = state.wave;
        state.nextWave = this.time + 18;
        state.waiting = true;
      }
    }
  }
  scenarioObjective() {
    const s = this.hq.missionState;
    switch (this.operation.scenario) {
      case "fieldSchool": {
        const buildingType = s.step === 2 ? "oil" : s.step <= 4 ? "factory" : "barracks";
        const buildings = (buildingType === "oil" ? this.sites : this.facilities)
          .filter(b => b.team === "ally" && b.type === buildingType);
        const unitType = s.step === 4 ? "truck" : "infantry";
        const job = buildings.flatMap(b => b.queue || []).find(j => j.type === unitType);
        let instruction = [
          "Click Locate objective, then click the battle tank inside the ring.",
          "With the tank selected, click Move (M) in Orders. Click the driving range ring and wait for the tank.",
          "Click Build (B), choose Oil well, then click the marked oil field near HQ.",
          "Click Build (B), choose Vehicle factory (190 metal), then click where all 4 × 3 tiles are green near HQ.",
          "Click the finished Vehicle factory. In Factory Production, click Hauler (85 metal) once. It rolls out after 4 seconds.",
          "Click the marked new hauler, click Assign route (R) in Orders, then click your finished Oil well. The hauler delivers to the refinery automatically.",
          "Click Build (B), choose Barracks (110 metal), then click where all 3 × 2 tiles are green near HQ.",
          "Click the finished Barracks. In Barracks Production, click Infantry (45 metal) once. Wait for the soldier to appear.",
          "Click your battle tank or infantry. Click Attack Move (A) in Orders, then click inside the practice target ring.",
        ][Math.min(8, s.step)];
        const construction = buildings.find(b => b.remaining > 0);
        if ([2, 3, 6].includes(s.step) && construction)
          instruction = TYPES[buildingType].name + " is under construction. Wait " + Math.ceil(construction.remaining) + "s for it to finish.";
        else if ((s.step === 4 || s.step === 7) && job)
          instruction = TYPES[unitType].name + " is queued. Watch the building exit for your new unit.";
        else if (s.step === 5 && this.missionUnits("trainingHauler").some(u => u.manual && u.job?.type === "oil"))
          instruction = "Oil route assigned. Leave the hauler on this route until it unloads oil at your refinery.";
        return "Drill " + Math.min(9, s.step + 1) + "/9 · " + instruction;
      }
      case "relayWatch":
        return "Hold the relay · " + Math.floor(s.held) + "/45s · " +
          (s.relayWave ? "Counterattack " + s.relayWave : "Move armed ground troops into the ring");
      case "oilRun":
        return (
          "Deliver oil · " +
          Math.min(650, this.stats.ally.oilDelivered) +
          "/650 · " +
          Math.max(0, Math.ceil(360 - this.time)) +
          "s left"
        );
      case "safePassage":
        return (this.operation.canyon ? "Escort the trucks through Copper Narrows, the open basin and the western gate" : "Move the marked trucks to the roadhead") + " · " + s.step + "/2 delivered";
      case "breakwater":
        return (
          "Destroy the marked shore batteries · " +
          (3 - this.facilities.filter((b) => b.missionRole === "battery").length) +
          "/3"
        );
      case "coldStart":
        if (s.step === 3 || s.assault) return this.enemy.hp > 0 ? "Part 2/2 · Attack the marked enemy outpost with your tanks" :
          "Part 2/2 · Bring a surviving tank into the outpost ring";
        return (this.fixedForces ? "Part 1/2 · Select the damaged tanks and choose Repair (V)" :
          "Part 1/2 · Build a factory and repair the tanks (V)") + " · " + s.step + "/3 restored";
      case "airBridge":
        return (
          "Use the helicopter to pick up (G) four riflemen and unload (U) in the home ring · " +
          Math.max(0, Math.ceil(240 - this.time)) +
          "s left"
        );
      case "lastLight": {
        const plan = this.hordePlan();
        const fronts = plan.lanes.length > 1 ? " · Two fronts" : "";
        const status = s.waiting
          ? Math.max(0, Math.ceil(s.nextWave - this.time)) + "s to contact · " + s.cleared + " cleared"
          : this.missionUnits("horde").length + " hostiles remaining";
        return "Wave " + plan.wave + " · " + plan.name + fronts + " · " + status;
      }
    }
  }
  campX(originalX) {
    if (this.operation.oppositeShore)
      return this.operation.enemy.x - (originalX - PREVIOUS_OPERATIONS.tidewater.enemy.x);
    return originalX + (this.operation.shift?.x || 0);
  }
  addDeposit(type, x, y) {
    this.sites.push({
      ...this.make(type, { x, y }, "neutral"),
      contested: true,
      built: false,
      reserve: 0,
      capacity: 160,
      loader: null,
    });
  }
  updateSight() {
    this.visibleTiles.fill(0);
    for (const source of [...this.units, ...this.structures]) {
      if (
        source.team !== "ally" ||
        source.hp <= 0 ||
        source.aboard ||
        (source.angle === undefined && !source.built && source !== this.hq)
      )
        continue;
      const radius = sightRadius(source.type, unitStats(source));
      for (
        let y = Math.max(MAP.top, Math.ceil(source.y - radius - 0.5));
        y <= Math.min(MAP.bottom - 1, source.y + radius - 0.5);
        y++
      ) {
        const width = Math.sqrt(
          Math.max(0, radius ** 2 - (y + 0.5 - source.y) ** 2),
        );
        const row = (y - MAP.top) * MAP.size - MAP.left;
        const start =
          row + Math.max(MAP.left, Math.ceil(source.x - width - 0.5));
        const end =
          row + Math.min(MAP.right, Math.floor(source.x + width - 0.5) + 1);
        this.visibleTiles.fill(1, start, end);
        this.explored.fill(1, start, end);
      }
    }
    const port = this.operation.port;
    if (port && bridgeSpans(port).some(r => this.inSight(r.x,r.y))) this.hq.observedBridgeRaised = this.hq.bridgeRaised;
    this.sightTime = this.time;
    this.sightVersion = (this.sightVersion || 0) + 1;
  }
  inSight(x, y, tiles = this.visibleTiles) {
    if (x < MAP.left || x >= MAP.right || y < MAP.top || y >= MAP.bottom)
      return false;
    return !!tiles[
      (Math.floor(y) - MAP.top) * MAP.size + Math.floor(x) - MAP.left
    ];
  }
  spotted(o) {
    return (
      (o.team === "ally" &&
        (o.built || o.remaining || o === this.hq || o.angle !== undefined)) ||
      this.inSight(o.x, o.y)
    );
  }
  make(type, p, team = "ally") {
    return {
      id: ++this.id,
      type,
      team,
      x: p.x,
      y: p.y,
      hp: TYPES[type].hp,
      maxHp: TYPES[type].hp,
    };
  }
  rosterStats(type, team = "ally") {
    const owner = team === "ally" ? this.hq : this.enemy;
    return ROSTERS[owner?.faction]?.[type] || TYPES[type] || PROJECTS[type];
  }
  fitUnit(unit, faction) {
    const previous = unitStats(unit);
    unit.variant = faction;
    const stats = unitStats(unit);
    if (stats !== previous) {
      const max = Math.round(unit.maxHp * stats.hp / previous.hp);
      unit.hp = max * (unit.hp / unit.maxHp);
      unit.maxHp = max;
    }
    for (const passenger of unit.passengers || []) this.fitUnit(passenger, faction);
  }
  fitArmies() {
    for (const unit of this.units) this.fitUnit(unit, this.headquartersOf(unit).faction);
  }
  makeUnit(type, p, team) {
    const u = {
      ...this.make(type, p, team),
      goal: null,
      order: null,
      angle: 0,
      cool: 0,
      job: null,
      cargo: 0,
      cargoType: null,
      progress: 0,
    };
    if (TYPES[type].seats) u.passengers = [];
    this.fitUnit(u, this.headquartersOf(u)?.faction);
    return u;
  }
  spawn(type, p, team = "ally") {
    const u = this.makeUnit(type, p, team);
    this.units.push(u);
    return u;
  }
  notice(s) {
    this.events.push(s);
  }
  warn(label, point, priority, duration) {
    if (
      this.alert &&
      this.alert.until > this.time &&
      this.alert.priority > priority
    )
      return;
    this.alert = {
      label,
      x: point.x,
      y: point.y,
      priority,
      until: this.time + duration,
    };
  }
  stock(team) {
    return team === "enemy" ? this.enemyStock : this;
  }
  tradeBlock(refinery, type) {
    if (!Object.hasOwn(RESOURCE_TRADES, type)) return "Unknown exchange";
    if (this.end) return "Operation complete";
    if (!this.facilities.includes(refinery) || refinery.team !== "ally" ||
        !["refinery", "seaRefinery"].includes(refinery.type) || !refinery.built || refinery.hp <= 0)
      return "Select an operating friendly refinery";
    const trade = RESOURCE_TRADES[type];
    const missing = Math.ceil(trade.cost - this[trade.from]);
    return missing > 0 ? "Need " + missing + " more " + trade.from : "";
  }
  exchange(refinery, type) {
    if (this.tradeBlock(refinery, type)) return false;
    const {from, cost, to, amount} = RESOURCE_TRADES[type];
    this[from] -= cost;
    this[to] += amount;
    return true;
  }
  canBuy(type, team = "ally", count = 1) {
    const [metal, oil] = this.rosterStats(type, team).cost,
      account = this.stock(team);
    return account.metal >= metal * count && account.oil >= oil * count;
  }
  shortfall(type, team = "ally", count = 1) {
    const stock = this.stock(team);
    const missing = ["metal", "oil"]
      .map((resource, i) => {
        const amount = Math.ceil(
          this.rosterStats(type, team).cost[i] * count - stock[resource],
        );
        return amount > 0 ? amount + " more " + resource : "";
      })
      .filter(Boolean);
    return missing.length ? "Need " + missing.join(" and ") : "";
  }
  pay(type, team, count = 1) {
    const [metal, oil] = this.rosterStats(type, team).cost,
      account = this.stock(team);
    account.metal -= metal * count;
    account.oil -= oil * count;
  }
  get homeAnchor() {
    if (!this.fixedForces) return this.hq;
    return this.facilities.find(b => b.team === "ally") || this.units.find(u => u.team === "ally");
  }
  get structures() {
    if (this.fixedForces) return this.operationId === "coldStart" ? [this.enemy, ...this.facilities] : this.facilities;
    return [this.hq, this.enemy, ...this.sites, ...this.facilities];
  }
  refineries(team = "ally", type = "refinery") {
    return this.facilities.filter(
      (p) => p.type === type && p.team === team && p.built && p.hp > 0,
    );
  }
  inBuildReach(x, y, team, structures) {
    return structures.some(
      (b) =>
        b.team === team &&
        b.hp > 0 &&
        (b.built || b === this.hq || b === this.enemy) &&
        (x - b.x) ** 2 + (y - b.y) ** 2 <=
          (TYPES[b.type].buildRadius || BUILD_RADIUS) ** 2,
    );
  }
  tileAvailable(col, row, team = "ally", type, structures = this.structures) {
    const amphibious = TYPES[type]?.amphibious;
    const water =
        TYPES[type]?.offshore ||
        (amphibious && inWater(col + 0.5, row + 0.5, this.operation)),
      x = col + 0.5,
      y = row + 0.5;
    if (
      !Number.isInteger(col) ||
      !Number.isInteger(row) ||
      col < MAP.left ||
      col >= MAP.right ||
      row < MAP.top ||
      row >= MAP.bottom ||
      (this.operation.port && portRightOfWay(x,y,this.operation.port)) ||
      !this.inBuildReach(x, y, team, structures) ||
      (water && !amphibious && !this.operation.coastal)
    )
      return false;
    if (water) {
      if (!waterTile(col, row, this.operation)) return false;
    } else if (
      onMesa(x, y, this.operation) ||
      inWater(x, y, this.operation, -0.38) ||
      this.operation.roads.some((path) =>
        path.slice(1).some((b, i) => segmentDistance(x, y, path[i], b) < 0.83),
      )
    )
      return false;
    if (!water && this.nav) {
      // The half-tile terrain grid includes impassable trees and rock outcrops.
      for (let dx = 0; dx <= 1; dx += 0.5)
        for (let dy = 0; dy <= 1; dy += 0.5)
          if (
            !this.nav.terrainCost[this.nav.cell({ x: col + dx, y: row + dy })]
          )
            return false;
    }
    for (const b of structures) {
      const [w, d] =
        b.savedTiles ||
        TYPES[b.type].tiles ||
        (b === this.hq || b === this.enemy ? [3.4, 2.8] : [2.8, 2.2]);
      if (Math.abs(b.x - x) < w / 2 + 0.49 && Math.abs(b.y - y) < d / 2 + 0.49)
        return false;
      // Keep an approach to each building exit and extractor loading bay.
      if (
        b.type !== "shipyard" &&
        !TYPES[b.type].buildRadius &&
        !TYPES[b.type].defense &&
        !TYPES[b.type].research &&
        b !== this.hq &&
        b !== this.enemy &&
        Math.abs(x - (b.x + w / 2 + 0.6)) < 1 &&
        Math.abs(y - (b.y + 0.5)) < 0.9
      )
        return false;
    }
    return true;
  }
  footprint(type, point, team = "ally") {
    const [w, d] = TYPES[type].tiles,
      col = Math.round(point.x - w / 2),
      row = Math.round(point.y - d / 2);
    const x = col + w / 2,
      y = row + d / 2;
    if (
      !(
        col >= MAP.left &&
        col + w <= MAP.right &&
        row >= MAP.top &&
        row + d <= MAP.bottom
      )
    )
      return { x, y, col, row, w, d, valid: false };
    let valid = true;
    const structures = this.structures;
    for (let tx = col; tx < col + w; tx++)
      for (let ty = row; ty < row + d; ty++)
        if (!this.tileAvailable(tx, ty, team, type, structures)) valid = false;
    if (
      this.units.some((u) => {
        const stats = unitStats(u);
        if (stats.altitude || u.hp <= 0) return false;
        const hull = TYPES[type].offshore && stats.naval;
        const length = hull ? (stats.hullLength || 2.4) / 2 : 0;
        const padX = hull ? 0.5 + length * Math.abs(Math.cos(u.angle)) : 0.24;
        const padY = hull ? 0.5 + length * Math.abs(Math.sin(u.angle)) : 0.24;
        return (
          Math.abs(x - u.x) < w / 2 + padX && Math.abs(y - u.y) < d / 2 + padY
        );
      })
    )
      valid = false;
    // The exit belongs to this building's truck or production queue.
    if (
      type !== "shipyard" &&
      (TYPES[type].produces || type === "refinery") &&
      this.nav &&
      !this.landingGround(this.exitPoint({ x, y, type }))
    )
      valid = false;
    return { x, y, col, row, w, d, valid };
  }
  canPlace(site, type, team = "ally") {
    return (
      !!site &&
      this.sites.includes(site) &&
      site.type === type &&
      (site.team === team || (site.contested && site.team === "neutral")) &&
      !site.built &&
      !site.remaining &&
      (!TYPES[type].offshore || !this.units.some(u => TYPES[u.type].naval && u.hp > 0 &&
        Math.abs(u.x - site.x) < 1.9 + unitRadius(u.type) &&
        Math.abs(u.y - site.y) < 1.5 + unitRadius(u.type)))
    );
  }
  build(site, type, team = "ally") {
    const faction = factionFor(team === "ally" ? this.hq : this.enemy);
    if (
      this.fixedForces || this.end ||
      !site ||
      !TYPES[type]?.buildTime ||
      (TYPES[type].faction && type !== faction.building && type !== faction.battery) ||
      (TYPES[type].coastal && !this.operation.coastal) ||
      !this.canBuy(type, team)
    )
      return null;
    if (TYPES[type].tiles) {
      const footprint = this.footprint(type, site, team);
      if (!footprint.valid) return null;
      site = this.make(type, footprint, team);
      this.facilities.push(site);
    } else if (!this.canPlace(site, type, team)) return null;
    this.pay(type, team);
    Object.assign(site, {
      team,
      built: false,
      remaining: TYPES[type].buildTime,
      hp: 0,
      queue: [],
    });
    this.nav?.rebuild();
    return site;
  }
  exitPoint(building, type) {
    const width =
      (building.savedTiles || TYPES[building.type]?.tiles)?.[0] || 3;
    if (TYPES[building.type]?.offshore) {
      const large = TYPES[type]?.hullLength;
      const point = mapPoint(
        building.x + (building.team === "enemy" && this.operation.oppositeShore ? -1 : 1) * (width / 2 + (large ? 3.25 : 1)),
        building.y,
      );
      if (!this.nav) return point;
      const grid = large ? this.nav.deepWaterCost : this.nav.waterCost;
      if (grid[this.nav.cell(point)]) return point;
      return { ...this.nav.snap(building, grid) };
    }
    return { x: building.x + width / 2 + 0.5, y: building.y + 0.5 };
  }
  nearbyUnits(o) {
    return this.units.filter(
      (u) => u.team === "ally" && u.hp > 0 && distance(u, o) <= 5,
    );
  }
  groupMembers(slot, includePassengers = false) {
    return this.groups[slot].filter(
      (o) =>
        o.team === "ally" &&
        o.hp > 0 &&
        (this.units.includes(o) ||
          (includePassengers && o.aboard) ||
          (o.built && this.structures.includes(o))),
    );
  }
  saveGroup(slot, members) {
    if (!this.groups[slot] || !members.length) return false;
    const valid = members.every((o) => o.team === "ally" && o.hp > 0);
    const mobile = members.every((o) => this.units.includes(o));
    const structures = this.structures;
    const matchingBuildings = members.every(
      (o) =>
        o.built &&
        o.type === members[0].type &&
        structures.includes(o),
    );
    if (!valid || (!mobile && !matchingBuildings)) return false;
    this.groups[slot] = [...new Set(members)];
    return true;
  }
  canRally(o) {
    return (
      !!o &&
      o.team === "ally" &&
      !TYPES[o.type].buildRadius &&
      !TYPES[o.type].defense &&
      !TYPES[o.type].research &&
      (o === this.hq || o.built || o.remaining > 0)
    );
  }
  setRally(building, p) {
    if (!this.canRally(building)) return false;
    const dest = mapPoint(p.x, p.y);
    const navigation = this.nav;
    building.rally =
      navigation &&
      !TYPES[building.type].produces?.every((type) => TYPES[type].altitude)
        ? navigation.snap(
            dest,
            TYPES[building.type].offshore
              ? navigation.waterCost
              : navigation.cost,
          )
        : dest;
    return true;
  }
  deploy(building, type) {
    const unit = this.spawn(
      type,
      TYPES[type].altitude ? building : this.exitPoint(building, type),
      building.team,
    );
    unit.goal =
      building.rally ||
      (building.team === "ally" ? this.hq : this.enemy).rally ||
      null;
    unit.sourceId = building.id;
    if (this.operation.scenario === "fieldSchool" && building.team === "ally" &&
        building.type === "factory" && type === "truck") unit.missionRole = "trainingHauler";
    if (TYPES[type].flightDeck)
      for (const aircraft of ["interceptor", "strikeJet"])
        this.addDeckPlane(unit, aircraft);
    if (!TYPES[type].loadSize) {
      if (!unit.goal && unit.team === "enemy") {
        const y = Math.max(MAP.top + 1, this.enemy.y - 2);
        const muster = TYPES[type].naval
          ? this.operation.ocean || this.operation.oppositeShore
            ? this.exitPoint(building, type)
            : { x: shore(y) + 2.5, y }
          : { x: this.enemy.x - 1.5, y };
        unit.goal =
          this.nav && !TYPES[type].altitude
            ? this.nav.snap(muster, this.nav.gridFor(unit))
            : muster;
      }
      if (unit.goal && TYPES[type].hullLength && this.nav)
        unit.goal = this.nav.snap(unit.goal, this.nav.gridFor(unit));
      unit.goal = this.rallySlot(unit, unit.goal);
    }
    if (type === "truck" && building.type === "refinery") unit.depot = building;
    return unit;
  }
  rallySlot(
    unit,
    rally,
    peers = this.units.filter(
      (u) =>
        u !== unit &&
        u.type !== "truck" &&
        u.sourceId === unit.sourceId &&
        u.hp > 0,
    ),
  ) {
    const center = rally || unit;
    const spacing =
      TYPES[unit.type].hullLength || (TYPES[unit.type].infantry ? 0.65 : 1.22);

    const occupied = (point) =>
      peers.some((u) => {
        const clearance =
          TYPES[unit.type].naval && TYPES[u.type].naval
            ? (spacing + (TYPES[u.type].hullLength || 1.22)) / 2
            : spacing;
        return distance(u.goal || u, point) < clearance * 0.85;
      });
    if (!occupied(center)) return rally;
    for (let ring = 1; ring <= 4; ring++) {
      for (let slot = 0; slot < 8 * ring; slot++) {
        const angle = (slot * Math.PI) / (4 * ring);
        const p = {
          x: center.x + spacing * ring * Math.cos(angle),
          y: center.y + spacing * ring * Math.sin(angle),
        };
        if (
          p.x <= MAP.left ||
          p.x >= MAP.right ||
          p.y <= MAP.top ||
          p.y >= MAP.bottom ||
          occupied(p)
        )
          continue;
        if (
          this.nav &&
          !TYPES[unit.type].altitude &&
          !this.nav.gridFor(unit)[this.nav.cell(p)]
        )
          continue;
        return p;
      }
    }
    return rally;
  }
  hasResearch(team, key) {
    return (
      (team === "ally" ? this.hq : this.enemy).designs?.includes(key) || false
    );
  }
  researchBlock(lab, key, team = "ally") {
    const project = PROJECTS[key];
    if (
      this.end ||
      !project ||
      project.legacy ||
      !TYPES[lab?.type]?.research ||
      lab.team !== team ||
      !this.facilities.includes(lab) ||
      lab.hp <= 0
    )
      return "Select a friendly research facility";
    if (!lab.built) return "Construction in progress";
    if (project.faction && (team === "ally" ? this.hq : this.enemy).faction !== project.faction)
      return "Requires " + FACTIONS[project.faction].name;
    if (project.facility !== lab.type)
      return "Requires the " + TYPES[project.facility].name;
    if (project.requires && !this.hasResearch(team, project.requires))
      return "Complete " + PROJECTS[project.requires].name + " first";
    if (this.hasResearch(team, key)) return "Research complete";
    if (
      this.facilities.some(
        (b) =>
          b.team === team &&
          b.hp > 0 &&
          (b.project?.key === key ||
            PROJECTS[b.project?.key]?.grants?.includes(key)),
      )
    )
      return "Research in progress";
    if (lab.project) return "Research facility busy";
    return this.shortfall(key, team);
  }
  startResearch(lab, key, team = "ally") {
    if (this.researchBlock(lab, key, team)) return false;
    this.pay(key, team);
    lab.project = { key, left: PROJECTS[key].seconds };
    return true;
  }
  trainingTime(type, team = "ally") {
    return this.rosterStats(type, team).trainTime;
  }
  productionBlock(buildings, type, team = "ally") {
    if (this.fixedForces) return "This operation uses the issued force";
    if (this.end || !buildings.length) return "No available producer";
    for (const b of buildings) {
      if (
        !this.facilities.includes(b) ||
        b.team !== team ||
        b.hp <= 0 ||
        !TYPES[b.type].produces?.includes(type)
      )
        return "Select a compatible producer";
    }
    if (!buildings.some(b => b.built)) return "Construction in progress";
    if (!buildings.some(b => b.built && b.queue.length < 5)) return "Production queues full";
    const required = TYPES[type].requires;
    if (required && !this.hasResearch(team, required))
      return "Research " + requiredResearch(required);
    return this.shortfall(type, team);
  }
  batchType(building, team = "ally") {
    return (team === "ally" ? this.hq : this.enemy).faction === "guild" && BATCHES[building?.type];
  }
  batchBlock(building, team = "ally") {
    const type = this.batchType(building, team);
    return !type ? "Select a Guild producer" : this.productionBlock([building], type, team) ||
      this.shortfall(type, team, 2.5);
  }
  trainBatch(building, team = "ally") {
    if (this.batchBlock(building, team)) return false;
    const type = this.batchType(building, team);
    const stock = this.stock(team);
    const [metal, oil] = batchCost(this.rosterStats(type, team).cost);
    stock.metal -= metal;
    stock.oil -= oil;
    const duration = this.trainingTime(type, team) * 2.5;
    building.queue.push({id: ++this.orderId, type, variant: "guild", batch: true, duration, left: duration});
    return true;
  }
  train(building, type, team = "ally") {
    const buildings = Array.isArray(building)
      ? [...new Set(building)]
      : [building];
    if (this.productionBlock(buildings, type, team)) return false;
    let producer, shortestWait = Infinity;
    for (const b of buildings) {
      if (!b.built || b.queue.length >= 5) continue;
      const wait = b.queue.reduce((sum, job) => sum + job.left, 0);
      if (wait < shortestWait) {
        producer = b;
        shortestWait = wait;
      }
    }
    this.pay(type, team);
    const duration = this.trainingTime(type, team);
    const variant = (team === "ally" ? this.hq : this.enemy).faction;
    producer.queue.push({ id: ++this.orderId, type, left: duration, duration, variant });
    return true;
  }
  refundFor(job) {
    const stats = unitStats(job);
    const remaining = bound(job.left / (job.duration || stats.trainTime), 0, 1);
    return (job.batch ? batchCost(stats.cost) : stats.cost).map(amount => Math.floor(amount * remaining));
  }
  canService(unit, building) {
    const stats = unitStats(unit);
    return (
      !!stats.trainTime &&
      !stats.infantry &&
      unit.hp > 0 &&
      building.team === unit.team &&
      building.built &&
      building.hp > 0 &&
      TYPES[building.type].produces?.includes(unit.type)
    );
  }
  repairStation(unit) {
    let best = null,
      shortest = Infinity;
    for (const b of this.facilities) {
      if (!this.canService(unit, b)) continue;
      const d = distance(unit, b);
      if (d < shortest) {
        best = b;
        shortest = d;
      }
    }
    return best;
  }
  leaveService(unit) {
    const station = unit.service;
    if (!station) return;
    station.repairLine = station.repairLine.filter((u) => u !== unit);
    unit.service = null;
    unit.serviceClock = 0;
    unit.serviceStatus = "";
  }
  requestRepair(unit, station = this.repairStation(unit)) {
    if (
      this.end ||
      !station ||
      !this.facilities.includes(station) ||
      !this.canService(unit, station) ||
      unit.hp >= unit.maxHp
    )
      return false;
    if (unit.service === station) return true;
    this.leaveService(unit);
    if (unit.job?.loader === unit.id) unit.job.loader = null;
    this.clearRoute(unit);
    unit.progress = 0;
    unit.service = station;
    unit.serviceClock = 0;
    unit.serviceStatus = "Returning for repair";
    (station.repairLine ||= []).push(unit);
    return true;
  }
  updateService(unit, dt) {
    const station = unit.service;
    const slot = station.repairLine.indexOf(unit);
    const point = TYPES[unit.type].altitude
      ? { x: station.x, y: station.y }
      : this.exitPoint(station, unit.type);
    if (slot > 0) {
      point.x += TYPES[unit.type].naval ? 1 : 0.65;
      point.y += 0.85 + Math.min(slot, 4) * 0.5;
      unit.serviceStatus = "Waiting for repair bay";
    }
    this.move(unit, point, dt, unitStats(unit).speed);
    if (slot > 0 || distance(unit, point) >= 0.65) return;
    const stock = this.stock(unit.team);
    if (stock.metal < 1) {
      unit.serviceStatus = "Waiting for repair metal";
      return;
    }
    unit.serviceStatus = "Repairing";
    const interval = station.type === "factory" ? 0.25 : 0.5;
    unit.serviceClock += dt;
    while (
      unit.serviceClock >= interval &&
      stock.metal >= 1 &&
      unit.hp < unit.maxHp
    ) {
      unit.serviceClock -= interval;
      stock.metal -= 1;
      unit.hp = Math.min(unit.maxHp, unit.hp + REPAIR_HP_PER_METAL);
      this.shots.push({
        x: station.x,
        y: station.y,
        z: 0.66,
        tx: unit.x,
        ty: unit.y,
        tz: (TYPES[unit.type].altitude || 0) + 0.34,
        life: 0.18,
        heal: true,
      });
    }
    if (unit.hp >= unit.maxHp) {
      this.leaveService(unit);
      if (unit.type !== "truck") {
        const clearance = unitRadius(unit.type) * 2 + 0.8;
        let exit = mapPoint(point.x + clearance, point.y);
        if (this.nav && !TYPES[unit.type].altitude)
          exit = this.nav.snap(exit, this.nav.gridFor(unit));
        unit.goal = this.rallySlot(
          unit,
          station.rally || exit,
          this.units.filter(
            (v) =>
              v !== unit &&
              v.type !== "truck" &&
              v.hp > 0 &&
              movementLayer(v.type) === movementLayer(unit.type),
          ),
        );
      }
      if (unit.team === "ally")
        this.notice(TYPES[unit.type].name + " repaired");
    }
  }
  cancelProduction(building, job, team = "ally") {
    if (
      this.end ||
      !this.facilities.includes(building) ||
      building.team !== team ||
      !building.built ||
      building.hp <= 0
    )
      return null;
    const index = building.queue.indexOf(job);
    if (index < 0) return null;
    const [metal, oil] = this.refundFor(job);
    building.queue.splice(index, 1);
    if (job.batch) delete building.reinforce;
    const stock = this.stock(team);
    stock.metal += metal;
    stock.oil += oil;
    return { metal, oil };
  }
  researchRate(lab) {
    if (!lab) return 1;
    const boosted = this.facilities.some(f => f.type === "forge" && f.built &&
      f.hp > 0 && f.team === lab.team && distance(f, lab) <= TYPES.forge.effectRadius);
    return boosted ? 1.25 : 1;
  }
  updateBuildings(dt, team) {
    for (const b of [...this.facilities, ...this.sites]) {
      if (team && b.team !== team) continue;
      if (b.remaining > 0) {
        if (!standing(b)) continue;
        const damage = Math.max(0, constructionCapacity(b) - b.hp);
        b.remaining = Math.max(0, b.remaining - dt);
        b.hp = constructionCapacity(b) - damage;
        if (!b.remaining) {
          b.built = true;
          if (b.type === "refinery") {
            this.deploy(b, "truck");
          }
          if (b.team === "ally")
            this.notice(TYPES[b.type].name + " operational");
        }
        continue;
      }
      if (b.built && b.hp > 0 && b.project) {
        b.project.left -= dt * this.researchRate(b);
        if (b.project.left <= 0) {
          const key = b.project.key,
            hq = b.team === "ally" ? this.hq : this.enemy;
          hq.designs = [
            ...new Set([
              ...(hq.designs || []),
              ...(PROJECTS[key].grants || [key]),
            ]),
          ];
          b.project = null;
          if (b.team === "ally")
            this.notice(
              PROJECTS[key].name + " complete · " + PROJECTS[key].role,
            );
        }
      }
      if (!b.built || b.hp <= 0) continue;
      if (b.type === "bastion" && this.time >= (b.nextPulse || 0)) {
        for (const u of this.units)
          if (u.team === b.team && u.hp > 0 && distance(u, b) <= TYPES.bastion.effectRadius)
            u.hp = Math.min(u.maxHp, u.hp + 20);
        b.nextPulse = this.time + 8;
      }
      if (b.reinforce && !b.queue?.length) this.trainBatch(b, b.team);
      if (!b.queue?.length) continue;
      const job = b.queue[0];
      job.left -= dt;
      if (job.left <= 0) {
        const count = job.batch ? 3 : 1;
        for (let i = 0; i < count; i++) this.deploy(b, job.type);
        this.stats[b.team].produced += count;
        b.queue.shift();
        if (b.team === "ally") this.notice((job.batch ? "3 × " : "") + TYPES[job.type].name + " ready");
      }
    }
  }
  prepareMarch(team) {
    this.marchSteps = new Map();
    const groups = new Map();
    for (const u of this.units) {
      if ((team && u.team !== team) || !u.march || !u.goal || u.hp <= 0) continue;
      if (!groups.has(u.march.id)) groups.set(u.march.id, []);
      groups.get(u.march.id).push(u);
    }
    for (const group of groups.values()) {
      const pace = Math.min(...group.map((u) => unitStats(u).speed));
      const progress = (u) => u.march.length - distance(u, u.goal);
      const tail = Math.min(...group.map(progress));
      const queue = new Map();
      for (const u of group.sort((a, b) => a.march.rank - b.march.rank)) {
        const m = u.march,
          dir = m.crossing;
        let point = u.goal,
          speed = pace;
        if (dir) {
          const along = (u.x - BRIDGE.x) * dir;
          const mouth = BRIDGE.halfLength + 0.85;
          const laneY = BRIDGE.y - dir * 0.68;
          const lane = this.nav?.bridgeLane(dir) || {
            entry: { x: BRIDGE.x - dir * mouth, y: laneY },
            exit: { x: BRIDGE.x + dir * mouth, y: laneY },
          };
          const ahead = queue.get(dir) || 0;
          if (
            along >= mouth - 0.18 ||
            (m.entered && distance(u, lane.exit) < 0.24)
          ) {
            m.crossing = 0;
            m.crossed = true;
          } else {
            const entry = {
              x: lane.entry.x - dir * (ahead % 6) * 1.3,
              y: lane.entry.y - dir * Math.floor(ahead / 6) * 1.3,
            };
            if (
              !m.entered &&
              !ahead &&
              (distance(u, entry) < 0.4 ||
                (along >= -mouth && Math.abs(u.y - lane.entry.y) < 0.65))
            )
              m.entered = true;
            point = m.entered ? lane.exit : entry;
            if (!m.entered || along < -mouth + 1.2) queue.set(dir, ahead + 1);
          }
        } else if (
          !m.crossed ||
          Math.abs(u.x - BRIDGE.x) > BRIDGE.halfLength + 2.5
        ) {
          // A leader eases off while a squadmate detours. A separated member can still close the gap.
          speed *= bound(1.25 - (progress(u) - tail) * 0.22, 0.35, 1);
        }
        this.marchSteps.set(u, { point, speed });
      }
    }
  }
  move(u, p, dt, speed) {
    const stepOrder = p === u.goal && u.march && this.marchSteps?.get(u);
    const intermediate = stepOrder && stepOrder.point !== u.goal;
    if (stepOrder) {
      p = stepOrder.point;
      speed = Math.min(speed, stepOrder.speed);
    }
    const routed = this.nav && !TYPES[u.type].altitude;
    if (routed) {
      const cell = this.nav.cell(p);
      const key = cell + ":" + this.nav.version;
      let detour =
        u.type !== "truck" && u.inTraffic && this.time >= (u.detourAt || 0);
      if (stepOrder && this.time >= (u.lookAheadAt || 0)) {
        u.lookAheadAt = this.time + 0.65;
        const next = u.path?.[0] || p;
        const length = distance(u, next);
        if (length > 0.05) {
          const ahead = {
            x: u.x + (next.x - u.x) * Math.min(1, 1.5 / length),
            y: u.y + (next.y - u.y) * Math.min(1, 1.5 / length),
          };
          detour ||= this.units.some(
            (v) =>
              v !== u &&
              v.type !== "truck" &&
              !movementLayer(v.type) &&
              v.hp > 0 &&
              (!v.goal || v.march?.id !== u.march.id) &&
              distance(v, ahead) <
                unitRadius(v.type) + unitRadius(u.type) + 0.18 &&
              distance(v, ahead) < distance(v, u),
          );
        }
      }
      if (u.pathKey !== key || detour) {
        if (detour) u.detourAt = this.time + 1 + (u.id % 5) * 0.1;
        u.pathKey = key;
        u.path =
          stepOrder && !detour && this.nav.clearSegment(u, p, this.nav.gridFor(u))
            ? [{ x: p.x, y: p.y }]
            : this.nav.route(u, p, detour);
        u.pathEnd = u.path.at(-1);
      }
      // A goal may move within its half-tile between route calculations.
      if (u.pathEnd && this.nav.gridFor(u)[cell]) {
        u.pathEnd.x = p.x;
        u.pathEnd.y = p.y;
      }
      while (u.path.length && distance(u, u.path[0]) < 0.045) u.path.shift();
      if (!u.path.length) {
        if (!u.pathEnd) return false;
        if (distance(u, u.pathEnd) < 0.045) return !intermediate;
        u.path.push(u.pathEnd);
      }
      // Once pushed off a waypoint, rejoin the route ahead if that segment is clear.
      if (
        u.inTraffic &&
        u.path.length > 1 &&
        distance(u, u.path[0]) < 0.7 &&
        this.nav.clearSegment(u, u.path[1], this.nav.gridFor(u))
      )
        u.path.shift();
      p = u.path[0];
    }
    const dx = p.x - u.x,
      dy = p.y - u.y,
      d = Math.hypot(dx, dy);
    if (d < 0.045) return !intermediate;
    const step = Math.min(d, speed * dt);
    u.x += (dx * step) / d;
    u.y += (dy * step) / d;
    u.angle = Math.atan2(dy, dx);
    if (TYPES[u.type].armor) u.aimAngle = u.angle;
    return !intermediate && step === d && (!routed || u.path.length === 1);
  }
  haulReachable(unit, building) {
    if (!!TYPES[unit.type].naval !== !!TYPES[building.type].offshore) return false;
    if (!TYPES[unit.type].naval && this.operation.port?.spans) {
      if (!this.nav) return !this.hq.bridgeRaised || islandRegion(unit,this.operation) === islandRegion(building,this.operation);
      const dock = building.type === "refinery" ? this.exitPoint(building) : this.loadingPoint(building);
      const region = this.nav.groundRegion(this.nav.snap(unit));
      return region !== null && region === this.nav.groundRegion(dock);
    }
    if (!TYPES[unit.type].naval)
      return islandRegion(unit, this.operation) === islandRegion(building, this.operation);
    if (!this.nav) return true;
    const dock = this.exitPoint(building);
    const region = this.nav.waterRegion(unit);
    return region !== null && distance(building, dock) < 5 && this.nav.waterRegion(dock) === region;
  }
  assign(truck, site) {
    if (!TYPES[truck?.type]?.loadSize || truck.hp <= 0) return false;
    if (
      site !== null &&
      (!this.sites.includes(site) ||
        !site.built ||
        truck.team !== site.team ||
        !this.haulReachable(truck, site))
    )
      return false;
    if (truck.job?.loader === truck.id) truck.job.loader = null;
    this.leaveService(truck);
    this.clearRoute(truck);
    truck.hold = false;
    truck.job = site;
    truck.manual = site !== null;
    truck.progress = 0;
    truck.goal = null;
    return true;
  }
  loadingPoint(site) {
    return TYPES[site.type].offshore ? this.exitPoint(site) : { x: site.x + 1.55, y: site.y + 0.55 };
  }
  route(u, dt) {
    const stats = unitStats(u);
    if (
      !u.depot?.built ||
      u.depot.hp <= 0 ||
      !this.haulReachable(u, u.depot)
    )
      u.depot = this.refineries(u.team, stats.naval ? "seaRefinery" : "refinery")
        .filter(
          (b) =>
            this.haulReachable(u, b),
        )
        .sort((a, b) => distance(u, a) - distance(u, b))[0];
    if (!u.depot) return;
    if (u.cargo) {
      const dock = this.exitPoint(u.depot);
      this.move(u, dock, dt, stats.speed);
      if (distance(u, dock) < 0.32) {
        this.stock(u.team)[u.cargoType] += u.cargo;
        this.stats[u.team][u.cargoType + "Delivered"] += u.cargo;
        if (u.team === "ally" && u.cargoType === "oil")
          this.oilDelivered = true;
        if (u.missionRole === "trainingHauler" && u.manual && u.job?.type === "oil" && u.cargoType === "oil")
          this.hq.missionState.hauledOil = true;
        u.cargo = 0;
        if (!u.hold) u.goal = u.depot.rally || null;
        if (!u.manual) u.job = null;
      }
      return;
    }
    if (u.job && stats.naval && !this.haulReachable(u, u.job)) this.assign(u, null);
    if (!u.job) {
      const waiting = new Map();
      for (const other of this.units)
        if (
          other !== u &&
          other.job &&
          !other.cargo &&
          !other.stopped &&
          !other.service
        )
          waiting.set(other.job, 1 + (waiting.get(other.job) || 0));
      let best = -Infinity;
      for (const site of this.sites) {
        if (site.team !== u.team || !site.built || site.hp <= 0) continue;
        if (
          !this.haulReachable(u, site)
        )
          continue;
        const tripSeconds = (distance(u, site) + distance(site, u.depot)) / stats.speed;
        const available = site.reserve - stats.loadSize * (waiting.get(site) || 0);
        const score = available / (stats.loadTime + tripSeconds);
        if (score > best) {
          best = score;
          u.job = site;
        }
      }
    }
    const s = u.job;
    if (!s) return;
    const p = this.loadingPoint(s);
    const waiting = s.loader !== null && s.loader !== u.id;
    this.move(u, p, dt, stats.speed);
    if (distance(u, p) >= 0.45 || waiting || s.reserve < 1) return;
    if (s.loader === null) {
      if (s.reserve < 12) return;
      s.loader = u.id;
    }
    u.progress += dt;
    if (u.progress >= stats.loadTime) {
      u.cargo = Math.min(stats.loadSize, Math.floor(s.reserve));
      u.cargoType = TYPES[s.type].resource || s.type;
      u.goal = s.rally || null;
      s.reserve -= u.cargo;
      s.loader = null;
      u.progress = 0;
    }
  }
  landingGround(p) {
    return (
      p.x >= MAP.left &&
      p.x <= MAP.right &&
      p.y >= MAP.top &&
      p.y <= MAP.bottom &&
      !!this.nav?.cost[this.nav.cell(p)]
    );
  }
  addDeckPlane(carrier, type) {
    const plane = this.makeUnit(type, carrier, carrier.team);
    plane.homeDeck = carrier.id;
    plane.aboard = true;
    carrier.passengers.push(plane);
  }
  freeDeckSlots(carrier) {
    // A casualty retains its slot until the end of this tick queues its replacement.
    const assigned = this.units.filter((u) => u.homeDeck === carrier.id).length;
    return (
      TYPES[carrier.type].seats -
      carrier.passengers.length -
      assigned -
      (carrier.replacements?.length || 0)
    );
  }
  rebuildWing(carrier, dt) {
    const queue = carrier.replacements;
    if (!queue?.length) return;
    queue[0].left -= dt;
    while (queue.length && queue[0].left <= 0) {
      const job = queue.shift();
      this.addDeckPlane(carrier, job.type);
      this.stats[carrier.team].produced++;
      if (carrier.team === "ally")
        this.notice(TYPES[job.type].name + " replacement ready on deck");
      if (queue.length) queue[0].left += job.left;
    }
  }
  wingAtSea(carrier) {
    return this.units.filter(
      (u) => u.homeDeck === carrier.id && u.team === carrier.team && u.hp > 0,
    );
  }
  launchWing(carrier, p, target = null, defense = false) {
    if (
      !TYPES[carrier.type].flightDeck ||
      carrier.hp <= 0 ||
      !carrier.passengers.length
    )
      return 0;
    const wing = carrier.passengers.filter(
      (plane) =>
        (!defense ||
          (defense === "strike"
            ? plane.type === "strikeJet"
            : TYPES[plane.type].airOnly)),
    );
    if (!wing.length) return 0;
    carrier.passengers = carrier.passengers.filter(
      (plane) => !wing.includes(plane),
    );
    for (const [i, plane] of wing.entries()) {
      const along = 0.55 + i * 0.42;
      Object.assign(plane, {
        x: carrier.x + Math.cos(carrier.angle) * along,
        y: carrier.y + Math.sin(carrier.angle) * along,
        angle: carrier.angle,
        aboard: false,
        deckAltitude: 0.55,
        homeDeck: carrier.id,
      });
      this.units.push(plane);
    }
    if (target && target.hp > 0 && target.team !== carrier.team) {
      for (const plane of wing)
        this.command(
          [plane],
          p,
          target,
          canEngage(plane, target) ? "context" : "attackMove",
        );
    } else this.command(wing, p, null, "attackMove");
    if (defense) for (const plane of wing) plane.carrierDefense = true;
    return wing.length;
  }
  recoverPlanes(carrier, planes = this.wingAtSea(carrier)) {
    if (!TYPES[carrier.type].flightDeck || carrier.hp <= 0) return 0;
    let free = this.freeDeckSlots(carrier),
      count = 0;
    for (const plane of planes) {
      if (
        !TYPES[plane.type].fixedWing ||
        plane.hp <= 0 ||
        plane.aboard ||
        plane.team !== carrier.team ||
        !this.units.includes(plane)
      )
        continue;
      if (plane.homeDeck !== carrier.id && free <= 0) continue;
      if (plane.homeDeck !== carrier.id) free--;
      this.stopUnits([plane]);
      plane.stopped = false;
      plane.homeDeck = carrier.id;
      plane.returningToDeck = true;
      count++;
    }
    return count;
  }
  updateCarrierDefense(carrier) {
    let alert = false,
      airContact = null,
      surfaceContact = null,
      nearest = Infinity,
      nearestSurface = Infinity;
    if (carrier.autoLaunch !== false) {
      for (const contact of this.units) {
        if (contact.team === carrier.team || contact.hp <= 0 || contact.aboard)
          continue;
        const d = distance(carrier, contact);
        if (d > CARRIER_ALERT_RANGE) continue;
        alert = true;
        if (TYPES[contact.type].altitude && d < nearest) {
          airContact = contact;
          nearest = d;
        } else if (
          !TYPES[contact.type].altitude &&
          TYPES[contact.type].damage &&
          d < nearestSurface
        ) {
          nearestSurface = d;
          surfaceContact = contact;
        }
      }
    }
    if (
      surfaceContact &&
      this.launchWing(carrier, surfaceContact, surfaceContact, "strike") &&
      carrier.team === "ally"
    )
      this.notice("Carrier strike aircraft launched");
    if (
      alert &&
      carrier.passengers.some((p) => TYPES[p.type].airOnly)
    ) {
      this.launchWing(carrier, airContact || carrier, airContact, true);
      if (carrier.team === "ally")
        this.notice(
          airContact
            ? "Carrier fighters launched to intercept"
            : "Carrier fighters launched for air cover",
        );
    }
    for (const plane of this.wingAtSea(carrier)) {
      if (!plane.carrierDefense) continue;
      const target = plane.order;
      if (
        carrier.autoLaunch !== false &&
        target?.hp > 0 &&
        !target.aboard &&
        distance(carrier, target) <= 15
      )
        continue;
      const contact = plane.type === "strikeJet" ? surfaceContact : airContact;
      if (contact) {
        this.command([plane], contact, contact);
        plane.carrierDefense = true;
      } else if (alert && plane.type !== "strikeJet") {
        plane.order = plane.goal = null;
        plane.orbit = { x: carrier.x, y: carrier.y };
      } else this.recoverPlanes(carrier, [plane]);
    }
  }
  updateDeckReturns(dt, team) {
    let docked = false;
    for (const plane of this.units) {
      if ((team && plane.team !== team) || !plane.returningToDeck || plane.hp <= 0) continue;
      const carrier = this.units.find(
        (u) => u.id === plane.homeDeck && u.hp > 0,
      );
      if (!carrier) {
        delete plane.homeDeck;
        delete plane.returningToDeck;
        continue;
      }
      plane.deckAltitude = Math.min(
        TYPES[plane.type].altitude,
        0.55 + distance(carrier, plane) * 0.38,
      );
      if (TYPES[plane.type].turnRate) plane.bank = 0;
      if (!this.move(plane, carrier, dt, unitStats(plane).speed)) continue;
      delete plane.returningToDeck;
      delete plane.deckAltitude;
      plane.aboard = true;
      plane.goal = null;
      carrier.passengers.push(plane);
      docked = true;
      if (plane.team === "ally")
        this.notice(TYPES[plane.type].name + " recovered");
    }
    if (docked) this.units = this.units.filter((u) => !u.aboard);
  }
  beachBerth(point) {
    if (
      !this.operation.coastal ||
      !this.landingGround(point) ||
      inWater(point.x, point.y, this.operation)
    )
      return null;
    if (this.operation.islands) {
      for (let r = 0.75; r <= 3.5; r += 0.25)
        for (let i = 0; i < 24; i++) {
          const angle = (i * Math.PI) / 12;
          const berth = {
            x: point.x + r * Math.cos(angle),
            y: point.y + r * Math.sin(angle),
          };
          if (this.nav.waterCost[this.nav.cell(berth)]) return berth;
        }
      return null;
    }
    const [west, east] = waterBanks(point.y, this.operation);
    const onWest = point.x < west,
      edge = onWest ? west : east;
    if (Math.abs(point.x - edge) > 2.5) return null;
    const berth = { x: edge + (onWest ? 1.15 : -1.15), y: point.y };
    return this.nav.waterCost[this.nav.cell(berth)] ? berth : null;
  }
  airlift(carrier, point, kind) {
    const stats = unitStats(carrier);
    if (
      !stats.seats ||
      stats.flightDeck ||
      carrier.hp <= 0 ||
      !["pickup", "unload"].includes(kind)
    )
      return false;
    const destination = mapPoint(point.x, point.y);
    const berth = stats.landingCraft ? this.beachBerth(point) : destination;
    if (
      !berth ||
      (kind === "pickup"
        ? occupiedSpace(carrier) >= stats.seats
        : !carrier.passengers.length ||
          !this.landingGround(point) ||
          !this.landingGround(destination))
    )
      return false;
    this.stopUnits([carrier]);
    carrier.stopped = false;
    carrier.mission = kind;
    carrier.goal = berth;
    if (stats.landingCraft) carrier.beachPoint = destination;
    return true;
  }
  finishAirlift(carrier) {
    const mission = carrier.mission;
    const guardDepot = carrier.guardDepot && this.refineries("enemy").find(b => b.id === carrier.guardDepot);
    if (mission === "unload" && carrier.guardDepot && carrier.guardDepot !== this.enemy.id && !guardDepot) {
      this.stopUnits([carrier]);
      return;
    }
    if (mission === "unload" && carrier.landingRun && carrier.team === "enemy") {
      this.directEscorts(carrier, this.units.filter(u => u.team === "enemy" && u.hp > 0));
      if (carrier.waitForEscort) return;
    }
    carrier.mission = null;
    const manifest = carrier.passengers;
    const landingShip = TYPES[carrier.type].landingCraft,
      point = carrier.beachPoint || carrier;
    delete carrier.beachPoint;
    if (landingShip) {
      const berth = this.beachBerth(point);
      if (!berth || distance(berth, carrier) > 0.25) {
        if (carrier.team === "ally")
          this.notice("Beach unavailable · choose a clear shoreline");
        return;
      }
    }
    let count = 0;
    if (mission === "pickup") {
      const nearest = this.units
        .filter(
          (u) =>
            u.team === carrier.team &&
            u.hp > 0 &&
            (!carrier.embarkIds || carrier.embarkIds.includes(u.id)) &&
            cargoSpace(carrier, u) > 0 &&
            (!landingShip || this.landingGround(u)) &&
            distance(u, point) <= unitStats(carrier).pickupRange,
        )
        .sort((a, b) => distance(a, point) - distance(b, point));
      let free = TYPES[carrier.type].seats - occupiedSpace(carrier);
      for (const u of nearest) {
        const size = cargoSpace(carrier, u);
        if (size > free) continue;
        free -= size;
        count++;
        this.stopUnits([u]);
        u.aboard = true;
        manifest.push(u);
      }
      if (count) this.units = this.units.filter((u) => !u.aboard);
    } else if (this.landingGround(point)) {
      // Use distinct walkable cells close to the landing point. Keep any overflow aboard.
      const center = this.nav.position(this.nav.cell(point));
      for (const [radius, slots] of [
        [0, 1],
        [0.75, 8],
        [1.5, 12],
        ...(landingShip ? [[2.25, 16]] : []),
      ]) {
        for (let i = 0; i < slots && manifest.length; i++) {
          const angle = (2 * Math.PI * i) / slots;
          const p = {
            x: center.x + radius * Math.cos(angle),
            y: center.y + radius * Math.sin(angle),
          };
          if (
            !this.landingGround(p) ||
            (guardDepot && this.nav.groundRegion(p) !== this.nav.groundRegion(this.exitPoint(guardDepot))) ||
            this.units.some(
              (other) =>
                other.hp > 0 &&
                other.type !== "truck" &&
                !TYPES[other.type].altitude &&
                distance(other, p) <
                  (landingShip &&
                  (TYPES[other.type].armor || TYPES[manifest[0].type].armor)
                    ? 1.18
                    : 0.52),
            )
          )
            continue;
          const u = manifest.shift();
          Object.assign(u, p, { aboard: false, stopped: false });
          delete u.pathKey;
          this.units.push(u);
          if (guardDepot) {
            u.guardIsland = islandRegion(guardDepot, this.operation);
            this.command([u], this.exitPoint(guardDepot), null, "attackMove");
          } else if (carrier.team === "enemy" && carrier.landingRun) {
            u.raiding = true;
            this.command([u], this.hq, null, "attackMove");
          }
          count++;
        }
      }
    }
    if (carrier.team === "ally")
      this.notice(
        mission === "pickup"
          ? count
            ? count + (landingShip ? " units embarked" : " infantry aboard")
            : landingShip
              ? "No nearby troops fit in the hold"
              : "No infantry at pickup point"
          : count
            ? count +
              " troops landed" +
              (manifest.length ? " · " + manifest.length + " still aboard" : "")
            : "Landing obstructed · troops remain aboard",
      );
  }
  startStrafe(unit, point) {
    const stats = unitStats(unit);
    if (
      !stats.strafeDamage ||
      !Number.isFinite(point?.x) ||
      !Number.isFinite(point.y) ||
      unit.hp <= 0 ||
      unit.aboard ||
      !this.units.includes(unit)
    )
      return false;
    this.stopUnits([unit]);
    unit.stopped = false;
    const aim = mapPoint(point.x, point.y);
    const heading =
      distance(unit, aim) > 0.1
        ? Math.atan2(aim.y - unit.y, aim.x - unit.x)
        : unit.angle;
    // A run starting directly overhead needs room to turn back toward the mark.
    const entry = {
      x: bound(aim.x - 6 * Math.cos(heading), MAP.left + 3, MAP.right - 3),
      y: bound(aim.y - 6 * Math.sin(heading), MAP.top + 3, MAP.bottom - 3),
    };
    unit.strafe = {
      aim,
      entry,
      phase: "approach",
      rounds: 3,
      burstWait: Math.min(unit.cool, 0.65),
      remaining: distance(unit, aim) / stats.speed + 18,
    };
    return true;
  }
  flyStrafe(unit, enemies, dt) {
    const run = unit.strafe,
      stats = unitStats(unit);
    run.remaining -= dt;
    if (
      run.phase === "approach" &&
      (distance(unit, run.entry) < 1.8 ||
        (onFighterNose(unit, run.aim) &&
          distance(unit, run.aim) > 2 &&
          distance(unit, run.aim) <= stats.range))
    )
      run.phase = "attack";
    const point = run.phase === "approach" ? run.entry : run.aim;
    const heading =
      run.phase === "outbound"
        ? unit.angle
        : Math.atan2(point.y - unit.y, point.x - unit.x);
    flyFighterHeading(unit, heading, dt);
    if (run.phase === "attack") {
      run.burstWait = Math.max(0, run.burstWait - dt);
      if (run.rounds && !run.burstWait) {
        let nearest = Infinity,
          victim = null;
        for (const target of enemies) {
          const t = TYPES[target.type];
          if (
            target.hp <= 0 ||
            target.aboard ||
            !t.trainTime ||
            t.naval ||
            t.altitude ||
            !onFighterNose(unit, target) ||
            distance(unit, target) > stats.range
          )
            continue;
          const d = distance(run.aim, target);
          if (d <= 2.5 && d < nearest) {
            nearest = d;
            victim = target;
          }
        }
        if (victim) {
          this.hit(unit, victim, 1, unit, stats.strafeDamage);
          unit.cool = stats.reload;
          run.rounds--;
          run.burstWait = 0.35;
        }
      }
      if (distance(unit, run.aim) < 1.4 || !run.rounds) {
        run.phase = "outbound";
        run.remaining =
          (Math.min(stats.range, distance(unit, run.aim)) + 2.7) / stats.speed;
      }
    }
    if (run.remaining <= 0) {
      delete unit.strafe;
      unit.stopped = !unit.waypoints?.length;
    }
  }
  clearRoute(unit) {
    delete unit.holdingPosition;
    delete unit.autoDeployed;
    delete unit.retaliation;
    delete unit.engagement;
    delete unit.march;
    delete unit.lookAheadAt;
    if (unit.mission) unit.mission = null;
    delete unit.beachPoint;
    delete unit.returningToDeck;
    if (TYPES[unit.type].turnRate) {
      delete unit.airTarget;
      delete unit.passLeft;
      delete unit.orbit;
      delete unit.carrierDefense;
      delete unit.strafe;
    }
    unit.waypoints = [];
    unit.patrol = null;
    unit.goal = unit.order = null;
    unit.movement = null;
    unit.stopped = false;
  }
  stopUnits(units) {
    for (const u of units) {
      this.leaveService(u);
      this.clearRoute(u);
      if (u.job?.loader === u.id) u.job.loader = null;
      u.job = null;
      u.progress = 0;
      u.hold = !!TYPES[u.type].loadSize;
      u.stopped = true;
    }
  }
  holdPosition(units) {
    const stationary = units.filter(u => u.angle !== undefined && !TYPES[u.type].fixedWing);
    this.stopUnits(stationary);
    for (const u of stationary) u.holdingPosition = true;
  }
  startLeg(unit, leg) {
    unit.goal = leg.goal;
    if (leg.march) {
      const dir = riverSide(leg.goal, this.operation);
      const crosses =
        !this.operation.coastal &&
        dir !== 0 &&
        riverSide(unit, this.operation) === -dir;
      unit.march = {
        id: leg.march,
        rank: leg.rank,
        length: distance(unit, leg.goal),
        crossing: crosses ? dir : 0,
      };
    } else delete unit.march;
    unit.order =
      leg.target?.hp > 0 &&
      !leg.target.aboard &&
      (leg.target.angle !== undefined ||
        leg.target.built ||
        leg.target.remaining ||
        leg.target === this.hq ||
        leg.target === this.enemy)
        ? leg.target
        : null;
    unit.movement = leg.movement;
  }
  command(units, p, target, kind = "context", append = false, patrolEnd = null) {
    if (kind === "context" && target && TYPES[target.type]?.altitude && !target.aboard) {
      units = units.filter(u => {
        if (!TYPES[u.type].airDefense || !activeOpponent(u, target)) return true;
        u.aaFocusId = target.id;
        return false;
      });
      if (!units.length) return;
    }
    if (this.operation.scenario === "fieldSchool" && this.hq.missionState.step === 8 &&
        units.some(u => u.team === "ally" && TYPES[u.type].damage) && kind === "attackMove" &&
        distance(p, this.operation.locations[1]) < 4) this.hq.missionState.attackOrdered = true;
    const ground = units.filter(
      (u) => u.type !== "truck" && movementLayer(u.type) === 0,
    );
    const march =
      ground.length > 1 &&
      (!target || target.team === units[0]?.team) &&
      ["context", "move", "attackMove"].includes(kind)
        ? ++this.orderId
        : 0;
    // Match nearby troops to nearby slots before the column starts to move.
    if (march) {
      const sorted = ground
        .slice()
        .sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id);
      const width = Math.ceil(Math.sqrt(sorted.length));
      for (let i = 0; i < sorted.length; i += width) {
        const row = sorted
          .slice(i, i + width)
          .sort((a, b) => a.x - b.x || a.id - b.id);
        sorted.splice(i, row.length, ...row);
      }
      units = [
        ...sorted,
        ...units.filter(
          (u) => u.type === "truck" || movementLayer(u.type) !== 0,
        ),
      ];
    }
    const ranks = new Map(
      (march ? ground.slice() : [])
        .sort(
          (a, b) => distance(a, BRIDGE) - distance(b, BRIDGE) || a.id - b.id,
        )
        .map((u, i) => [u, i]),
    );
    const columns = Math.ceil(Math.sqrt(units.length));
    const rows = Math.ceil(units.length / columns);
    const spacing = units.reduce(
      (widest, u) =>
        Math.max(
          widest,
          TYPES[u.type].hullLength || (TYPES[u.type].infantry ? 0.62 : 1.28),
        ),
      0,
    );
    const formationPoint = (center, i) => {
      const row = Math.floor(i / columns),
        rowSize = Math.min(columns, units.length - row * columns);
      return mapPoint(
        center.x + ((i % columns) - (rowSize - 1) / 2) * spacing,
        center.y + (row - (rows - 1) / 2) * spacing,
      );
    };
    const slots = units.map((_, i) => formationPoint(p, i));
    const shoreSide = riverSide(p, this.operation);
    if (
      march &&
      !this.operation.coastal &&
      shoreSide !== 0 &&
      ground.every((u) => riverSide(u, this.operation) === -shoreSide)
    ) {
      // The first troops out of the lane fill the back of the destination first.
      const farthest = slots
        .slice(0, ground.length)
        .sort((a, b) => distance(b, BRIDGE) - distance(a, BRIDGE));
      units.forEach((u, i) => {
        if (ranks.has(u)) slots[i] = farthest[ranks.get(u)];
      });
    }
    const ordered = new Set(units);
    const neighbors = this.units.filter(
      (u) => !ordered.has(u) && u.hp > 0 && u.type !== "truck",
    );
    units.forEach((u, i) => {
      if (
        kind === "context" &&
        TYPES[u.type].loadSize &&
        this.sites.includes(target) &&
        target.built &&
        target.team === u.team
      ) {
        this.assign(u, target);
        return;
      }
      let goal = slots[i];
      if (this.nav && !TYPES[u.type].altitude)
        goal = this.nav.snap(goal, this.nav.gridFor(u));
      if (
        !target &&
        !append &&
        kind !== "patrol" &&
        u.type !== "truck" &&
        !TYPES[u.type].turnRate
      ) {
        const peers = neighbors.filter(
          (v) =>
            v.team === u.team &&
            movementLayer(v.type) === movementLayer(u.type),
        );
        goal = this.rallySlot(u, goal, peers);
        if (march && ranks.has(u))
          neighbors.push({ type: u.type, team: u.team, goal });
      }
      const movement = kind === "scout" ? "scout" : "move";
      const leg = {
        ...(march && ranks.has(u) ? { march, rank: ranks.get(u) } : {}),
        goal,
        target:
          kind === "context" &&
          target &&
          target.team !== u.team &&
          canEngage(u, target)
            ? target
            : null,
        movement:
          !TYPES[u.type].loadSize && (kind === "attackMove" || kind === "patrol")
            ? "attackMove"
            : movement,
      };
      if (
        append &&
        kind !== "patrol" &&
        (u.strafe || u.goal || u.waypoints?.length || u.order?.hp > 0) &&
        !u.service
      ) {
        u.patrol = null;
        (u.waypoints ||= []).push(leg);
        return;
      }
      this.stopUnits([u]);
      u.stopped = false;
      if (kind === "patrol") {
        if (patrolEnd) {
          const end = formationPoint(patrolEnd, i);
          const to = this.nav && !TYPES[u.type].altitude ? this.nav.snap(end, this.nav.gridFor(u)) : end;
          u.patrol = { from: goal, to, returning: true };
        } else u.patrol = { from: { x: u.x, y: u.y }, to: goal };
      }
      this.startLeg(u, leg);
    });
  }
  advanceRoute(unit) {
    if (
      unit.order?.aboard ||
      (TYPES[unit.type].turnRate && unit.order?.hp <= 0)
    )
      unit.order = unit.goal = null;
    if (unit.strafe || unit.goal || unit.order?.hp > 0) return;
    if (unit.waypoints?.length) this.startLeg(unit, unit.waypoints.shift());
    else if (unit.patrol) {
      const route = unit.patrol;
      route.returning = !route.returning;
      unit.goal = route.returning ? route.from : route.to;
    }
  }
  enemyConstruction(type) {
    if (!this.canBuy(type, "enemy")) return;
    if (!TYPES[type].tiles) {
      const site = this.sites.find((s) => this.canPlace(s, type, "enemy"));
      if (site) this.build(site, type, "enemy");
      return;
    }
    // Try the planned campus first, with room to work around occupied tiles.
    const anchors = {
      refinery: [-9.5, -17],
      barracks: [-4.5, -18],
      factory: [-2.5, -11],
      helipad: [-6.5, -11],
      navalBureau: [-12, -14],
      shipyard: [shore(this.enemy.y) + 3.5, -13],
    };
    const [originalX, originalY] = anchors[type] || [-10, -11];
    const x = type === "shipyard" && this.operation.port ? waterBanks(this.enemy.y,this.operation)[1] - 3 : this.campX(originalX);
    const y =
      originalY -
      30 +
      (this.operation.shift?.y || 0) +
      (this.enemy.y - this.operation.enemy.y);
    for (let r = 0; r <= 5; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.build({ x: x + dx, y: y + dy }, type, "enemy")) return;
        }
  }
  observeDefenseThreats(buildings) {
    const reports = (this.enemy.defenseReports ||= {});
    const anchors = [this.enemy, ...buildings.filter((b) => b.built)];
    for (const type of ["airTurret", "seaTurret"]) {
      const sea = type === "seaTurret";
      if (sea && !this.operation.coastal) continue;
      if (reports[type]?.seen < this.time - 45) delete reports[type];
      const contacts = this.units.filter(
        (u) =>
          u.team === "ally" &&
          u.hp > 0 &&
          !u.aboard &&
          (sea ? TYPES[u.type].naval : TYPES[u.type].altitude) &&
          anchors.some((b) => distance(b, u) <= (sea ? 16 : 13)),
      );
      if (!contacts.length) continue;
      const contact =
        contacts.find((u) => u.type === "battleship") || contacts[0];
      const previous = reports[type];
      reports[type] = {
        x: contact.x,
        y: contact.y,
        seen: this.time,
        confirmed:
          contact.type === "battleship" ||
          contacts.length >= 2 ||
          !!(previous && (previous.confirmed || this.time > previous.seen)),
      };
    }
    return reports;
  }
  buildEnemyDefense(type, report, buildings, saving) {
    if (!report?.confirmed || buildings.some((b) => b.type === type))
      return false;
    const funded = this.canBuy(type, "enemy");
    if (!funded && !saving) return false;
    const anchors = [this.enemy, ...buildings];
    const candidates = [];
    const reach = TYPES[type].range;
    // Cover the observed approach from a legal position close to the defended base.
    for (let x = Math.ceil(report.x - reach); x <= report.x + reach; x++)
      for (let y = Math.ceil(report.y - reach); y <= report.y + reach; y++) {
        const half = (TYPES[type].tiles[0] % 2) / 2;
        const point = { x: x + half, y: y + half };
        if (
          distance(point, report) > reach ||
          !this.inBuildReach(point.x, point.y, "enemy", anchors) ||
          inWater(point.x, point.y, this.operation) !== !!TYPES[type].offshore
        )
          continue;
        candidates.push(point);
      }
    candidates.sort(
      (a, b) => distance(a, this.enemy) - distance(b, this.enemy),
    );
    const site = candidates.find((p) => this.footprint(type, p, "enemy").valid);
    return !!site && (!funded || !!this.build(site, type, "enemy"));
  }
  scoutOutposts(troops, buildings) {
    const scout = troops.find(u => u.type === "scoutCar" && !u.service && !u.retaliation);
    if (scout && (!scout.scouting || !scout.goal || this.time >= scout.nextSearch)) {
      // Survey known resource locations, independent of who currently owns them.
      const sites = this.sites.filter((s) => s.contested && !TYPES[s.type].offshore && (!this.operation.oppositeShore ||
        islandRegion(s, this.operation) === islandRegion(scout, this.operation)));
      const index = (this.enemy.searchIndex || 0) % sites.length;
      const site = sites[index];
      if (site) {
        this.enemy.searchIndex = index + 1;
        scout.scouting = true;
        scout.nextSearch = this.time + 150;
        // A surveying scout can defend itself when attacked on its route.
        this.command([scout], { x: site.x - 2, y: site.y + 2 }, null, "scout");
      }
    }
    const observers = [
      this.enemy,
      ...buildings.filter((b) => b.built),
      ...troops,
    ];
    const observed = (p) =>
      observers.some(
        (u) => !u.aboard && distance(u, p) <= sightRadius(u.type, unitStats(u)),
      );
    const known = this.enemy.outposts || [];
    const visible = [...this.facilities, ...this.sites].filter(
      (b) =>
        b.team === "ally" &&
        standing(b) &&
        (b.built || b.remaining) &&
        distance(b, this.hq) > 12 &&
        observed(b),
    );
    this.enemy.outposts = [
      ...known.filter((p) => this.time - p.seen < 180 && !observed(p)),
      ...visible.map((b) => ({
        idSeen: b.id,
        x: b.x,
        y: b.y,
        seen: this.time,
      })),
    ];
    return this.enemy.outposts;
  }
  haulRouteLength(dock, bay, grid) {
    if ((!this.operation.port?.spans || this.hq.bridgeRaised) &&
        islandRegion(dock, this.operation) !== islandRegion(bay, this.operation))
      return Infinity;
    if (!this.nav) return distance(dock, bay);
    const path = this.nav.route({ ...dock, type: "truck" }, bay, false, grid);
    if (!path.length || distance(path.at(-1), bay) >= 0.45) return Infinity;
    let length = 0,
      previous = dock;
    for (const point of path) {
      length += distance(previous, point);
      previous = point;
    }
    return length;
  }
  enemyHaulDistance(depot, site) {
    if (TYPES[site.type].offshore) return Infinity;
    if (!this.haulDistances || this.haulMapVersion !== this.nav?.version) {
      this.haulMapVersion = this.nav?.version;
      this.haulDistances = new Map();
    }
    const key = depot.id + "/" + site.id;
    if (!this.haulDistances.has(key)) {
      const bay = { x: site.x + 1.55, y: site.y + 0.55 };
      this.haulDistances.set(
        key,
        this.haulRouteLength(this.exitPoint(depot), bay),
      );
    }
    return this.haulDistances.get(key);
  }
  buildForwardRefinery(buildings) {
    const depots = buildings.filter((b) => b.type === "refinery");
    if (
      !depots.length ||
      depots.some((b) => !b.built) ||
      !this.canBuy("refinery", "enemy")
    )
      return false;
    const remote = buildings
      .filter((b) => b.built && TYPES[b.type].extractionRate && !TYPES[b.type].offshore)
      .map((site) => ({
        site,
        haul: Math.min(...depots.map((d) => this.enemyHaulDistance(d, site))),
      }))
      .filter((route) => route.haul >= 7.5)
      .sort((a, b) => b.haul - a.haul);
    const [width, depth] = TYPES.refinery.tiles;
    for (const { site, haul } of remote) {
      const bay = { x: site.x + 1.55, y: site.y + 0.55 };
      const neighbors = remote.filter(
        (other) => other.site !== site && distance(site, other.site) <= 9,
      );
      const limit = Math.min(6, haul - 4);
      const candidates = [];
      for (let dx = -6; dx <= 6; dx++)
        for (let dy = -6; dy <= 6; dy++) {
          const point = {
            type: "refinery",
            x: Math.floor(bay.x) + dx + 0.5,
            y: Math.round(bay.y) + dy,
          };
          const dock = this.exitPoint(point);
          const length = distance(dock, bay);
          if (length > limit) continue;
          const score = neighbors.reduce(
            (sum, other) =>
              sum +
              Math.hypot(
                dock.x - other.site.x - 1.55,
                dock.y - other.site.y - 0.55,
              ),
            length,
          );
          candidates.push({ point, dock, score, length });
        }
      candidates.sort((a, b) => a.score - b.score || a.length - b.length);
      let grid;
      for (const { point, dock } of candidates) {
        if (!this.footprint("refinery", point, "enemy").valid) continue;
        if (this.nav) {
          if (this.nav.groundRegion(dock) !== this.nav.groundRegion(bay))
            continue;
          // Test the truck route with the proposed building already occupying its tiles.
          grid ||= new Float32Array(this.nav.cost.length);
          grid.set(this.nav.cost);
          this.nav.blockFootprint(grid, point, width, depth);
        }
        if (
          this.haulRouteLength(dock, bay, grid) <= limit &&
          this.build(point, "refinery", "enemy")
        )
          return true;
      }
    }
    return false;
  }
  staffEnemyExtractors(buildings, trucks) {
    const regions = new Map();
    const regionAt = (point) => {
      const id = this.nav
        ? this.nav.groundRegion(point)
        : islandRegion(point, this.operation);
      if (id === null) return null;
      if (!regions.has(id))
        regions.set(id, {
          depots: [],
          factories: [],
          trucks: [],
          slots: [],
          incoming: 0,
        });
      return regions.get(id);
    };
    for (const b of buildings) {
      if (b.type !== "refinery" && b.type !== "factory") continue;
      const region = regionAt(this.exitPoint(b));
      if (!region) continue;
      if (b.type === "refinery") {
        if (b.built) region.depots.push(b);
        else region.incoming++;
      } else if (b.built) {
        region.factories.push(b);
        region.incoming += b.queue.filter((job) => job.type === "truck").length;
      }
    }
    for (const truck of trucks) regionAt(truck)?.trucks.push(truck);
    for (const site of this.sites) {
      if (site.team !== "enemy" || !site.built || site.hp <= 0) continue;
      const region = regionAt({ x: site.x + 1.55, y: site.y + 0.55 });
      let depot,
        shortest = Infinity;
      for (const candidate of region?.depots || []) {
        const length = this.enemyHaulDistance(candidate, site);
        if (length < shortest) {
          depot = candidate;
          shortest = length;
        }
      }
      if (!depot) continue;
      const cycle = TYPES.truck.loadTime + (2 * shortest) / TYPES.truck.speed;
      const needed = Math.ceil(
        (cycle * TYPES[site.type].extractionRate) / TYPES.truck.loadSize,
      );
      for (let priority = 0; priority < needed; priority++)
        region.slots.push({ site, depot, priority });
    }
    let ordered = false;
    for (const region of regions.values()) {
      // A refinery's island hauler can rotate between extractors until more trucks arrive.
      const primary = region.slots.filter((slot) => slot.priority === 0);
      if (
        !region.factories.length &&
        region.trucks.length < primary.length &&
        islandRegion(primary[0].site, this.operation) > 0
      ) {
        for (const truck of region.trucks) {
          if (truck.service) continue;
          truck.manual = false;
          const route = primary.find((slot) => slot.site === truck.job);
          if (route) truck.depot = route.depot;
        }
        continue;
      }
      const available = new Set(region.trucks);
      region.slots.sort((a, b) => a.priority - b.priority);
      for (const { site, depot } of region.slots) {
        // Staff each extractor once before adding relief trucks to longer routes.
        let best,
          bestScore = Infinity;
        for (const truck of available) {
          if (truck.service && truck.job !== site) continue;
          const score = truck.job === site ? -1 : distance(truck, site);
          if (score < bestScore) {
            best = truck;
            bestScore = score;
          }
        }
        if (!best) continue;
        available.delete(best);
        if (best.service) continue;
        best.depot = depot;
        if (best.job !== site || !best.manual) this.assign(best, site);
      }
      // A shorter haul can leave spare trucks on their previous assignment.
      for (const truck of available) {
        const local = region.slots.find(slot => slot.site === truck.job);
        if (local && !truck.service) truck.depot = local.depot;
      }
      if (
        !ordered &&
        region.trucks.length + region.incoming < region.slots.length &&
        region.factories.length
      )
        ordered = this.train(region.factories, "truck", "enemy");
    }
    return ordered;
  }
  extendIslandReach(site, anchors) {
    const radius = (b) => TYPES[b.type].buildRadius || BUILD_RADIUS;
    const from = anchors.reduce((best, b) =>
      distance(b, site) - radius(b) < distance(best, site) - radius(best)
        ? b
        : best,
    );
    const range = radius(from),
      remaining = distance(from, site);
    const x = from.x + ((site.x - from.x) * range) / remaining;
    const y = from.y + ((site.y - from.y) * range) / remaining;
    const options = [];
    // Search the edge of construction range, including alternate tiles along a shoreline.
    for (let dx = -5; dx <= 5; dx++)
      for (let dy = -5; dy <= 5; dy++) {
        const point = {
          x: Math.floor(x) + dx + 0.5,
          y: Math.floor(y) + dy + 0.5,
        };
        if (
          distance(from, point) <= range &&
          distance(point, site) - TYPES.pylon.buildRadius <
            remaining - range - 1
        )
          options.push(point);
      }
    options.sort((a, b) => distance(a, site) - distance(b, site));
    for (const point of options)
      if (this.build(point, "pylon", "enemy")) return true;
    return false;
  }
  expandEnemyIsland(buildings) {
    if (
      !this.operation.islands ||
      this.stats.enemy.metalDelivered < (this.enemy.nextIslandIncome ?? 900)
    )
      return false;
    const region = (point) => islandRegion(point, this.operation);
    const anchors = [this.enemy, ...buildings.filter((b) => b.built)];
    let site = this.sites.find((s) => s.id === this.enemy.islandSiteId);
    const claimed = new Set(
      this.structures
        .filter(
          (b) => b.team === "ally" && standing(b) && (b.built || b.remaining),
        )
        .map(region),
    );
    if (
      !site ||
      site.team === "ally" ||
      (site.team === "neutral" && claimed.has(region(site)))
    ) {
      delete this.enemy.islandSiteId;
      const home = region(this.enemy),
        playerHome = region(this.hq);
      const gap = (s) =>
        Math.min(
          ...anchors.map(
            (b) => distance(b, s) - (TYPES[b.type].buildRadius || BUILD_RADIUS),
          ),
        );
      const fields = this.sites.filter((s) => {
        const island = region(s);
        return (
          s.contested && !TYPES[s.type].offshore &&
          s.team === "neutral" &&
          island > 0 &&
          island !== home &&
          island !== playerHome &&
          !claimed.has(island)
        );
      });
      fields.sort((a, b) => gap(a) - gap(b));
      site = fields[0];
      if (!site) return false;
      this.enemy.islandSiteId = site.id;
    }
    if (site.built) {
      if (
        this.refineries("enemy").some((d) =>
          Number.isFinite(this.enemyHaulDistance(d, site)),
        )
      ) {
        delete this.enemy.islandSiteId;
        this.enemy.nextIslandIncome = this.stats.enemy.metalDelivered + 900;
        return false;
      }
      // The forward-refinery planner runs first and the completed building supplies a local truck.
      return (
        !buildings.some((b) => b.type === "refinery" && b.remaining > 0) &&
        !this.canBuy("refinery", "enemy")
      );
    }
    if (
      site.remaining ||
      buildings.some((b) => b.type === "pylon" && b.remaining > 0)
    )
      return false;
    if (this.inBuildReach(site.x, site.y, "enemy", anchors))
      return (
        !this.canBuy(site.type, "enemy") ||
        !!this.build(site, site.type, "enemy")
      );
    return (
      !this.canBuy("pylon", "enemy") || this.extendIslandReach(site, anchors)
    );
  }
  expandEnemyHarvest() {
    if (
      this.recruitIndex < (this.enemy.nextExpansionRecruit ?? 5) ||
      this.sites.some((s) => s.team === "enemy" && s.remaining > 0)
    )
      return false;
    const depots = this.refineries("enemy");
    const preferred =
      this.enemyStock.oil > this.enemyStock.metal / 3 ? "metal" : "oil";
    let expansion,
      shortest = Infinity;
    for (const site of this.sites) {
      if (
        TYPES[site.type].offshore || !this.canPlace(site, site.type, "enemy") ||
        this.enemyStock.metal < TYPES[site.type].cost[0] + this.rosterStats("truck", "enemy").cost[0]
      )
        continue;
      for (const depot of depots) {
        if (distance(depot, site) > 28) continue;
        const length = this.enemyHaulDistance(depot, site);
        if (length > 28) continue;
        if (length > 16 && this.enemyStock.metal < TYPES[site.type].cost[0] + TYPES.refinery.cost[0])
          continue;
        if (
          !expansion ||
          (site.type === expansion.type && length < shortest) ||
          (site.type !== expansion.type && site.type === preferred)
        ) {
          expansion = site;
          shortest = length;
        }
      }
    }
    if (!expansion || !this.build(expansion, expansion.type, "enemy"))
      return false;
    // Fund combat units between expansions and reserve enough metal for the next truck.
    this.enemy.nextExpansionRecruit = this.recruitIndex + 4;
    return true;
  }
  directIslandGuards(troops, depots) {
    for (const guard of troops) {
      if (!guard.guardIsland) continue;
      const onIsland = (p) =>
        islandRegion(p, this.operation) === guard.guardIsland;
      const depot = depots.find(onIsland);
      if (!depot || guard.retaliation || guard.engagement) continue;
      const intruder = this.units.find(
        (u) =>
          u.team === "ally" &&
          u.hp > 0 &&
          onIsland(u) &&
          distance(u, depot) <= TYPES.turret.range &&
          canEngage(guard, u),
      );
      if (intruder && distance(guard, intruder) > unitStats(guard).range) {
        if (!guard.goal || distance(guard.goal, intruder) > 1)
          this.command([guard], intruder, null, "attackMove");
      } else if (!intruder && !guard.goal) {
        if (distance(guard, depot) > 4)
          this.command([guard], this.exitPoint(depot), null, "attackMove");
        else if (!guard.holdingPosition) this.holdPosition([guard]);
      }
    }
  }
  islandBeach(ship, base) {
    const land = this.nav.groundRegion(
      base.type === "refinery" ? this.exitPoint(base) : this.nav.snap(base),
    );
    const island = islandRegion(base, this.operation);
    for (let radius = 2; radius <= 20; radius += 1)
      for (let i = 0; i < 24; i++) {
        const angle = ((i + (ship.beachAttempt || 0)) * Math.PI) / 12;
        const p = {
          x: base.x + radius * Math.cos(angle),
          y: base.y + radius * Math.sin(angle),
        };
        if (
          islandRegion(p, this.operation) !== island ||
          this.nav.groundRegion(p) !== land
        )
          continue;
        const berth = this.beachBerth(p);
        if (berth && this.nav.route(ship, berth).length) return p;
      }
    return null;
  }
  buildIslandTurret(depots, buildings) {
    for (const depot of depots) {
      const island = islandRegion(depot, this.operation);
      if (
        buildings.some(
          (b) =>
            b.type === "turret" &&
            islandRegion(b, this.operation) === island &&
            distance(depot, b) <= TYPES.turret.range,
        )
      )
        continue;
      if (!this.canBuy("turret", "enemy")) return true;
      const dock = this.exitPoint(depot);
      const sites = buildings.filter(
        (b) =>
          b.built &&
          TYPES[b.type].extractionRate &&
          Number.isFinite(this.enemyHaulDistance(depot, b)),
      );
      const options = [];
      for (let dx = -5; dx <= 5; dx++)
        for (let dy = -5; dy <= 5; dy++) {
          const point = {
            x: Math.floor(depot.x) + dx + 0.5,
            y: Math.floor(depot.y) + dy + 0.5,
          };
          if (
            distance(point, depot) <= 5 &&
            islandRegion(point, this.operation) === island
          )
            options.push(point);
        }
      options.sort((a, b) => distance(a, depot) - distance(b, depot));
      // Keep the existing refinery dock and all connected loading bays accessible.
      const grid = new Float32Array(this.nav.cost.length);
      for (const point of options) {
        if (!this.footprint("turret", point, "enemy").valid) continue;
        grid.set(this.nav.cost);
        this.nav.blockFootprint(grid, point, 1, 1);
        if (
          sites.every((s) =>
            Number.isFinite(
              this.haulRouteLength(
                dock,
                { x: s.x + 1.55, y: s.y + 0.55 },
                grid,
              ),
            ),
          ) &&
          this.build(point, "turret", "enemy")
        )
          return true;
      }
    }
    return false;
  }
  assaultBeach(ship, loading) {
    const base = loading ? this.enemy : this.hq;
    const region = this.nav.groundRegion(this.nav.snap(base));
    const offsets = [7, -7, 11, -11, 4, -4, 15, -15];
    for (let i = 0; i < offsets.length; i++) {
      const y = base.y + offsets[(i + (ship.beachAttempt || 0)) % offsets.length];
      const banks = waterBanks(y, this.operation);
      const point = { x: loading ? banks[1] + 1.3 : banks[0] - 1.3, y };
      if (this.nav.groundRegion(point) !== region) continue;
      const berth = this.beachBerth(point);
      if (berth && this.nav.route(ship, berth).length) return point;
    }
    return null;
  }
  directEscorts(ship, troops) {
    const outbound = ship.landingRun && ship.mission === "unload";
    const oldIds = ship.escortIds || [];
    const ships = troops.filter(u => !u.service && (u.type === "monitor" || u.type === "patrolBoat"))
      .sort((a, b) => Number(oldIds.includes(b.id)) - Number(oldIds.includes(a.id)) ||
        distance(a, ship) - distance(b, ship));
    const escorts = [...ships.filter(u => u.type === "monitor").slice(0, ship.batteryContact ? 3 : 1),
      ...ships.filter(u => u.type === "patrolBoat").slice(0, 1)];
    ship.escortIds = escorts.map(u => u.id);
    let battery;
    if (outbound) {
      battery = this.facilities.find(b => b.team === "ally" && b.type === "seaTurret" &&
        b.hp > 0 && b.built && distance(b, ship.beachPoint) <= TYPES.seaTurret.range + 2 &&
        (b.id === ship.batteryContact || troops.some(u =>
          distance(u, b) <= sightRadius(u.type, unitStats(u)) || u.retaliation === b || u.engagement === b)));
    }
    ship.batteryContact = battery?.id;
    let screen = ship;
    if (outbound) {
      const berth = ship.goal || this.beachBerth(ship.beachPoint);
      if (berth) {
        const key = this.nav.cell(berth) + ":" + this.nav.version;
        const path = ship.pathKey === key ? ship.path : this.nav.route(ship, berth);
        screen = path?.[Math.min(20, path.length - 1)] || berth;
      }
    }
    // Advance behind an escort along the actual sailing lane, including around tidal bars.
    const closeCover = escorts.some(u => u.type === "monitor" &&
      (distance(u, ship) < 12 || distance(u, screen) < 7));
    ship.waitForEscort = outbound && (!!battery || !closeCover || !escorts.some(u => distance(u, screen) < 7));
    for (const u of escorts) {
      if (!oldIds.includes(u.id)) this.stopUnits([u]);
      u.raiding = false;
      // Leave the last few tiles of the beach approach free for the transport.
      const point = outbound && distance(screen, ship.beachPoint) < 6
        ? this.nav.snap({x: screen.x + 3, y: screen.y + (u.type === "monitor" ? -3 : 3)}, this.nav.waterCost)
        : screen;
      if (battery) {
        if (u.order !== battery) this.command([u], battery, battery);
      } else if (distance(u, point) > (outbound ? 4 : 5) &&
          (!u.goal || u.order || distance(u.goal, point) > 2)) {
        this.command([u], point, null, outbound ? "attackMove" : "move");
      }
    }
  }
  directLandingShip(ship, troops, unguarded, otherFerry) {
    let depot = ship.guardDepot && this.refineries("enemy").find(d => d.id === ship.guardDepot);
    if (ship.guardDepot && ship.guardDepot !== this.enemy.id && !depot && ship.passengers.length) {
      this.stopUnits([ship]);
      depot = unguarded;
      // Bring the survivors home if their destination was lost during the crossing.
      ship.guardDepot = depot?.id || this.enemy.id;
    }
    if (ship.mission) {
      // A new coastal structure can cut off a berth while the ship is en route.
      if (!ship.goal || ship.pathKey !== this.nav.cell(ship.goal) + ":" + this.nav.version ||
          ship.pathEnd) return;
      this.stopUnits([ship]);
      delete ship.stagingBeach;
      ship.beachAttempt = (ship.beachAttempt || 0) + 1;
    }
    if ((ship.landingRun || ship.guardDepot) && !ship.passengers.length) {
      delete ship.guardDepot;
      delete ship.landingRun;
      delete ship.embarkIds;
      delete ship.stagingBeach;
    }
    const embarked = ship.passengers;
    if (ship.islandFerry && !unguarded && embarked.length && !ship.guardDepot)
      ship.guardDepot = this.enemy.id;
    if (!ship.landingRun && !ship.guardDepot &&
        embarked.some(u => TYPES[u.type].armor) && embarked.some(u => TYPES[u.type].infantry)) {
      if (ship.islandFerry) {
        depot = unguarded;
        ship.guardDepot = depot?.id || this.enemy.id;
      } else ship.landingRun = true;
    }
    if (ship.landingRun || ship.guardDepot) {
      const point = ship.guardDepot ? this.islandBeach(ship, depot || this.enemy) : this.assaultBeach(ship, false);
      if (point && this.airlift(ship, point, "unload"))
        ship.beachAttempt = (ship.beachAttempt || 0) + 1;
      return;
    }
    if (ship.islandFerry && !unguarded) {
      delete ship.embarkIds;
      return;
    }
    const beach = ship.stagingBeach;
    if (!beach || !this.beachBerth(beach))
      ship.stagingBeach = this.operation.oppositeShore ? this.assaultBeach(ship, true) : this.islandBeach(ship, this.enemy);
    if (!ship.stagingBeach) return;
    const available = troops.filter(u => !otherFerry?.embarkIds?.includes(u.id) && !u.guardIsland && !u.raiding && !u.service && !u.retaliation &&
      this.nav.groundRegion(u) === this.nav.groundRegion(ship.stagingBeach));
    const tank = available.find(u => u.type === "tank" || u.type === "lightTank");
    const infantry = available.filter(u => TYPES[u.type].infantry && TYPES[u.type].damage);
    const squad = [...(tank && !embarked.some(u => TYPES[u.type].armor) ? [tank] : []),
      ...infantry.slice(0, Math.max(0, 3 - embarked.filter(u => TYPES[u.type].infantry).length))];
    ship.embarkIds = squad.map(u => u.id);
    for (const u of squad)
      if (distance(u, ship.stagingBeach) > 1.85 &&
          (!u.goal || distance(u.goal, ship.stagingBeach) > 0.5))
        this.command([u], ship.stagingBeach, null, "move");
    const party = [...embarked, ...squad];
    if (party.some(u => TYPES[u.type].armor) && party.some(u => TYPES[u.type].infantry) &&
        squad.every(u => distance(u, ship.stagingBeach) <= TYPES.landingShip.pickupRange))
      this.airlift(ship, ship.stagingBeach, "pickup");
  }
  fundLandingForce(buildings, troops, factory, barracks, unguarded) {
    if (!this.recruitIndex) return false;
    const yard = buildings.find(b => b.type === "shipyard");
    if (!yard) {
      this.enemyConstruction("shipyard");
      return true;
    }
    if (!yard.built) return false;
    if (!this.hasResearch("enemy", "amphibiousLift")) {
      const bureau = buildings.find(b => b.type === "navalBureau");
      if (!bureau) {
        this.enemyConstruction("navalBureau");
        return true;
      }
      if (!bureau.built || bureau.project) return false;
      this.startResearch(bureau, "amphibiousLift", "enemy");
      return true;
    }
    const ship = troops.find(u => u.type === "landingShip" && !u.islandFerry);
    const islandShip = troops.find(u => u.islandFerry);
    const needsHull = (this.operation.oppositeShore && !ship) || (unguarded && !islandShip);
    if (needsHull && !yard.queue.some(j => j.type === "landingShip")) {
      this.train(yard, "landingShip", "enemy");
      return true;
    }
    if (ship && this.operation.oppositeShore) {
      const monitors = troops.filter(u => u.type === "monitor").length +
        yard.queue.filter(job => job.type === "monitor").length;
      if (monitors < (ship.batteryContact ? 3 : 1))
        return this.train(yard, "monitor", "enemy");
    }
    const home = troops.filter(u => !u.raiding && islandRegion(u, this.operation) === islandRegion(this.enemy, this.operation));
    if (!home.some(u => u.type === "tank" || u.type === "lightTank") &&
        !factory.queue.some(j => j.type === "lightTank"))
      return this.train(factory, "lightTank", "enemy");
    if (home.filter(u => u.type === "infantry").length + barracks.queue.filter(j => j.type === "infantry").length < 3)
      return this.train(barracks, "infantry", "enemy");
    return false;
  }
  enemyBuildings() {
    return [...this.facilities, ...this.sites].filter(
      (b) => b.team === "enemy" && (b.built || b.remaining) && standing(b),
    );
  }
  enemyTurn() {
    const buildings = this.enemyBuildings();
    // The relay garrison and its counterattacks keep their objective orders during ordinary base raids.
    const troops = this.units.filter(u => u.team === "enemy" && u.hp > 0 &&
      u.missionRole !== "relayAssault" && u.missionRole !== "sentry");
    const islandDepots = this.operation.islands && this.nav ? this.refineries("enemy").filter(d => {
      const r = islandRegion(d, this.operation);
      return r > 0 && r !== islandRegion(this.enemy, this.operation) && r !== islandRegion(this.hq, this.operation);
    }) : [];
    const unguarded = islandDepots.find(d => !troops.some(u => u.guardIsland === islandRegion(d, this.operation)));
    this.directIslandGuards(troops, islandDepots);
    const hulls = troops.filter(u => u.type === "landingShip");
    const ferry = this.operation.oppositeShore && this.nav && hulls.find(u => !u.islandFerry);
    const islandFerry = this.nav && this.operation.islands && hulls.find(u => u !== ferry);
    if (islandFerry) islandFerry.islandFerry = true;
    if (ferry && !ferry.service) {
      this.directLandingShip(ferry, troops, null, islandFerry);
      this.directEscorts(ferry, troops);
    }
    if (islandFerry && !islandFerry.service) this.directLandingShip(islandFerry, troops, unguarded, ferry);
    const reserved = new Set([ferry?.id, islandFerry?.id, ...(ferry?.embarkIds || []),
      ...(islandFerry?.embarkIds || []), ...(ferry?.escortIds || [])]);
    if (this.operation.port) {
      const house = this.operation.port.eastHouse || this.operation.port.house;
      const crew = troops.find(u => u.bridgeCrew) || troops.find(u => TYPES[u.type].infantry && !u.raiding);
      if (crew) {
        crew.bridgeCrew = true;
        reserved.add(crew.id);
        if (!crew.goal && distance(crew,house)>2.8)
          this.command([crew],{x:house.x,y:house.y+1.5},null,"move");
        if (this.bridgeOperator() === "enemy") {
          const spans = bridgeSpans(this.operation.port);
          const shipWaiting = troops.some(u => TYPES[u.type].naval && u.goal &&
            spans.some(r => distance(u,r)<16 && (u.goal.y-r.y)*(u.y-r.y)<0));
          if (shipWaiting !== this.hq.bridgeRaised) this.bridgeOrder("enemy");
        }
      }
    }
    for (const unit of troops)
      if (
        !unit.guardIsland && !reserved.has(unit.id) &&
        !unit.raiding &&
        !unit.carrierDefense &&
        !unit.returningToDeck &&
        !unit.service &&
        unit.hp < unit.maxHp * 0.55 &&
        !TYPES[unit.type].infantry
      )
        this.requestRepair(unit);
    const reports = this.observeDefenseThreats(buildings);
    const outposts = this.scoutOutposts(troops, buildings);
    outposts.sort((a, b) => distance(a, this.enemy) - distance(b, this.enemy));
    const reinforcements = troops.filter(
      (u) =>
        !u.guardIsland && !reserved.has(u.id) &&
        !TYPES[u.type].loadSize && u.type !== "scoutCar" &&
        !u.aboard && !u.retaliation && !u.raiding &&
        !u.service &&
        !u.carrierDefense &&
        !u.returningToDeck,
    );
    const intruders = this.units.filter(
      (u) =>
        u.team === "ally" &&
        u.hp > 0 &&
        TYPES[u.type].damage &&
        distance(u, this.enemy) <= 10,
    );
    const armor = intruders.filter(
      (u) => TYPES[u.type].armor || TYPES[u.type].altitude,
    );
    const infantry = intruders.filter((u) => TYPES[u.type].infantry);
    let counter = null,
      contact = null;
    if (armor.length >= 2 || armor.some((u) => TYPES[u.type].altitude)) {
      counter = "rocketeer";
      contact = armor[0];
    } else if (infantry.length >= 3) {
      counter = "gunner";
      contact = infantry[0];
    }
    // Protect a threatened supply line even before a specialist has trained.
    const supply = [...buildings, ...troops.filter((u) => u.type === "truck")];
    contact ||=
      intruders[0] ||
      this.units.find(
        (u) =>
          u.team === "ally" &&
          u.hp > 0 &&
          TYPES[u.type].damage &&
          supply.some((asset) => distance(asset, u) <= 7),
      );
    const specialist =
      counter && reinforcements.find((u) => u.type === counter);
    const guard =
      specialist ||
      (contact &&
        reinforcements
          .filter((u) => canEngage(u, contact) && !TYPES[u.type].naval)
          .sort((a, b) => distance(a, contact) - distance(b, contact))[0]);
    if (
      guard &&
      distance(guard, contact) > unitStats(guard).range &&
      (!guard.goal || distance(guard.goal, contact) > 2)
    )
      this.command([guard], contact, null, "attackMove");
    const wave = reinforcements.filter(u => {
      if (u === guard) return false;
      if (!this.operation.oppositeShore || TYPES[u.type].naval || TYPES[u.type].altitude) return true;
      return outposts.some(p => islandRegion(u, this.operation) === islandRegion(p, this.operation));
    });
    // Armor can spearhead a smaller raid. Unarmed support accompanies it.
    const strength = wave.reduce((sum, u) => {
      const stats = unitStats(u);
      if (!stats.damage) return sum;
      const weight = stats.infantry ? 1 : Math.min(2.5, 1 + stats.hp / 300);
      return sum + weight * (u.hp / u.maxHp);
    }, 0);
    const seed = this.enemy.raidSeed;
    const variation = seed === undefined ? 0 : [-1, 0, 2, 4][seed >>> 30];
    const target = Math.max(
      2,
      PRESSURES[this.pressure].raidStrength + variation - (outposts.length ? 1 : 0),
    );
    const minWave = this.enemy.faction === "guild" ? 7 : 2;
    const launching = wave.length >= minWave && strength >= target ? wave : [];
    if (launching.length) {
      // Draw once per departure so waiting and reloading preserve the next raid.
      this.enemy.raidSeed = (Math.imul(seed ?? this.operation.seed, 1664525) + 1013904223) >>> 0;
    }
    const orders = new Map();
    for (const u of troops) {
      const joining = launching.includes(u);
      if (joining) u.raiding = true;
      if (!u.raiding || u.retaliation || u.service || u.returningToDeck || u.carrierDefense) continue;
      const stats = unitStats(u);
      const objective =
        !stats.airOnly &&
        outposts.find((p) => {
          if (stats.altitude) return true;
          const [west, east] = waterBanks(p.y, this.operation);
          if (stats.naval)
            return (
              p.x >= west - stats.range + 1 && p.x <= east + stats.range - 1
            );
          return (
            !this.operation.coastal ||
            riverSide(u, this.operation) === riverSide(p, this.operation)
          );
        });
      if (!joining && u.raidSite === objective?.idSeen) continue;
      u.raidSite = objective?.idSeen;
      delete u.supplyRaid;
      const destination = objective || this.hq;
      if (!orders.has(destination)) orders.set(destination, []);
      orders.get(destination).push(u);
    }
    for (const [destination, group] of orders) {
      this.command(group, destination, null, "attackMove");
      if (destination !== this.hq) continue;
      // Check a flank en route. Successive helicopter sorties sweep different sectors.
      const flyer = group.find(
        (u) => u.type === "helicopter" && launching.includes(u),
      );
      if (flyer) {
        const sectors = [
          [39, -20],
          [-32, 12],
          [51, 28],
          [-54, -38],
        ];
        const index = (this.enemy.flightSearch || 0) % sectors.length;
        this.enemy.flightSearch = index + 1;
        const [x, y] = sectors[index];
        this.command([flyer], { x, y }, null, "attackMove");
        this.command([flyer], this.hq, null, "attackMove", true);
      }
    }
    if (launching.length) {
      const objective = outposts.find((p) =>
        launching.some((u) => u.raidSite === p.idSeen),
      );
      this.warn("Enemy force approaching", objective || this.hq, 1, 15);
      this.notice(
        objective
          ? "Enemy force advancing on an outpost"
          : "Enemy force advancing on HQ",
      );
    }
    // Raiders divert to economic targets they encounter, then resume their advance.
    const assets = [...this.units, ...this.sites, ...this.facilities].filter(
      (o) =>
        o.team === "ally" &&
        o.hp > 0 &&
        (o.type === "truck" ||
          (o.built && ["refinery", "metal", "oil"].includes(o.type))),
    );
    for (const u of troops) {
      if (
        !u.raiding ||
        u.retaliation ||
        u.service ||
        TYPES[u.type].naval ||
        TYPES[u.type].airOnly
      )
        continue;
      const target = assets
        .filter((a) => distance(u, a) < 9 && canEngage(u, a))
        .sort((a, b) => distance(u, a) - distance(u, b))[0];
      if (target && u.order !== target) {
        this.command([u], target, target);
        u.supplyRaid = true;
      } else if (!target && u.supplyRaid) {
        delete u.supplyRaid;
        this.command(
          [u],
          outposts.find((p) => p.idSeen === u.raidSite) || this.hq,
          null,
          "attackMove",
        );
      }
    }
    const missing = ["metal", "refinery", "barracks", "factory", "oil"].find(
      (type) => !buildings.some((b) => b.type === type),
    );
    const barracks = buildings.find((b) => b.type === "barracks" && b.built);
    const factory = buildings.find((b) => b.type === "factory" && b.built);
    const trucks = troops.filter((u) => u.type === "truck");
    const mine = buildings.find((b) => b.type === "metal" && b.built);
    const well = buildings.find((b) => b.type === "oil" && b.built);
    if (!contact && this.buildForwardRefinery(buildings)) return;
    if (this.staffEnemyExtractors(buildings, trucks)) return;
    for (const type of ["seaTurret", "airTurret"]) {
      const saving =
        !missing &&
        mine &&
        trucks.length >= 2 &&
        (type === "airTurret" || well);
      if (this.buildEnemyDefense(type, reports[type], buildings, saving))
        return;
    }
    // Fund one local specialist when a matching force enters the outpost perimeter.
    if (
      counter &&
      !specialist &&
      barracks &&
      mine &&
      trucks.length &&
      !barracks.queue.length &&
      this.time >= (barracks.defenseReadyAt || 0) &&
      this.train(barracks, counter, "enemy")
    ) {
      barracks.defenseReadyAt = this.time + 24;
      return;
    }
    if (missing) {
      this.enemyConstruction(missing);
      return;
    }
    if (
      !contact && factory && barracks &&
      buildings.some((b) => b.type === "shipyard" && b.built) &&
      this.expandEnemyIsland(buildings)
    )
      return;
    if (islandDepots.length && this.buildIslandTurret(islandDepots, buildings)) return;
    if ((this.operation.oppositeShore || unguarded) && this.nav && factory && barracks &&
        this.fundLandingForce(buildings, troops, factory, barracks, unguarded)) return;
    if (!contact && this.expandEnemyHarvest()) return;
    if (reinforcements.length >= 9 || !factory || !barracks) return;
    if (
      !troops.some((u) => u.type === "scoutCar") &&
      !factory.queue.length &&
      this.time >= (this.enemy.nextScout || 0) &&
      this.train(factory, "scoutCar", "enemy")
    ) {
      this.enemy.nextScout = this.time + 75;
      return;
    }
    const pattern = this.operation.oppositeShore ? [
      "patrolBoat", "helicopter", "patrolBoat", "monitor", "interceptor",
    ] : [
      "lightTank",
      "infantry",
      "tank",
      "gunner",
      "heavyTank",
      "rocketeer",
      "infantry",
      "helicopter",
      "interceptor",
    ];
    if (this.operation.coastal && !this.operation.oppositeShore &&
        (!this.operation.port?.eastHouse || buildings.some(b => b.type === "shipyard") ||
         this.inBuildReach(waterBanks(this.enemy.y,this.operation)[1]-3, this.enemy.y, "enemy", buildings))) {
      pattern.splice(2, 0, "patrolBoat");
      pattern.push("monitor");
    }
    const {building: specialty, battery} = factionFor(this.enemy);
    if (this.enemy.faction && !this.operation.scenario && this.recruitIndex >= 6) {
      if (!buildings.some(b => b.type === specialty) && this.enemyStock.metal >= 400)
        this.enemyConstruction(specialty);
      else if (battery && !buildings.some(b => b.type === battery) && this.enemyStock.metal >= 400)
        this.enemyConstruction(battery);
      if (buildings.some(b => b.type === specialty && b.built))
        pattern.push(...TYPES[specialty].produces);
    }
    const type = pattern[this.recruitIndex % pattern.length];
    const producer = buildings.find(
      (b) => b.built && TYPES[b.type].produces?.includes(type),
    );
    if (producer) {
      if ((this.batchType(producer, "enemy") === type && this.trainBatch(producer, "enemy")) ||
          this.train(producer, type, "enemy")) this.recruitIndex++;
    } else {
      const required = TYPES[type].naval ? "shipyard" : "helipad";
      if (!buildings.some((b) => b.type === required))
        this.enemyConstruction(required);
    }
  }
  removeDestroyedStructures(team) {
    const lost = [...this.facilities, ...this.sites].filter((b) => (!team || b.team === team) && !standing(b));
    if (!lost.length) return;
    this.facilities = this.facilities.filter(b => (team && b.team !== team) || standing(b));
    for (const b of lost) {
      for (const u of this.units) {
        if (u.order === b) u.order = null;
        if (u.airTarget === b) {
          delete u.airTarget;
          delete u.passLeft;
        }
        if (u.service === b) {
          this.leaveService(u);
          if (!this.requestRepair(u) && u.team === "ally")
            this.notice("Repair station lost");
        }
        if (u.job === b) {
          u.job = null;
          u.progress = 0;
          u.manual = false;
        }
        if (u.depot === b) u.depot = null;
      }
      b.built = false;
      b.remaining = 0;
      b.queue = [];
      if (this.sites.includes(b)) {
        b.hp = b.maxHp;
        if (b.contested) {
          b.team = "neutral";
          if (b.seat != null) b.seat = null;
        }
        b.reserve = 0;
        b.loader = null;
        b.rally = null;
      }
    }
    this.nav?.rebuild();
  }
  headquartersOf(unit) { return unit.team === "ally" ? this.hq : this.enemy; }
  researchBonus(unit, stat) {
    const designs = this.headquartersOf(unit)?.designs;
    if (!designs) return 0;
    const facility = unitResearchFacility(TYPES[unit.type]);
    const entrenched = stat === "protection" && unitStats(unit).stance === "Braced" && designs.includes("entrenchment");
    return designs.reduce(
      (total, key) =>
        total +
        (PROJECTS[key].facility === facility ? PROJECTS[key][stat] || 0 : 0),
      entrenched ? 2 : 0,
    );
  }
  hit(
    u,
    t,
    fraction = 1,
    origin = u,
    baseDamage = matchupDamage(unitStats(u), TYPES[t.type]),
    antiAir = false,
  ) {
    const stats = unitStats(u);
    const owner = this.headquartersOf(u);
    if (owner.faction === "farwatch" && SPOTTERS.has(u.type))
      (t.designated ||= {})[owner.id] = this.time + (owner.designs?.includes("tracking") ? 10 : 6);
    const precision = owner.faction === "farwatch" && PRECISION.has(u.type) && t.designated?.[owner.id] > this.time;
    const damage = Math.round((baseDamage + this.researchBonus(u, "attack")) * fraction * (precision ? 1.35 : 1));
    const armor = (unitStats(t).baseProtection || 0) + this.researchBonus(t, "protection");
    t.hp -= Math.max(1, damage - armor);
    if (t.hp <= 0 && !t.salvaged && owner.faction === "guild" &&
        (TYPES[t.type].armor || TYPES[t.type].naval || TYPES[t.type].loadSize) &&
        this.units.some(v => v.hp > 0 && !v.aboard && (v.type === "riveter" || v.type === "arcRover") &&
          this.headquartersOf(v) === owner && distance(t, v) <= 7)) {
      t.salvaged = true;
      const metal = Math.floor(unitStats(t).cost[0] * (owner.designs?.includes("recycling") ? 35 : 20) / 100);
      this.stock(u.team).metal += metal;
      if (u.team === "ally") this.notice("Salvaged " + metal + " metal");
    }
    // Only the unit that took the hit gets the firing contact. Sight and radar
    // stay unchanged, and unrelated units cannot acquire it through the fog.
    if (t.hp > 0 && t.angle !== undefined && !followingMove(t) && activeOpponent(t, u) && canEngage(t, u) &&
        !t.aboard && !t.service && !t.returningToDeck &&
        !t.carrierDefense && !t.strafe && !(TYPES[t.type].turnRate && t.stopped)) {
      const busy = [t.order, t.retaliation, t.airTarget].some(other =>
        other !== u && activeOpponent(t, other));
      const engaged = t.engagement !== u && activeOpponent(t, t.engagement) &&
        distance(t, t.engagement) <= unitStats(t).range + (t.movement === "attackMove" ? 1.6 : 0);
      if (!busy && !engaged && (!t.holdingPosition || distance(t, u) <= unitStats(t).range))
        t.retaliation = u;
    }
    this.reportHit(u,t);
    if (stats.bombRadius) return; // One impact effect covers the entire blast.

    const duration =
      stats.armor || u.type === "rocketeer" || stats.naval ? 0.32 : 0.18;
    this.shots.push({
      source: u.type,
      destroyed: t.hp <= 0 ? t.type : undefined,
      antiAir,
      x: origin.x,
      y: origin.y,
      z: unitAltitude(origin) + 0.48,
      tx: t.x,
      ty: t.y,
      tz: unitAltitude(t) + 0.37,
      life: duration,
      duration,
    });
  }
  reportHit(u,t) {
    if (t.team === "ally" && u.team === "enemy") {
      const label = t.angle === undefined ? TYPES[t.type].name + " under attack" : "Your units are under attack";
      this.warn(label, t, t === this.hq ? 3 : t.angle === undefined ? 2 : 1.5, 7);
      const zone = this.attackZones.find(z => z.until > this.time && distance(z, t) < 6);
      if (zone) Object.assign(zone, { x: t.x, y: t.y, until: this.time + 7 });
      else this.attackZones.push({ x: t.x, y: t.y, until: this.time + 7 });
    }
  }
  fireShipAirDefense(ship, aircraft) {
    if (this.time < (ship.aaReadyAt || 0)) return;
    const weapon = TYPES[ship.type].airDefense;
    let target = null, nearest = Infinity;
    for (const plane of aircraft) {
      const d = distance(ship, plane);
      if (plane.hp <= 0 || d > weapon.range) continue;
      if (plane.id === ship.aaFocusId) {
        target = plane;
        break;
      }
      if (d < nearest) {
        target = plane;
        nearest = d;
      }
    }
    if (target) {
      ship.aaReadyAt = this.time + weapon.reload;
      this.hit(ship, target, 1, ship, weapon.damage, true);
    }
  }
  dropBomb(u, target, targets) {
    const stats = unitStats(u);
    const tiles = target.savedTiles || TYPES[target.type].tiles;
    const overhead = tiles
      ? Math.abs(u.x - target.x) <= tiles[0] / 2 && Math.abs(u.y - target.y) <= tiles[1] / 2
      : distance(u, target) <= Math.max(0.3, unitRadius(target.type));
    if (u.cool || !overhead || !canEngage(u, target)) return false;
    u.cool = stats.reload;
    this.hit(u, target);
    for (const foe of targets[u.team === "ally" ? "enemy" : "ally"]) {
      if (foe !== target && foe.hp > 0 && canEngage(u, foe) && distance(u, foe) <= stats.bombRadius)
        this.hit(u, foe, 0.6);
    }
    this.shots.push({
      source: u.type, x: u.x, y: u.y, z: unitAltitude(u), tx: u.x, ty: u.y, tz: 0,
      bombRadius: stats.bombRadius, life: 0.5, duration: 0.5,
    });
    return true;
  }
  fireVolley(u, t, targets) {
    const stats = unitStats(u),
      range = stats.range;
    if (u.cool) return;
    u.cool = stats.reload;
    if (u.variant === "guild" && SWARM.has(u.type)) {
      let nearby = 0;
      for (const v of targets[u.team]) {
        if (v.hp > 0 && !v.aboard && SWARM.has(v.type) && distance(u, v) <= 5 && ++nearby >= 5) {
          u.cool *= 0.8;
          u.swarmingUntil = this.time + u.cool;
          break;
        }
      }
    }
    this.hit(u, t);
    if (stats.salvoTargets) {
      const nearby = targets[u.team === "ally" ? "enemy" : "ally"].filter(foe =>
        foe !== t && foe.hp > 0 && canEngage(u, foe) && distance(u, foe) <= range);
      nearby.sort((a,b) => distance(u,a) - distance(u,b));
      for (const foe of nearby.slice(0, stats.salvoTargets - 1)) this.hit(u, foe);
    }
    if (stats.dualTarget || stats.splash) {
      let second = null,
        nearest = Infinity;
      for (const foe of targets[u.team === "ally" ? "enemy" : "ally"]) {
        if (foe === t || foe.hp <= 0 || !canEngage(u, foe)) continue;
        if (stats.splash) {
          if (distance(t, foe) <= stats.splash) this.hit(u, foe, 0.5, t);
        } else {
          const d = distance(u, foe);
          if (
            d <= range &&
            d < nearest &&
            (!stats.turnRate || onFighterNose(u, foe))
          ) {
            nearest = d;
            second = foe;
          }
        }
      }
      if (second) this.hit(u, second);
    }
  }
  flyFighter(u, target, targets, dt) {
    const stats = unitStats(u);
    let heading = u.angle;
    if (target) {
      if (u.airTarget !== target) u.passLeft = 0;
      u.airTarget = target;
      if (!u.passLeft) heading = Math.atan2(target.y - u.y, target.x - u.x);
    } else {
      delete u.airTarget;
      delete u.passLeft;
      const goal = u.goal && {
        x: bound(u.goal.x, MAP.left + 3, MAP.right - 3),
        y: bound(u.goal.y, MAP.top + 3, MAP.bottom - 3),
      };
      if (
        goal &&
        distance(u, goal) <=
          Math.max(stats.speed / stats.turnRate + 0.25, stats.speed * dt)
      ) {
        u.orbit = goal;
        u.goal = null;
      }
      if (u.goal) heading = Math.atan2(goal.y - u.y, goal.x - u.x);
      else {
        const radius = 2.15;
        u.orbit ||= {
          x: u.x - radius * Math.sin(u.angle),
          y: u.y + radius * Math.cos(u.angle),
        };
        u.orbit.x = bound(u.orbit.x, MAP.left + 3, MAP.right - 3);
        u.orbit.y = bound(u.orbit.y, MAP.top + 3, MAP.bottom - 3);
        const radial = Math.atan2(u.y - u.orbit.y, u.x - u.orbit.x);
        heading =
          radial +
          Math.PI / 2 +
          Math.atan((distance(u, u.orbit) - radius) / radius);
      }
    }
    flyFighterHeading(u, heading, dt, stats.bombRadius && target && !u.passLeft);
    if (!target) return;
    const d = distance(u, target);
    if (u.passLeft > 0) u.passLeft = Math.max(0, u.passLeft - stats.speed * dt);
    if (stats.bombRadius) {
      if (!u.passLeft && (this.dropBomb(u, target, targets) ||
          (d < stats.speed / stats.turnRate * 1.5 && !onFighterNose(u, target))))
        u.passLeft = stats.speed / stats.turnRate * 4;
      return;
    }
    if (!u.cool && d <= stats.range && onFighterNose(u, target)) {
      this.fireVolley(u, target, targets);
    }
    // Track the target throughout the approach. Break away only at the merge.
    if (!u.passLeft && d < stats.speed / stats.turnRate) u.passLeft = 2.8;
  }
  fight(u, targets, dt) {
    const stats = unitStats(u),
      range = stats.range;
    if (stats.airDefense) {
      // Older checkpoints may have assigned aircraft to the surface weapon.
      for (const key of ["order", "retaliation", "engagement"]) {
        if (TYPES[u[key]?.type]?.altitude) {
          if (key === "order") u.aaFocusId = u.order.id;
          delete u[key];
        }
      }
    }
    if (u.retaliation && (followingMove(u) || !activeOpponent(u, u.retaliation) ||
        (u.holdingPosition && distance(u, u.retaliation) > range))) delete u.retaliation;
    let t = activeOpponent(u, u.order) ? u.order : u.retaliation;
    if (
      stats.turnRate &&
      !u.carrierDefense &&
      !followingMove(u) && !t &&
      u.airTarget?.hp > 0 &&
      !u.airTarget.aboard &&
      distance(u, u.airTarget) <= stats.range * 2.6
    )
      t = u.airTarget;
    if (!t && activeOpponent(u, u.engagement) && !stats.turnRate &&
        (!u.goal || u.movement === "attackMove") && distance(u, u.engagement) <= range)
      t = u.engagement;
    if (
      !t &&
      !(stats.turnRate && (u.stopped || u.carrierDefense)) &&
      (!u.goal || u.movement === "attackMove")
    ) {
      const reach = range * range;
      const acquisition =
        (range + (u.goal && u.movement === "attackMove" ? 1.6 : 0)) ** 2;
      const ranks = targetRanks.get(stats);
      let bestRank = -1,
        nearest = Infinity;
      for (const foe of targets[u.team === "ally" ? "enemy" : "ally"]) {
        if (foe.hp <= 0) continue;
        const d = (u.x - foe.x) ** 2 + (u.y - foe.y) ** 2;
        if (d > acquisition) continue;
        const priority = ranks[foe.type];
        if (
          priority < 0 ||
          (stats.naval && d > reach && !TYPES[foe.type].naval)
        )
          continue;
        const rank =
          priority +
          (d <= reach ? 4 : 0) +
          (stats.turnRate && onFighterNose(u, foe) ? 0.5 : 0);
        if (rank > bestRank || (rank === bestRank && d < nearest)) {
          bestRank = rank;
          nearest = d;
          t = foe;
        }
      }
    }
    u.engagement = t || null;
    if (stats.turnRate) {
      this.flyFighter(u, t, targets, dt);
      return;
    }
    if (t && distance(u, t) <= range) {
      const heading = Math.atan2(t.y - u.y, t.x - u.x);
      if (stats.armor || stats.defense || stats.faction) u.aimAngle = heading;
      else u.angle = heading;
      this.fireVolley(u, t, targets);
    } else if (stats.trainTime && !u.holdingPosition && (t || u.goal)) {
      if (this.move(u, t || u.goal, dt, stats.speed)) {
        if (!t) u.goal = null;
        else if (t === u.retaliation && distance(u, t) > range) delete u.retaliation;
      }
    }
  }
  separateUnits() {
    const cellSize = 2.5;
    const stride = Math.ceil(MAP.size / cellSize) + 3;
    const layerSize = stride * stride;
    const bodies = this.units.filter(
      (u) => u.hp > 0 && !u.aboard && !TYPES[u.type].loadSize,
    );
    for (const u of bodies) delete u.inTraffic;
    for (let pass = 0; pass < 3; pass++) {
      const cells = new Map();
      let contacts = 0;
      for (const u of bodies) {
        const layer = movementLayer(u.type);
        const col = Math.floor((u.x - MAP.left) / cellSize) + 1;
        const row = Math.floor((u.y - MAP.top) / cellSize) + 1;
        const key = layer * layerSize + row * stride + col;
        const radius = unitRadius(u.type);
        for (let y = -1; y <= 1; y++) {
          for (let x = -1; x <= 1; x++) {
            const neighbors = cells.get(key + y * stride + x);
            if (!neighbors) continue;
            for (const v of neighbors) {
              if (separatePair(u, v, radius, this.nav)) contacts++;
            }
          }
        }
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(u);
      }
      if (!contacts) break;
    }
  }
  tick(dt) {
    if (this.end) return;
    this.time += dt;
    this.tickForces(dt);
    this.removeDeadUnits();
    this.separateUnits();
    this.removeDestroyedStructures();
    this.shots = this.shots.filter((b) => (b.life -= dt) > 0);
    if (this.operation.scenario) this.updateMissionRules(dt);
    else if (this.enemy.hp <= 0) this.end = "Sector secured";
    if (this.hq.hp <= 0) this.end = "Headquarters lost";
  }
  tickForces(dt, team) {
    if (this.time - this.sightTime >= 0.25) {
      this.updateSight();
      for (const u of this.units) {
        if (u.team !== "ally") continue;
        if (u.order?.team === "enemy" && !this.spotted(u.order)) u.order = null;
        if (u.airTarget && !this.spotted(u.airTarget)) delete u.airTarget;
      }
    }
    if (this.attackZones.length) this.attackZones = this.attackZones.filter(z => z.until > this.time);
    if (this.alert && this.alert.until <= this.time) this.alert = null;
    for (const s of this.sites)
      if (s.built && (!team || s.team === team))
        s.reserve = Math.min(
          s.capacity,
          s.reserve + dt * TYPES[s.type].extractionRate,
        );
    this.updateBuildings(dt, team);
    if (!team && (!this.operation.scenario || this.operation.enemyEconomy) && this.time >= this.nextDecision && this.enemy.hp > 0) {
      this.nextDecision = this.time + 3;
      this.enemyTurn();
    }
    for (const ship of this.units)
      if ((!team || ship.team === team) && ship.hp > 0 && TYPES[ship.type].flightDeck) {
        this.rebuildWing(ship, dt);
        this.updateCarrierDefense(ship);
      }
    this.updateDeckReturns(dt, team);
    this.prepareMarch(team);
    for (const carrier of this.units)
      if ((!team || carrier.team === team) && carrier.mission && !carrier.goal && !carrier.waitForEscort && carrier.hp > 0)
        this.finishAirlift(carrier);
    const targets = { ally: [], enemy: [] };
    const aircraft = { ally: [], enemy: [] };
    for (const unit of this.units) {
      targets[unit.team].push(unit);
      if (TYPES[unit.type].altitude && !unit.aboard)
        aircraft[unit.team].push(unit);
    }
    for (const b of this.structures)
      if (b.built || b.remaining || b === this.hq || b === this.enemy)
        targets[b.team].push(b);
    for (const b of this.facilities) {
      if ((team && b.team !== team) || !TYPES[b.type].damage || !b.built || b.hp <= 0) continue;
      b.cool = Math.max(0, (b.cool || 0) - dt);
      this.fight(b, targets, dt);
    }
    for (const u of this.units) {
      if ((team && u.team !== team) || u.hp <= 0) continue;
      u.cool = Math.max(0, u.cool - dt);
      if (u.deckAltitude !== undefined && !u.returningToDeck) {
        u.deckAltitude += dt * 1.5;
        if (u.deckAltitude >= TYPES[u.type].altitude) delete u.deckAltitude;
      }
      if (u.service) {
        if (u.service.hp > 0) this.updateService(u, dt);
        continue;
      }
      if (u.returningToDeck) continue;
      this.advanceRoute(u);
      // Computer crews can brace or deploy while trading fire, then resume their route.
      if (STANCES[u.variant]?.[u.type] && (this.players ? this.players[u.seat]?.ai : u.team === "enemy")) {
        const stance = STANCES[u.variant][u.type];
        if (u.engagement?.hp > 0 && distance(u,u.engagement) <= stance.range && !followingMove(u)) {
          u.holdingPosition = true;
          u.autoDeployed = true;
        } else if (u.autoDeployed) {
          delete u.autoDeployed;
          delete u.holdingPosition;
        }
      }
      const stats = unitStats(u);
      if (stats.airDefense) this.fireShipAirDefense(u, aircraft[u.team === "ally" ? "enemy" : "ally"]);
      if (stats.loadSize) {
        if (u.stopped) continue;
        if (u.goal) {
          if (this.move(u, u.goal, dt, stats.speed)) u.goal = null;
        } else if (!u.hold || u.cargo) this.route(u, dt);
        continue;
      }
      const range = stats.range;
      if (stats.pulseHeal && this.time >= (u.nextPulse || 0)) {
        const wounded = this.units.filter(v => v !== u && v.team === u.team &&
          v.hp > 0 && v.hp < v.maxHp && distance(u,v) <= 7);
        if (wounded.length) {
          for (const v of wounded) v.hp = Math.min(v.maxHp, v.hp + stats.pulseHeal);
          u.nextPulse = this.time + 10;
        }
      }
      if (stats.seats) {
        if (u.waitForEscort) continue;
        if (u.goal && this.move(u, u.goal, dt, stats.speed)) u.goal = null;
        continue;
      }
      if (stats.heal || stats.fieldRepair) {
        const stock = this.stock(u.team);
        if (
          (!u.goal || u.movement === "attackMove") &&
          (!stats.fieldRepair || stock.metal >= 1)
        ) {
          const patients = [];
          for (const v of targets[u.team]) {
            const compatible = stats.fieldRepair
              ? stats.naval
                ? TYPES[v.type].naval
                : TYPES[v.type].armor || v.type === "truck"
              : TYPES[v.type].infantry;
            if (
              !compatible ||
              v === u ||
              v.hp <= 0 ||
              v.hp >= v.maxHp ||
              (u.x - v.x) ** 2 + (u.y - v.y) ** 2 > range ** 2
            )
              continue;
            patients.push(v);
            if (u.cool) break;
          }
          if (patients.length) {
            if (!u.cool) {
              patients.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
              for (const patient of patients.slice(0, stats.patients || 1)) {
                if (stats.fieldRepair && stock.metal < 1) break;
                if (stats.fieldRepair) stock.metal--;
                patient.hp = Math.min(
                  patient.maxHp,
                  patient.hp + (stats.heal || stats.fieldRepair),
                );
                this.shots.push({
                  x: u.x,
                  y: u.y,
                  z: (stats.altitude || 0) + 0.48,
                  tx: patient.x,
                  ty: patient.y,
                  life: 0.24,
                  heal: true,
                });
              }
              u.cool = stats.reload;
            }
            continue;
          }
        }
        if (u.goal && this.move(u, u.goal, dt, stats.speed)) u.goal = null;
        continue;
      }
      if (u.strafe)
        this.flyStrafe(u, targets[u.team === "ally" ? "enemy" : "ally"], dt);
      else this.fight(u, targets, dt);
    }
  }
  removeDeadUnits(team) {
    this.units = this.units.filter((u) => {
      if (u.hp > 0 || (team && u.team !== team)) return true;
      this.leaveService(u);
      this.stats[u.team].lost++;
      if (u.homeDeck && TYPES[u.type].fixedWing) {
        const carrier = this.units.find(
          (v) => v.id === u.homeDeck && v.hp > 0 && v.team === u.team,
        );
        if (carrier)
          (carrier.replacements ||= []).push({
            type: u.type,
            left: this.trainingTime(u.type, u.team) * CARRIER_BUILD_MULTIPLIER,
          });
      }
      if (TYPES[u.type].flightDeck)
        for (const plane of this.wingAtSea(u)) {
          delete plane.homeDeck;
          delete plane.carrierDefense;
          delete plane.returningToDeck;
        }
      for (const passenger of u.passengers || []) {
        passenger.hp = 0;
        this.stats[u.team].lost++;
      }
      if (u.job?.loader === u.id) u.job.loader = null;
      return false;
    });
  }
  objective() {
    if (this.operation.port) {
      const house = this.operation.port.house;
      const east = this.operation.port.eastHouse;
      if (!this.inSight(house.x, house.y) && !(east && this.inSight(east.x,east.y)))
        return "Train infantry and send them to the bridge controls";
      const who = this.bridgeOperator();
      return (this.hq.bridgeRaised ? "Bridge raised" : "Bridge lowered") + " · " +
        (who === "ally" ? "You hold the bridge house" : who === "enemy" ? "Enemy holds bridge house" :
         who === "contested" ? "Bridge house contested" : "Send infantry to bridge house");
    }
    if (this.operation.scenario) return this.scenarioObjective();
    if (!this.refineries().length)
      return this.facilities.some(
        (p) => p.team === "ally" && p.type === "refinery",
      )
        ? "Finish refinery construction"
        : "Build a refinery";
    if (
      !this.sites.some(
        (s) => s.team === "ally" && s.type === "metal" && s.built,
      )
    )
      return this.sites.some(
        (s) => s.team === "ally" && s.type === "metal" && s.remaining,
      )
        ? "Finish mine construction"
        : "Rebuild a metal mine";
    if (
      !this.sites.some((s) => s.team === "ally" && s.type === "oil" && s.built)
    )
      return "Build an oil well";
    if (!this.oilDelivered) return "Deliver oil to a refinery";
    if (
      !this.facilities.some(
        (b) =>
          b.team === "ally" &&
          TYPES[b.type].produces &&
          (b.built || b.remaining),
      )
    )
      return "Build a military producer";
    if (!this.stats.ally.produced) return "Train reinforcements";
    return "Destroy the northern outpost";
  }
}


// The simulation takes one turn per commander, in roster order. Existing skirmish
// rules see the acting commander's assets as allied and every rival as hostile.
const COMMANDER_FIELDS = [
  "metal",
  "oil",
  "oilDelivered",
  "visibleTiles",
  "explored",
  "sightTime",
  "sightVersion",
  "alert",
  "attackZones",
  "events",
  "groups",
];
class VersusMatch extends Battle {
  constructor(count, map = "fourCorners", aiCount = 0) {
    if (!Number.isInteger(count) || count < 2 || count > 4 || !Object.hasOwn(VERSUS_MAPS, map))
      throw new Error("Choose a skirmish map and two to four commanders");
    if (count > VERSUS_MAPS[map].maxPlayers) throw new Error("Too many commanders for this battlefield");
    if (!Number.isInteger(aiCount) || aiCount < 0 || aiCount >= count)
      throw new Error("At least one commander must be human");
    super(map === "fourCorners" ? "switchback" : map);
    this.operationId = map;
    this.operation = versusLayout(map, count);
    this.units = [];
    this.facilities = [];
    const camps = this.operation.camps || versusCamps(this.operation, count);
    this.sites =
      (map === "fourCorners" || this.operation.camps)
        ? []
        : this.sites.filter((s) => camps.every((c) => distance(s, c) > 12));
    if (this.operation.camps)
      for (const deposit of this.operation.deposits) this.addDeposit(...deposit);
    if (map === "fourCorners") {
      for (const camp of camps) {
        for (const fraction of [0.35,0.65]) {
          const x = Math.round(camp.x * fraction), y = Math.round(-16 + (camp.y + 16) * fraction);
          this.addDeposit("metal",x-3,y+3);
          this.addDeposit("oil",x+3,y-3);
        }
      }
    }
    for (const site of this.sites)
      Object.assign(site, {
        seat: null,
        team: "neutral",
        contested: true,
        built: false,
        reserve: 0,
      });
    this.players = [];
    this.seat = null;
    this.finished = false;
    for (const [seat, c] of camps.entries()) {
      const place = (x, y) => ({ x: c.x + x, y: c.y + y });
      const make = (type, x, y) =>
        Object.assign(this.make(type, place(x, y)), { seat, built: true });
      const hq = make("hq", 0, 0);
      hq.faction = FACTION_IDS[seat % FACTION_IDS.length];
      const counters = { ...this.stats.ally };
      this.players.push({
        hq,
        alive: true,
        metal: 420,
        oil: 100,
        oilDelivered: false,
        counters,
        ai: seat >= count - aiCount ? { nextDecision: 2 + seat, recruits: 0, nextAttack: 20 } : null,
        visibleTiles: new Uint8Array(MAP.size ** 2),
        explored: new Uint8Array(MAP.size ** 2),
        sightTime: -Infinity,
        sightVersion: 0,
        alert: null,
        attackZones: [],
        events: [],
        groups: [[], [], [], []],
      });
      this.facilities.push({ ...make("refinery", 4, 1), queue: [] });
      for (const [type, x, y, built] of [
        ["metal", 5, 6, true],
        ["oil", -4, 6, false],
        ["metal", -9, 5, false],
        ["oil", 8, -7, false],
      ]) {
        const site = {
          ...make(type, x, y),
          built,
          reserve: built ? 65 : 0,
          capacity: 160,
          loader: null,
          contested: true,
        };
        if (!built) {
          site.team = "neutral";
          site.seat = null;
        }
        this.sites.push(site);
      }
      const truck = this.spawn("truck", place(6, 2));
      truck.seat = seat;
      truck.depot = this.facilities.find(b => b.seat === seat && b.type === "refinery");
      truck.job = this.sites.find(s => s.seat === seat && s.type === "metal");
    }
    this.switchSeat(0);
    this.fitArmies();
    for (let seat = 0; seat < count; seat++) this.forSeat(seat, () => this.updateSight());
  }
  get structures() {
    if (!this.players) return super.structures;
    return [
      ...this.players.filter((p) => p.alive).map((p) => p.hq),
      ...this.facilities,
      ...this.sites,
    ];
  }
  make(type, point, team) {
    const o = super.make(type, point, team);
    if (Number.isInteger(this.seat)) o.seat = this.seat;
    return o;
  }
  build(site, type, team = "ally") {
    const b = super.build(site, type, team);
    if (b) b.seat = this.seat;
    return b;
  }
  headquartersOf(o) {
    return this.players?.[o.seat]?.hq || super.headquartersOf(o);
  }
  saveSeat() {
    if (this.seat === null) return;
    for (const key of COMMANDER_FIELDS) this.players[this.seat][key] = this[key];
  }
  switchSeat(seat) {
    if (seat === this.seat) return;
    this.saveSeat();
    this.seat = seat;
    const player = this.players[seat];
    this.hq = player.hq;
    this.enemy = (
      this.players.find((p) => p !== player && p.alive) || this.players.find((p) => p !== player)
    ).hq;
    this.hq.bridgeRaised = this.bridgeRaised || false;
    for (const key of COMMANDER_FIELDS) this[key] = player[key];
    this.stats.ally = player.counters;
    const project = (o) => {
      o.team = o.seat == null ? "neutral" : o.seat === seat ? "ally" : "enemy";
      if (o.passengers) o.passengers.forEach(project);
    };
    this.structures.forEach(project);
    this.units.forEach(project);
  }
  forSeat(seat, fn) {
    const previous = this.seat;
    this.switchSeat(seat);
    try {
      return fn();
    } finally {
      this.saveSeat();
      this.switchSeat(previous);
    }
  }
  reportHit(u, t) {
    if (u.seat !== t.seat && this.players[t.seat])
      this.forSeat(t.seat, () => super.reportHit(u, t));
  }
  bridgeOrder(team = "ally") {
    const changed = super.bridgeOrder(team);
    if (changed) this.bridgeRaised = this.hq.bridgeRaised;
    return changed;
  }
  eliminate(seat) {
    const p = this.players[seat];
    if (!p?.alive) return;
    p.alive = false;
    p.hq.hp = 0;
    for (const o of [...this.units, ...this.facilities, ...this.sites])
      if (o.seat === seat) o.hp = -1;
    this.forSeat(seat, () => {
      this.removeDeadUnits("ally");
      this.removeDestroyedStructures("ally");
      this.updateSight();
    });
    this.nav?.rebuild();
    this.finished = this.players.filter((p) => p.alive).length <= 1;
  }
  // Each client runs these decisions on the same clock, in fixed seat order.
  // Orders use the active seat's sight, funds, production queues and pathfinder.
  botTurn(ai) {
    ai.nextDecision = this.time + 4;
    const own = this.units.filter(u => u.seat === this.seat && u.hp > 0 && !u.aboard);
    const base = this.facilities.filter(b => b.seat === this.seat && standing(b));
    const producer = type => base.find(b => b.type === type && b.built && !b.queue.length);
    const trucks = own.filter(u => u.type === "truck");
    const local = this.sites.filter(s => !TYPES[s.type].offshore && distance(s,this.hq) < 16 &&
      (!trucks.length || this.haulReachable(trucks[0],s)));
    const fields = local.filter(s => s.seat === this.seat);
    const well = local.find(s => s.type === "oil" && s.seat == null && this.spotted(s));
    if (well && !fields.some(s => s.type === "oil")) this.build(well,"oil");
    const mine = local.find(s => s.type === "metal" && s.seat == null && this.spotted(s));
    if (mine && trucks.length >= 2 && this.metal >= 220) this.build(mine,"metal");
    const working = fields.filter(s => s.built && s.hp > 0);
    for (const site of working) {
      if (trucks.some(u => u.job === site)) continue;
      const spare = trucks.find(u => !u.job || trucks.some(v => v !== u && v.job === u.job));
      if (spare) this.assign(spare,site);
    }
    const factory = producer("factory");
    if (factory && trucks.length < Math.max(1,fields.length)) this.train(factory,"truck");

    const rivals = this.players.filter(p => p.alive && p.hq !== this.hq)
      .sort((a,b) => distance(a.hq,this.hq) - distance(b.hq,this.hq));
    const rival = rivals[0];
    if (!rival) return;
    const acrossWater = this.nav && this.nav.groundRegion(this.nav.snap(this.hq)) !==
      this.nav.groundRegion(this.nav.snap(rival.hq));
    const priorities = acrossWater ? ["factory", "helipad", "barracks"] : ["factory", "barracks", "helipad"];
    const {building: specialty, battery} = factionFor(this.hq);
    if (ai.recruits >= 6) {
      priorities.push(specialty);
      if (battery) priorities.push(battery);
    }
    const missing = priorities.find(type => !base.some(b => b.type === type));
    if (missing && this.canBuy(missing)) {
      // Try the former production plots first, then spread out around the HQ.
      const offsets = { siegeBattery: [0, -8], [specialty]: [5, -8], factory: [-5, -4], barracks: [5, -4], helipad: [-5, 1] };
      const [x, y] = offsets[missing];
      let facility = this.build({x: this.hq.x + x, y: this.hq.y + y}, missing);
      for (let dy = -10; dy <= 10 && !facility; dy++)
        for (let dx = -10; dx <= 10 && !facility; dx++)
          facility = this.build({x: this.hq.x + dx, y: this.hq.y + dy}, missing);
    }
    let yard = base.find(b => b.type === "shipyard");
    if (acrossWater && !yard && this.operation.coastal && this.canBuy("shipyard") &&
        ai.yardSearchVersion !== this.nav.version) {
      for (let dy=-16; dy<=16 && !yard; dy++)
        for (let dx=-16; dx<=16 && !yard; dx++)
          yard = this.build({x:this.hq.x+dx,y:this.hq.y+dy},"shipyard");
      ai.yardSearchVersion = this.nav.version;
    }
    const plan = acrossWater
      ? ["helicopter", yard ? "patrolBoat" : "strikeJet", "helicopter", "rocketeer"]
      : ["gunner", "lightTank", "rocketeer", "helicopter"];
    const guild = this.hq.faction === "guild";
    if (guild && !acrossWater) {
      // Keep anti-air and salvage crews in the rotation even after a three-unit batch.
      plan.splice(0, plan.length, "infantry", "rocketeer", "lightTank", "aaTrooper",
        "arcRover", "gunner", "helicopter", "rocketeer", "tank");
    } else plan.push(...TYPES[specialty].produces);
    if (guild && this.oil > 180 && this.metal < 240) {
      const depot = base.find(b => b.type === "refinery" && b.built);
      if (depot) this.exchange(depot, "buyMetal");
    }
    const available = plan.filter(type => base.some(b => TYPES[b.type].produces?.includes(type)));
    const type = available.length && available[(ai.ordersPlaced || 0) % available.length];
    const building = type && base.find(b => b.built && !b.queue.length && TYPES[b.type].produces?.includes(type));
    const savingForProduction = missing && missing !== specialty && missing !== battery && !this.canBuy(missing);
    if (!savingForProduction && own.length < (guild ? 56 : 36) && building) {
      const batch = this.batchType(building) === type && this.trainBatch(building);
      if (batch || this.train(building,type)) {
        ai.recruits += batch ? 3 : 1;
        ai.ordersPlaced = (ai.ordersPlaced || 0) + 1;
      }
    }

    const threat = this.units.find(u => u.team === "enemy" && u.hp > 0 && this.spotted(u) && distance(u,this.hq) < 20);
    const ready = own.filter(u => TYPES[u.type].damage && !u.service && !u.returningToDeck && !u.engagement);
    if (threat) {
      const guards = ready.filter(u => distance(u,this.hq) < 28 && canEngage(u,threat) && u.order !== threat);
      if (guards.length) this.command(guards,threat,threat);
    }
    if (this.time < ai.nextAttack) return;
    ai.nextAttack = this.time + 15;
    // The starting camps are scouting destinations. Only visible enemies can be direct targets.
    const contact = this.structures.find(b => b.seat === rival.hq.seat && b.hp > 0 && this.spotted(b));
    const destination = contact || rival.hq;
    const squad = ready.filter(u => !u.goal && !u.order && (!threat || distance(u,this.hq) > 28) &&
      (!acrossWater || TYPES[u.type].naval || TYPES[u.type].altitude));
    if (guild) {
      ai.waveDeadline ??= this.time + 45;
      if (squad.length < (acrossWater ? 4 : 9) && this.time < ai.waveDeadline) return;
    }
    if (squad.length) {
      if (guild) ai.waveDeadline = this.time + 60;
      this.command(squad,destination,null,"attackMove");
    }
  }
  tick(dt) {
    if (this.finished) return;
    this.time += dt;
    for (const [seat, p] of this.players.entries())
      if (p.alive) this.forSeat(seat, () => {
        this.tickForces(dt, "ally");
        if (p.ai && p.hq.hp > 0 && this.time >= p.ai.nextDecision) this.botTurn(p.ai);
      });
    for (const [seat, p] of this.players.entries())
      if (p.alive)
        this.forSeat(seat, () => {
          this.removeDeadUnits("ally");
          this.removeDestroyedStructures("ally");
        });
    this.separateUnits();

    for (const [seat, p] of this.players.entries())
      if (p.alive && p.hq.hp <= 0) this.eliminate(seat);
    this.shots = this.shots.filter((s) => (s.life -= dt) > 0);
  }
  objective() {
    const alive = this.players.filter((p) => p.alive).length;
    return (
      (this.players[this.seat].alive ? "Destroy rival headquarters" : "HQ lost") +
      " · Commander " +
      (this.seat + 1) +
      " · " +
      alive +
      " HQs standing"
    );
  }
}
