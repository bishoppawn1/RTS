"use strict";
const ORIGINAL_MAP = { left: -40, right: 40, top: -56, bottom: 24, size: 80 };
const PREVIOUS_MAP = { left: -56, right: 56, top: -72, bottom: 40, size: 112 };
const CAMPAIGN_MAP = { left: -72, right: 72, top: -88, bottom: 56, size: 144 };
const MAP = { left: -112, right: 112, top: -128, bottom: 96, size: 224 };
const OUTER_DEPOSITS = [["metal", -49, -17], ["oil", -18, -63]];
function mapPoint(x, y) {
  return {
    x: bound(x, MAP.left + 0.5, MAP.right - 0.5),
    y: bound(y, MAP.top + 0.5, MAP.bottom - 0.5),
  };
}
function radarProjection(w, h) {
  const p = new Painter(
    null,
    Math.min((w - 8) / (MAP.size * 2 * 0.866), (h - 8) / (MAP.size * 2 * 0.45)),
    w / 2,
    h / 2,
  );
  p.cx = (MAP.left + MAP.right) / 2;
  p.cy = (MAP.top + MAP.bottom) / 2;
  return p;
}
const ROADS = [
  [
    [ORIGINAL_MAP.left, 2.7],
    [-5, 2.7],
    [-3, 3.25],
    [0.7, 3.25],
    [1.65, 2.34],
    [1.65, -5.15],
    [2.65, -6.65],
    [2.65, -15.2],
    [-6, -22],
    [-4, -30],
    [-3, -39],
    [-7, -45.2],
  ],
  [
    [1.65, 0.05],
    [3.45, 0.05],
    [4.95, 1.49],
    [7.3, 1.49],
    [8.5, 2.65],
    [ORIGINAL_MAP.right, 2.65],
  ],
  [
    [-1, 3.25],
    [-1, 13],
    [-2.6, 15.2],
    [-2.6, ORIGINAL_MAP.bottom],
  ],
];
function segmentDistance(x, y, a, b) {
  let dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = bound(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}
function river(y) {
  return 12.9 + Math.sin(y * 0.27) * 1.75 + Math.sin(y * 0.69) * 0.45;
}

const BRIDGE = { x: river(2.65), y: 2.65, halfWidth: 1.45, halfLength: 2.65 };
function shore(y) {
  return 3.6 + Math.sin(y * 0.25) * 0.83 + Math.sin(y * 0.58) * 0.36;
}
const PRESSURES = {
  relaxed: {
    name: "Build-up",
    raidStrength: 6,
    description: "The enemy gathers larger forces before attacking.",
  },
  standard: {
    name: "Standard",
    raidStrength: 4,
    description: "Expect a mix of small raids and larger assaults.",
  },
  veteran: {
    name: "Veteran",
    raidStrength: 3,
    description: "The enemy sets out with smaller forces and can attack sooner.",
  },
};
const OPERATIONS = {
  foothold: {
    name: "Foothold",
    number: "01",
    seed: 76049,
    roads: ROADS,
    brief: "Expand from the inland mine and destroy the northern outpost.",
    enemy: { x: -6, y: -44 },
    oil: { x: 5.9, y: 1.5 },
  },
  tidewater: {
    name: "Tidewater",
    number: "02",
    seed: 119813,
    coastal: true,
    eastShore: true,
    brief:
      "Build a shipyard in the bay. Escort coastal monitors up the bay to bombard the northern outpost.",
    enemy: { x: -1.2, y: -45.4 },
    oil: { x: -5.6, y: 6.1 },
    roads: [
      [
        [ORIGINAL_MAP.left, 2.7],
        [-5, 2.7],
        [-3, 3.25],
        [0.7, 3.25],
        [1.55, 2.34],
        [1.55, -5.15],
        [0.45, -7.1],
        [0.45, -14.7],
        [-1, -23],
        [0.8, -29],
        [-0.5, -39],
        [-7, -45.2],
      ],
      [
        [1.55, -0.45],
        [3.45, -0.45],
      ],
      ROADS[2],
    ],
  },
};
// Each front keeps the starting supply routes and has its own contested corridor.
function newFront(base, number, name, seed, brief, ground, bend, middleRoad, deposits) {
  const trunk = base.roads[0];
  return {
    ...base, number, name, seed, brief, ground, bend, deposits,
    roads: [
      [...trunk.filter(([, y]) => y >= -10), ...middleRoad, ...trunk.filter(([, y]) => y <= -39)],
      ...base.roads.slice(1),
    ],
  };
}
Object.assign(OPERATIONS, {
  switchback: newFront(OPERATIONS.foothold, "03", "Switchback", 38717,
    "Follow the western switchbacks to the metal field, or cut east for oil.", [165, 165, 132], -9,
    [[-9, -15], [-23, -18], [-21, -27], [-7, -31]], [["metal", -25, -21], ["oil", -3, -30]]),
  longreach: newFront(OPERATIONS.foothold, "04", "Long Reach", 81931,
    "Race up the eastern highway. Both forward deposits lie along its exposed approach.", [193, 178, 134], 11,
    [[8, -14], [14, -20], [12, -29], [1, -35]], [["metal", 10, -17], ["oil", 9, -28]]),
  narrows: newFront(OPERATIONS.tidewater, "05", "The Narrows", 51209,
    "Push armor along the peninsula or bring ships through the narrow central channel.", [156, 177, 146], 13,
    [[5, -16], [12, -23], [6, -31], [-1, -34]], [["metal", 3, -17], ["oil", 9, -24]]),
  saltmarsh: newFront(OPERATIONS.tidewater, "06", "Saltmarsh", 92681,
    "A deep inlet divides the front. Take the long shore road to secure the western oil field.", [152, 164, 128], -14,
    [[-10, -14], [-19, -21], [-20, -28], [-7, -34]], [["metal", -16, -17], ["oil", -23, -27]]),
});
// Extend the old road network into a western supply route and two outer flanks.
for (const op of Object.values(OPERATIONS)) {
  op.outerRoads = [
    [[ORIGINAL_MAP.left, 2.7], [-47, 2.7], [-48, -19], [-46, -39], [-27, -54], [-16, -63]],
    [[-2.6, ORIGINAL_MAP.bottom], [-2.6, 31], [-14, PREVIOUS_MAP.bottom]],
  ];
  if (!op.coastal) op.outerRoads.push([[ORIGINAL_MAP.right, 2.65], [PREVIOUS_MAP.right, 2.65]]);
  op.roads = [...op.roads, ...op.outerRoads];
}
// Western, northern and southern districts have separate roadheads and resources.
const districts = {
  foothold: [[-61,-10], [-30,-78], [-17,47]],
  tidewater: [[-62,-34], [-3,-79], [-5,48]],
  switchback: [[-65,-25], [-48,-77], [-32,45]],
  longreach: [[-61,12], [-11,-80], [53,48]],
  narrows: [[-63,-51], [-12,-77], [-22,48]],
  saltmarsh: [[-65,20], [-31,-80], [-7,46]],
};
for (const [id, op] of Object.entries(OPERATIONS)) {
  op.frontier = [];
  op.frontierRoads = districts[id].map(([x, y], i) => {
    op.frontier.push(["metal", x - 3, y + 2], ["oil", x + 2, y - 3]);
    const start = [[-47, 2.7], [-16, -63], [-14, 40]][i];
    // Long Reach's southern road starts across the bridge, on the eastern bank.
    const origin = x > 20 ? [56, 2.65] : start;
    return [origin, [(origin[0] + x) / 2, y + (i === 1 ? 6 : -5)], [x, y]];
  });
  op.roads.push(...op.frontierRoads);
}
// Keep previous terrain available to matches saved before the new coastlines.
const PREVIOUS_OPERATIONS = { ...OPERATIONS };
const enemyCamps = {
  foothold: [-25, CAMPAIGN_MAP.top + 10],
  tidewater: [-1.2, CAMPAIGN_MAP.top + 18],
  switchback: [-43, CAMPAIGN_MAP.top + 11],
  longreach: [37, CAMPAIGN_MAP.top + 13],
  narrows: [-2, CAMPAIGN_MAP.top + 13],
  saltmarsh: [-4, CAMPAIGN_MAP.top + 11],
};
for (const [id, [x, y]] of Object.entries(enemyCamps)) {
  const old = OPERATIONS[id];
  const shift = { x: x - old.enemy.x, y: y - old.enemy.y };
  const access = [
    [old.enemy.x, old.enemy.y],
    [x + 3, y + 6],
    [x + 3, y + 2],
  ];
  OPERATIONS[id] = {
    ...old,
    shift,
    enemy: { x, y },
    roads: [...old.roads, access],
  };
}
OPERATIONS.switchback.ridges = [
  [
    [-18, 6],
    [-12, 2],
  ],
  [
    [-9, -12],
    [-17, -19],
  ],
  [
    [-23, -28],
    [-33, -34],
  ],
  [
    [-7, -32],
    [4, -43],
  ],
  [
    [-37, -48],
    [-45, -57],
  ],
];
Object.assign(OPERATIONS.longreach, {
  lakes: [
    [-15, -26, 8, 5],
    [26, -34, 12, 6],
    [-29, 16, 6, 10],
  ],
  brief:
    "Cross dry open country between three lakes. The eastern highway leads to the far plateau.",
});
Object.assign(OPERATIONS.saltmarsh, {
  islands: [
    [13, -24, 7, 6],
    [16, 5, 5, 8],
    [20, -44, 4, 7],
  ],
  deposits: [
    ...OPERATIONS.saltmarsh.deposits,
    ["metal", 13, -24],
    ["oil", 16, 5],
  ],
});
const islandEnemy = { x: 32, y: CAMPAIGN_MAP.top + 12 };
OPERATIONS.brokenIsles = {
  name: "Broken Isles",
  number: "07",
  seed: 41237,
  coastal: true,
  eastShore: true,
  ocean: true,
  brief:
    "Establish island refineries. Ferry armor across open sea to the enemy's home island.",
  ground: [172, 185, 141],
  enemy: islandEnemy,
  shift: { x: islandEnemy.x + 1.2, y: islandEnemy.y + 45.4 },
  oil: { x: -5.6, y: 6.1 },
  frontier: [],
  frontierRoads: [],
  outerRoads: [],
  islands: [
    [-5, -1, 14.5, 14],
    [19, -12, 9, 7],
    [8, -34, 10, 8],
    [-29, 17, 11, 8],
    [-32, -40, 12, 9],
    [islandEnemy.x - 5, islandEnemy.y - 1, 10.5, 11],
  ],
  deposits: [
    ["metal", 18, -13],
    ["oil", 22, -10],
    ["oil", 8, -34],
    ["metal", -29, 17],
    ["metal", -32, -40],
  ],
  roads: [
    [
      [-10, 2.7],
      [1.65, 2.7],
      [1.65, -5.15],
    ],
    [
      [15, -11],
      [22, -11],
    ],
    [
      [islandEnemy.x - 9, islandEnemy.y + 3],
      [islandEnemy.x + 4, islandEnemy.y + 3],
    ],
  ],
};
// Additional metal/oil pairs near each camp and along two shorter expansion routes.
const nearbyFields = {
  foothold: [[-13, 0], [-16, -10], [-37, -73], [-37, -82], [-24, -13], [-25, -21], [-16, -44], [-19, -51]],
  tidewater: [[-13, 0], [-16, -10], [-11, -64], [-16, -76], [-24, -13], [-25, -21], [-16, -44], [-19, -51]],
  switchback: [[-13, 0], [-16, -10], [-55, -72], [-55, -81], [-24, -13], [-30, -21], [-16, -44], [-19, -51]],
  longreach: [[-13, 0], [-16, -10], [27, -71], [25, -79], [-24, -13], [-25, -21], [-16, -44], [-19, -51]],
  narrows: [[-13, 0], [-16, -10], [-12, -69], [-17, -81], [-24, -13], [-25, -21], [-16, -44], [-19, -51]],
  saltmarsh: [[-13, 0], [-16, -10], [-14, -71], [-19, -83], [-24, -13], [-25, -21], [-16, -44], [-19, -51]],
  brokenIsles: [[-13, 1], [-12, 7], [28, -83], [25, -71], [4, -31], [8, -39], [-34, 17], [-31, -35]],
};
// Survey open water near each approach and farther along the shipping lanes.
function offshoreFields(op) {
  if (!op.coastal) return [];
  if (op.port?.eastHouse) return [];
  if (op.port && !op.enemySpare) return [["offshoreMetal",16,-37],["offshoreOil",17,-54]];
  const fields = [];
  const survey = op.enemySpare ? [
    [op.ocean ? 15 : 12, 8], [op.ocean ? 14 : 16, -10],
    [op.ocean ? 42 : (op.enemy.x / 2), -53], [op.ocean ? 49 : (op.enemy.x / 2), -66],
    [op.enemy.x + (op.ocean ? 9 : -14), op.enemy.y + 9],
    [op.enemy.x + (op.ocean ? 10 : -18), op.enemy.y - 5],
  ] : null;
  for (const [i, y] of (survey ? survey.map(p=>p[1]) : [8, -10, -30, -52, -73, 32]).entries()) {
    const [west, east] = waterBanks(y, op);
    const anchor = survey ? survey[i][0] : op.ocean ? [16, 10, -10, 23, 6, -26][i]
      : west + Math.min((east - west) * (i % 2 ? 0.64 : 0.36), 18);
    let best = null, nearest = Infinity;
    for (let dy = -12; dy <= 12; dy++)
      for (let dx = -20; dx <= 20; dx++) {
        const x = Math.round(anchor) + dx, row = y + dy;
        const d = dx * dx + dy * dy;
        if (d >= nearest || !inWater(x, row, op, 4) ||
            !inWater(x + 3, row, op, 1) ||
            fields.some(([, fx, fy]) => Math.hypot(x - fx, row - fy) < 9)) continue;
        nearest = d;
        best = [i % 2 ? "offshoreOil" : "offshoreMetal", x, row];
      }
    if (best) fields.push(best);
  }
  return fields;
}
function shorelineScale(angle, cx, cy) {
  return 1 + 0.07 * Math.sin(3 * angle + cx) + 0.045 * Math.cos(5 * angle + cy);
}
function insideOval(x, y, [cx, cy, rx, ry], expand = 0) {
  const dx = (x - cx) / (rx + expand),
    dy = (y - cy) / (ry + expand);
  const square = dx * dx + dy * dy;
  if (square < 0.78) return true;
  if (square > 1.25) return false;
  return square <= shorelineScale(Math.atan2(dy, dx), cx, cy) ** 2;
}
function islandRegion(point, op) {
  if (!op.islands) return op.oppositeShore ? riverSide(point, op) : 0;
  const island = op.islands.findIndex((shape) =>
    insideOval(point.x, point.y, shape),
  );
  if (island !== -1) return island + 1;
  return point.x < waterBanks(point.y, op)[0] ? -1 : -2;
}
// Cross-sections describe the west and east shores at each latitude.
function coastalSection(y, sections) {
  let i = 1;
  while (i < sections.length - 1 && y > sections[i][0]) i++;
  const a = sections[i - 1], b = sections[i];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  const blend = t * t * (3 - 2 * t);
  return [a[1] + (b[1] - a[1]) * blend, a[2] + (b[2] - a[2]) * blend];
}
function waterBanks(y, operation) {
  if (operation.port) return coastalSection(y, operation.coastline);
  if (operation.coastline) {
    const [west, east] = coastalSection(y, operation.coastline);
    return [west + shore(y) - 3.6, operation.eastShore ? east + Math.sin(y * 0.24) * 0.65 : MAP.right + 10];
  }
  if (operation.ocean || operation.lakes) return [MAP.left-10,MAP.right+10];
  // Blend into the original waterways around both bases and the inland bridge.
  const bend = operation.bend && y < -8 && y > -38
    ? operation.bend * Math.sin(Math.PI * (-y - 8) / 30) ** 2 : 0;
  const beyond = Math.max(PREVIOUS_MAP.top - y, y - PREVIOUS_MAP.bottom, 0);
  const widening = Math.min(1, beyond / 10) ** 2;
  if (operation.coastal)
    return [
      shore(y) + bend,
      operation.eastShore
        ? 29 + 1.5 * Math.sin(y * 0.15) + 0.7 * Math.cos(y * 0.32) +
          widening * (operation.bend || 7)
        : MAP.right + 10,
    ];
  const center = river(y) + bend;
  const width = 1.52 + widening * (operation.bend < 0 ? 2 : 4);
  return [center - width, center + width];
}
function riverSide(point, operation) {
  if (operation.lakes || operation.mesas) return 0;
  const [west, east] = waterBanks(point.y, operation);
  return point.x < west ? -1 : point.x > east ? 1 : 0;
}
function inWater(x, y, operation, inset = 0) {
  if (operation.mesas || (operation.port && y >= operation.port.harborEnd)) return false;
  const [left, right] = waterBanks(y, operation);
  if (operation.lakes) return operation.lakes.some(shape=>insideOval(x,y,shape,-inset));
  return x >= left + inset && x <= right - inset &&
    !operation.islands?.some(shape=>insideOval(x,y,shape,inset));
}
function waterTile(col, row, operation) {
  if (
    !Number.isInteger(col) ||
    !Number.isInteger(row) ||
    col < MAP.left ||
    col >= MAP.right ||
    row < MAP.top ||
    row >= MAP.bottom
  )
    return false;
  // Check both sides along the entire tile. The inset covers shoreline curvature between samples.
  for (let i = 0; i <= 4; i++) {
    for (const x of [col,col+0.5,col+1])
      if (!inWater(x,row+i/4,operation,0.06)) return false;
  }
  return true;
}
function waterOutline(operation, inset = 0) {
  const left = [],
    right = [];
  const end = operation.port?.harborEnd ?? MAP.bottom + 10;
  for (let y = MAP.top - 10; y <= end; y += 0.34) {
    const [a, b] = waterBanks(y, operation);
    if (operation.port && b-a <= 2*inset) break;
    left.push([a + inset, y]);
    right.push([b - inset, y]);
  }
  return left.concat(right.reverse());
}

// Roads end at the beach. Keep intact roads unchanged for the scenery generator.
function trimTerrainRoads(op) {
  return op.roads.flatMap(path => {
    const stretches = [];
    let run = [], crossedWater = false;
    for (let i=1; i<path.length; i++) {
      const [ax,ay]=path[i-1], [bx,by]=path[i];
      const count=Math.ceil(Math.hypot(bx-ax,by-ay)*2);
      for (let j=i===1 ? 0 : 1; j<=count; j++) {
        const x=ax+(bx-ax)*j/count, y=ay+(by-ay)*j/count;
        if (inWater(x,y,op,-0.35) || onMesa(x, y, op)) {
          crossedWater=true;
          if (run.length>1) stretches.push(run);
          run=[];
        } else {
          if (run.length>1 && j>1) run.pop();
          run.push([x,y]);
        }
      }
    }
    if (run.length>1) stretches.push(run);
    return crossedWater ? stretches : [path];
  });
}

for (const op of Object.values(OPERATIONS)) {
  if (op.lakes || op.islands) op.roads = trimTerrainRoads(op);
}

// Layouts 2 and 3 share their original shorelines. Keep them for existing saves.
const EARLIER_FRONTS = { ...OPERATIONS };
OPERATIONS.tidewater = {
  ...EARLIER_FRONTS.tidewater,
  brief: "Launch from the western beach. A narrow eastern cape shelters the bay from the open sea.",
  ground: [182, 186, 148], overviewLand: "#626f51", overviewWater: "#5b969f", deepWater: "#558d9a",
  coastline: [
    [-98, 4, 94], [-70, 3.6, 84], [-46, 3.6, 67], [-27, 3.6, 56],
    [-8, 3.6, 30], [5, 3.6, 39], [24, 2.5, 76], [66, 3.6, 95],
  ],
};
OPERATIONS.narrows = {
  ...EARLIER_FRONTS.narrows,
  brief: "Hold the headlands between two sea basins. Both fleets must pass through one narrow throat.",
  groves: [[-4, 9, 3], [-18, 0, 4], [-12, -19, 5], [12, -23, 3],
    [6, -31, 4], [35, -19, 4], [-22, -47, 5], [-6, -58, 3]],
  ground: [156, 167, 158], overviewLand: "#53645e", overviewWater: "#567f9c", deepWater: "#587e95",
  coastline: [
    [-98, 1, 44], [-75, 4, 50], [-54, -5, 59], [-38, 0, 47],
    [-22, 21, 32], [-15, 18, 31], [0, 4, 49], [25, -2, 60], [66, -9, 52],
  ],
};
OPERATIONS.saltmarsh = {
  ...EARLIER_FRONTS.saltmarsh,
  brief: "Ferry haulers to the marsh islands. Long tidal bars split the sound into parallel channels.",
  ground: [147, 164, 112], overviewLand: "#677047", overviewWater: "#609083", deepWater: "#61877d",
  reeds: true,
  groves: [[-6, 8, 2], [-14, 3, 3], [-11, -14, 3], [-18, -30, 4],
    [12, -23, 2], [36, -48, 3], [31, 16, 3], [15, 4, 2], [-16, -51, 4]],
  coastline: [
    [-98, 3, 71], [-76, 3.6, 63], [-53, -3, 58], [-28, -6, 64],
    [-12, 3.8, 59], [3, 4, 60], [20, 2, 68], [45, -1, 57], [66, 1, 51],
  ],
  islands: [
    [13,-24,7,8], [16,5,5,9], [20,-44,4,7],
    [36,-50,6,26], [47,-10,8,13], [31,15,6,17], [14,38,6,9], [20,-77,5,7],
  ],
};
OPERATIONS.switchback = {
  ...EARLIER_FRONTS.switchback,
  brief: "Move armor through the gaps in the red mesas. The western pass leads to metal and the inner pass to oil.",
  ground: [189, 151, 111], overviewLand: "#876c50",
  // Convex footprints form solid cliff walls with navigable gaps between them.
  mesas: [
    [[4,-8],[12,-16],[29,-25],[40,-23],[34,-15],[15,-5],[7,-4]],
    [[-37,7],[-28,-4],[-16,-9],[-18,-3],[-29,9],[-38,12]],
    [[-39,-23],[-34,-30],[-13,-41],[-8,-40],[-12,-34],[-32,-23]],
    [[-4,-39],[8,-49],[32,-57],[41,-56],[33,-49],[7,-38],[-5,-35]],
    [[-60,-29],[-48,-41],[-27,-55],[-22,-55],[-27,-49],[-52,-30]],
    [[-57,-56],[-41,-65],[-25,-69],[-19,-68],[-29,-61],[-51,-53]],
    [[10,14],[25,4],[45,-2],[53,0],[42,8],[21,17],[10,19]],
  ],
};
for (const id of ["tidewater", "switchback", "narrows", "saltmarsh"]) {
  const op = OPERATIONS[id];
  op.roads = trimTerrainRoads(op);
}
function onMesa(x, y, operation) {
  return !!operation.mesas?.some(polygon =>
    polygon.every(([ax, ay], i) => {
      const [bx, by] = polygon[(i + 1) % polygon.length];
      return (bx - ax) * (y - ay) >= (by - ay) * (x - ax);
    }),
  );
}

// Keep the original western camps when resuming a layout-four match.
const WESTERN_CAMPS = { ...OPERATIONS };
for (const [id, x, y, northernCoast, beach, brief] of [
  ["tidewater", 49, -59, [[-98,4,58],[-68,3.6,45],[-54,3.6,45],[-46,3.6,60]], [40,-8],
    "Cross the open bay to the eastern cape. Coastal monitors can bombard the enemy HQ from the water."],
  ["narrows", 49, -67, [[-98,1,48],[-75,4,45],[-61,0,45],[-54,-5,59]], [39,-22],
    "Sail through the central strait to reach the enemy on the northeast shore. Land armor on the eastern headland."],
  ["saltmarsh", 55, -70, [[-98,3,57],[-76,3.6,51],[-64,1,51],[-53,-3,58]], [64,-10],
    "Escort landing ships between the tidal bars. The enemy holds the far shore beyond the marsh islands."],
]) {
  const old = WESTERN_CAMPS[id];
  const farFields = [[x + 8, y + 8], [x + 11, y - 9], [beach[0], beach[1]], [beach[0] + 4, beach[1] + 5]];
  const op = {
    ...old, oppositeShore: true, enemy: {x, y}, shift: {x: x + 1.2, y: y + 45.4}, brief,
    coastline: [...northernCoast, ...old.coastline.filter(([row]) => row > northernCoast.at(-1)[0])],
    nearbyFields: nearbyFields[id].map((p, i) => farFields[i - 2] || p),
    roads: [...old.roads, [[x + 3, y + 2], [x + 8, y + 4], [x + 12, y + 11]]],
  };
  if (id === "saltmarsh") {
    // Leave a deep-water passage around the central bar and the starting shipyard.
    op.islands = old.islands.map(([cx, cy, rx, ry]) =>
      [cx, cy, cx === 16 || cx === 36 ? rx - 2 : rx, cy === -50 ? ry - 4 : ry]);
  }
  op.roads = trimTerrainRoads(op);
  OPERATIONS[id] = op;
}

// Move the spare starting deposits off the construction plots in fresh matches.
const expansionFields = {
  foothold: [[-19, 7], [-20, -6]],
  tidewater: [[-19, 7], [-26, -4]],
  narrows: [[-19, 7], [-20, -6]],
  saltmarsh: [[-19, 7], [-20, -6]],
  switchback: [[-18, 12], [-22, -13]],
  longreach: [[-18, 7], [-20, -6]],
  brokenIsles: [[-25, 19], [5, -34]],
};

// Earlier matches retain their island shapes and resource sites on the expanded grid.
const COMPACT_FRONTS = { ...OPERATIONS };
for (const [id, old] of Object.entries(COMPACT_FRONTS)) {
  const op = {...old};
  if (id === "brokenIsles") {
    op.islands = [
      [-16,1,25,23], [34,-19,17,13], [-12,-44,18,15], [-57,37,22,17],
      [-66,-57,24,20], [17,-86,21,23], [80,48,21,17], [84,-100,19,16],
    ];
    // Move neutral deposits and their roads together with their home islands.
    const relocate = ([x,y]) => {
      const i = old.islands.findIndex(shape => insideOval(x,y,shape));
      if (i <= 0 || i === 5) return [x,y];
      return [x + op.islands[i][0] - old.islands[i][0], y + op.islands[i][1] - old.islands[i][1]];
    };
    op.deposits = old.deposits.map(([type,x,y]) => [type,...relocate([x,y])]);
    op.nearbyFields = nearbyFields[id].map(relocate);
    op.nearbyFields[2] = [11,-86];
    op.spareFields = expansionFields[id].map(relocate);
    op.roads = old.roads.map(road => road.map(relocate));
    op.frontier = [["metal",76,48],["oil",85,50],["metal",81,-103],["oil",89,-97]];
  } else {
    if (id === "saltmarsh") {
      op.islands = [[18,-25,12,13],[24,7,9,14],[22,-51,7,11],[49,-36,9,24],
        [72,-7,13,20],[47,28,10,24],[17,65,11,16],[18,-96,9,13]];
      op.coastline = old.coastline.map(([y,west,east]) => [y,west,y >= -53 ? east + 30 : east]);
      op.deposits = old.deposits.map(([type,x,y]) =>
        x === 13 && y === -24 ? [type,18,-25] : x === 16 && y === 5 ? [type,24,7] : [type,x,y]);
      op.nearbyFields = old.nearbyFields.map(([x,y], i) => [i === 4 || i === 5 ? x + 30 : x,y]);
    }
    const roads = [
      [old.frontierRoads[0].at(-1), [-80,-38], [-97,-55]],
      [old.frontierRoads[2].at(-1), [-38,61], [-45,79]],
    ];
    op.frontier = [...old.frontier, ["metal",-100,-53],["oil",-94,-59],["metal",-49,81],["oil",-42,75]];
    const extensions = trimTerrainRoads({...op, roads});
    op.frontierRoads = [...old.frontierRoads, ...extensions];
    op.roads = [...old.roads, ...extensions];
  }
  OPERATIONS[id] = op;
}

// Specialist missions use the established terrain families with their own scenery and objectives.
function addMission(id, family, number, name, seed, brief, locations, settings = {}) {
  const terrain = OPERATIONS[family];
  OPERATIONS[id] = {
    ...terrain,
    name,
    number,
    seed,
    brief,
    scenario: id,
    spareFields: terrain.spareFields || expansionFields[family],
    nearbyFields: terrain.nearbyFields || nearbyFields[family],
    locations: locations.map(([x, y]) => ({ x, y })),
    ...settings,
  };
}
addMission(
  "fieldSchool",
  "longreach",
  "08",
  "Field School",
  14067,
  "A guided field exercise. Move a tank, build a vehicle factory, train a hauler, deliver oil, train infantry and practice an attack. Take as long as you need.",
  [
    [-6, 6],
    [-13, 12],
  ],
  {
    lakes: [
      [19, -18, 6, 9],
      [-24, 24, 7, 4],
    ],
  },
);
addMission(
  "relayWatch",
  "foothold",
  "09",
  "Relay Watch",
  39442,
  "Take the western relay with ground troops. Repel counterattacks from the north and west and hold the signal clear for 45 uninterrupted seconds.",
  [[-22, -16]],
  { enemyEconomy: true, relayApproaches: [{ x: -24, y: -31 }, { x: -38, y: -19 }] },
);
addMission(
  "oilRun",
  "switchback",
  "10",
  "Oil Run",
  74834,
  "Deliver 650 oil before the six-minute evacuation deadline. Spending delivered oil still counts toward the contract.",
  [],
  { enemyEconomy: true },
);
addMission(
  "safePassage",
  "longreach",
  "11",
  "Safe Passage",
  39821,
  "Escort at least two of three marked supply trucks to the western roadhead. Enemy pickets cover the direct approach.",
  [
    [-39, 12],
    [-18, 8],
    [-29, 15],
  ],
  {
    lakes: [
      [-21, 15, 6, 3],
      [10, -29, 8, 7],
    ],
  },
);
const originalConvoy = OPERATIONS.safePassage;
// Westbound cross-sections give the road one entrance. The closed western
// end prevents a convoy from driving around the outside of the canyon.
const canyonSections = [
  [-13, 2, 17], [-22, 5, 13], [-35, 9, 16], [-46, 10, 17],
  [-55, 3, 27], [-68, 1, 35], [-78, 9, 32], [-86, 16, 23],
  [-94, 12, 29], [-104, 11, 32],
];
const canyonWalls = [[[-108,-9],[-104,-9],[-104,42],[-108,42]]];
for (let i = 1; i < canyonSections.length; i++) {
  const [east, eLow, eHigh] = canyonSections[i - 1], [west, wLow, wHigh] = canyonSections[i];
  canyonWalls.push([[west,-9],[east,-9],[east,eLow],[west,wLow]],
    [[west,wHigh],[east,eHigh],[east,42],[west,42]]);
}
const convoyRoad = [[-6,4], ...canyonSections.slice(0,-1).map(([x, low, high]) => [x,(low+high)/2]), [-99,22]];
OPERATIONS.safePassage = {
  ...originalConvoy, canyon: true, lakes: undefined, mesas: canyonWalls,
  ground: [188,157,120], overviewLand: "#917757",
  brief: "Escort two supply trucks through Copper Narrows, across the open basin and through the western gate. Clear each position before bringing the trucks forward.",
  locations: [[-99,22],[-27,11],[-44,14],[-63,13],[-71,23],[-85,20],[-96,22]].map(([x,y])=>({x,y})),
};
OPERATIONS.safePassage.roads = [...trimTerrainRoads({...OPERATIONS.safePassage, roads: originalConvoy.roads}), convoyRoad];
addMission(
  "breakwater",
  "tidewater",
  "12",
  "Breakwater",
  53174,
  "Lead a coastal monitor and two patrol boats across the inlet. Silence three marked batteries on the enemy’s eastern shore while their patrol boats defend the channel.",
  [
    [37.5, -13],
    [57.5, -29],
    [61.5, -42],
  ],
  { fixedForces: true },
);
addMission(
  "coldStart",
  "longreach",
  "13",
  "Cold Start",
  68125,
  "Recover three damaged tanks from the maintenance yard. Use the factory outpost and its repair metal to restore all three tanks, then lead the column against the enemy outpost.",
  [
    [-13, 7],
    [-16, 6],
    [-14, 10],
  ],
  {
    fixedForces: true,
    lakes: [
      [-23, -7, 5, 8],
      [19, 12, 7, 4],
    ],
  },
);
addMission(
  "airBridge",
  "brokenIsles",
  "14",
  "Air Bridge",
  72375,
  "Six riflemen are cut off on an island. Fly at least four home and unload them at the marked landing zone within four minutes. A patrol reaches their sector after 90 seconds.",
  [
    [34, -19],
    [-5, 6],
  ],
);
addMission(
  "lastLight",
  "longreach",
  "15",
  "Last Light",
  83563,
  "Endless horde. Fortify HQ before first contact. Watch for air cover and attacks from two directions. A boss leads every fifth wave.",
  [
    [-25, -14],
    [23, -12],
    [-10, 27],
  ],
  {
    lakes: [
      [-14, -15, 5, 5],
      [17, 15, 4, 7],
    ],
  },
);

const harborRingRoad = [[2,-8],[2,8],[4,18],[9,22],[25,22],[32,16],[32,-8]];
OPERATIONS.portMeridian = {
  number: "16", name: "Port Meridian", seed: 46213, coastal: true, eastShore: true,
  brief: "Hold the bridge house with infantry. Lower the span for a shortcut to the oil district, or raise it to sail your destroyer into the harbor.",
  ground: [156,162,146], overviewLand: "#56645c", deepWater: "#547e8b",
  enemy: {x:40,y:-65}, shift: {x:41.2,y:-19.6}, oil: {x:-6,y:6},
  spareFields: [[-17,9],[-21,-6]],
  nearbyFields: [[-12,1],[-15,-11],[49,-57],[49,-74],[34,-9],[30,2],[-24,-38],[-30,-45]],
  deposits: [["metal",37,12],["oil",34,5]],
  frontier: [["metal",-67,-54],["oil",-60,-48],["metal",64,40],["oil",72,35]],
  coastline: [[-138,0,32],[-65,7,27],[-22,5,28],[-10,8,24],[-6,8,24],[0,6,27],[8,8,25],[14,12,22],[18,17,17]],
  roads: [harborRingRoad, [[-18,-8],[7,-8]], [[25,-8],[32,-8],[36,-30],[40,-60]],
    [[-6,3],[2,3]], [[32,12],[39,12]]],
  frontierRoads: [], outerRoads: [],
  port: {
    harborEnd:18, deck:{x:16,y:-8,w:18,d:4}, house:{x:4,y:-10.5},
    ring: harborRingRoad, beach:{x:27.7,y:0}, oilDistrict:{x:30,y:2},
    warehouses:[{x:-5,y:-14,w:6,d:3},{x:2,y:-14,w:6,d:3},
      {x:-5,y:-19,w:6,d:5},{x:2,y:-19,w:6,d:5}],
    alleys:[{x:-1.5,y:-17,w:1.1,d:10},{x:-1.5,y:-16,w:13,d:1.1}],
  },
};
function insidePortRect(x, y, rect, pad = 0) {
  return Math.abs(x - rect.x) < rect.w / 2 + pad && Math.abs(y - rect.y) < rect.d / 2 + pad;
}
function portRightOfWay(x, y, port) {
  return insidePortRect(x,y,port.deck,1) || Math.hypot(x-port.house.x,y-port.house.y)<2.8 ||
    port.warehouses.some(r => insidePortRect(x,y,r,1.2)) ||
    (port.eastHouse && Math.hypot(x-port.eastHouse.x,y-port.eastHouse.y)<2.8) ||
    (port.beach && Math.hypot(x-port.beach.x,y-port.beach.y)<2) ||
    port.ring?.some((end,i) => i && segmentDistance(x,y,port.ring[i-1],end)<2);
}

// Keep the previous camps and resource surveys available to existing checkpoints.
const ORIGINAL_SKIRMISHES = { ...OPERATIONS };
const distantCamps = {
  foothold: [-69,-106], switchback: [-78,-103], longreach: [69,-107],
  tidewater: [67,-111], narrows: [69,-109], saltmarsh: [68,-111],
  brokenIsles: [89,-99], portMeridian: [46,-117],
};
// Metal/oil districts alternate between the two approaches, followed by the midfield sites.
const surveyDistricts = {
  foothold: [[-18,-21],[-57,-88],[-14,1],[-85,-104],[-39,16],[-31,-122],[-61,-10],[-9,-95],[-52,46],[-1,-101],[-37,-55]],
  switchback: [[-22,-18],[-62,-88],[-15,15],[-92,-103],[-40,19],[-40,-119],[-58,2],[-20,-100],[-73,22],[-10,-90],[-62,-38]],
  longreach: [[10,-17],[57,-89],[-15,15],[85,-106],[-44,11],[30,-118],[52,7],[17,-108],[62,35],[16,-80],[32,-54]],
  tidewater: [[-18,-21],[75,-91],[-15,15],[83,-116],[-39,12],[98,-88],[-51,-18],[98,-66],[-64,27],[99,-50],[-7,-80]],
  narrows: [[-18,-21],[77,-89],[-15,15],[85,-114],[-34,20],[101,-86],[-52,-15],[98,-62],[-63,27],[100,-48],[-7,-80]],
  saltmarsh: [[-18,-21],[76,-91],[-15,15],[84,-116],[-38,15],[99,-85],[-54,-16],[97,-63],[-66,23],[104,-52],[18,-25],[18,-96]],
  brokenIsles: [[-12,6],[74,-97],[-13,-10],[73,-110],[33,-19],[36,-97],[-12,-44],[2,-107],[-57,37],[81,-30],[30,-59]],
  portMeridian: [[-15,15],[53,-118],[-17,-21],[53,-97],[-40,15],[77,-104],[34,-9],[68,-83],[-5,-71]],
};
for (const [id, [x,y]] of Object.entries(distantCamps)) {
  const old = OPERATIONS[id];
  const op = {...old, enemy:{x,y}, shift:{x:old.shift.x+x-old.enemy.x,y:old.shift.y+y-old.enemy.y}};
  if (op.oppositeShore) {
    op.coastline = [[-130,3,x-4],[-100,3,x-4],...old.coastline];
  }
  if (op.ocean) {
    op.islands = [...old.islands.slice(0,4), [33,-60,17,12], [74,-109,22,23],
      [36,-97,13,13], [81,-30,19,16], [2,-107,15,16]];
    op.spareFields = [[-21,9],[-19,-11]];
  }
  op.enemySpare = op.ocean ? [[69,-94],[68,-108]] :
    [[x + (op.coastal ? 20 : -19), y+7], [x + (op.coastal ? 20 : -19),y-6]];
  const districts = surveyDistricts[id];
  const deposits = districts.flatMap(([cx,cy]) => [["metal",cx,cy],["oil",cx+4,cy+4]]);
  op.deposits = deposits.slice(0,8);
  op.frontier = deposits.slice(8);
  op.nearbyFields = [];
  op.roads = [...old.roads,...trimTerrainRoads({...op, roads:[[[old.enemy.x,old.enemy.y],[x+3,y+6],[x+3,y+2]]]})];
  OPERATIONS[id] = op;
}

// The closed harbor and its ring road belong to existing checkpoints.
const originalPortMeridian = OPERATIONS.portMeridian;
const riverbankPortMeridian = {
  ...ORIGINAL_SKIRMISHES.portMeridian, seed: 46214, home: {x:-88,y:-16}, enemy: {x:88,y:-16},
  shift: {x:89.2,y:29.4}, oil: {x:-84,y:-23}, spareFields: [], nearbyFields: [],
  brief: "Start on opposite shores with a working mine and refinery. Contest the central oil district and crew the only drawbridge with infantry.",
  coastline: [[-138,-16,11],[-78,-10,13],[-34,-7,9],[-20,-6,6],[-12,-6,6],
    [6,-9,8],[45,-14,10],[106,-8,15]],
  deposits: [["metal",-45,-21],["metal",45,-21],
    ...[-1,1].flatMap(side => [[12,-22],[19,-12],[13,-4],[25,-24]].map(([x,y]) => ["oil",side*x,y]))],
  frontier: [], roads: [[[-85,-13],[-58,-15],[-34,-16],[-7,-16]],[[7,-16],[34,-16],[58,-15],[85,-13]]],
  port: {
    deck:{x:0,y:-16,w:16,d:4}, house:{x:-9.5,y:-19.5}, eastHouse:{x:9.5,y:-19.5},
    warehouses:[{x:-31,y:-26,w:6,d:3},{x:31,y:-26,w:6,d:3}], alleys:[],
  },
};

// Both drawspans share one control and one road across the oil island.
OPERATIONS.portMeridian = {
  ...riverbankPortMeridian,
  brief: "Eight oil fields share one island. Secure the bridge to move troops and haulers between either bank and the island.",
  islands: [[0,-16,15,15]],
  coastline: [[-138,-16,11],[-68,-12,14],[-49,-20,20],[-32,-28,28],
    [-21,-30,30],[-11,-30,30],[0,-28,28],[17,-19,19],[37,-12,14],[106,-8,15]],
  deposits: [["metal",-45,-21],["metal",45,-21],
    ...[-1,1].flatMap(side => [[4,-26],[9,-21],[9,-11],[4,-6]].map(([x,y]) => ["oil",side*x,y]))],
  roads: [[[-85,-13],[-58,-15],[-38,-16],[-31,-16]], [[-12,-16],[12,-16]],
    [[31,-16],[38,-16],[58,-15],[85,-13]]],
  port: {
    deck:{x:0,y:-16,w:62,d:4},
    spans:[{x:-21,y:-16,w:20,d:4}, {x:21,y:-16,w:20,d:4}],
    house:{x:-32,y:-19.5}, eastHouse:{x:32,y:-19.5},
    warehouses:[{x:-39,y:-26,w:6,d:3},{x:39,y:-26,w:6,d:3}], alleys:[],
  },
};
function bridgeSpans(port) {
  return port.spans || [port.deck];
}

// Expansion fields for fresh economy maps, away from the starting construction plots.
const expansionDistricts = {
  foothold: [[-31,24],[-68,-72],[-63,8],[-18,-104],[-43,-28],[-32,-78]],
  switchback: [[-46,27],[-97,-72],[-72,12],[-20,-111],[-50,-18],[-52,-86]],
  longreach: [[22,27],[72,-70],[-60,8],[33,-107],[53,25],[82,-56]],
  tidewater: [[-36,23],[90,-78],[-65,-4],[89,-45],[-42,-27],[88,-64]],
  narrows: [[-34,32],[95,-78],[-61,-6],[90,-49],[-43,-22],[84,-64]],
  saltmarsh: [[-35,26],[91,-77],[-62,-6],[94,-50],[-43,-25],[86,-68]],
  brokenIsles: [[-63,45],[75,-32],[23,-18],[31,-101],[-22,-42],[-8,-107]],
  fieldSchool: [[-38,1],[-44,-18],[-41,-47],[-57,-65]],
  relayWatch: [[-38,8],[-55,-19],[-41,-46],[-59,-64]],
  oilRun: [[-46,25],[-69,18],[-55,-19],[-79,-76]],
  safePassage: [[-58,24],[-55,13],[-73,12],[-95,27]],
  airBridge: [[-59,47],[75,43],[23,-18],[-25,-42]],
  lastLight: [[-38,8],[29,27],[-44,-34],[40,-42]],
};
for (const [id, districts] of Object.entries(expansionDistricts))
  OPERATIONS[id].expansionSurvey = districts.flatMap(([x,y]) => [["metal",x,y], ["oil",x+5,y-3]]);
OPERATIONS.portMeridian.expansionSurvey = [-1,1].flatMap(side =>
  [[65,-5],[60,-41],[54,8],[43,-46],[36,2],[32,-35],[4,-21]].map(([x,y]) => ["metal",side*x,y]));

// Versus shares skirmish terrain and keeps the open Four Corners battlefield.
const VERSUS_MAPS = {
  fourCorners: {
    ...OPERATIONS.switchback,
    maxPlayers: 4,
    expansionSurvey: [],
    name: "Four Corners",
    versusBrief: "An open plain with long sightlines and room to flank each rival base.",
    number: "VS",
    mesas: [],
    canyon: false,
    roads: [],
    outerRoads: [],
    frontierRoads: [],
    nearbyFields: [],
    spareFields: [],
    frontier: [],
    deposits: [],
    seed: 90210,
  },
  faultGates: {
    maxPlayers: 4,
    name: "Fault Gates", seed: 83714, ground: [184,149,117],
    versusBrief: "Split your column at the cliffs. The inner pass leads to metal, while an oil field lies beyond each outer flank.",
    layout: faultGates,
  },
  crownSound: {
    maxPlayers: 4,
    name: "Crown Sound", seed: 64521, ground: [171,179,145],
    versusBrief: "Launch from your home island. Offshore rigs can fund your fleet, but the central island holds the land expansions.",
    layout: crownSound,
  },
  oilNarrows: {
    maxPlayers: 4,
    name: "Oil Narrows", seed: 31783, ground: [155,171,141],
    versusBrief: "Claim metal outside the reservoirs or drive down a narrow land approach to the oil fields in the middle.",
    layout: oilNarrows,
  },
  ...Object.fromEntries(Object.entries(OPERATIONS).filter(([, op]) => !op.scenario)
    .map(([id, op]) => [id, {...op, maxPlayers: 2}])),
};

function versusCamps(op, count) {
  if (op.port?.spans) return [op.home, op.enemy];
  const camps = [];
  const anchors =
    count === 2
      ? [
          [-42, 28],
          [42, -74],
        ]
      : count === 3
        ? [
            [-56, 32],
            [58, 28],
            [0, -88],
          ]
        : [
            [-54, 32],
            [54, -84],
            [54, 32],
            [-54, -84],
          ];
  for (const [ax, ay] of anchors) {
    let best,
      score = Infinity;
    for (let y = MAP.top + 12; y <= MAP.bottom - 12; y += 3) {
      for (let x = MAP.left + 12; x <= MAP.right - 12; x += 3) {
        const rank = Math.hypot(x - ax, y - ay);
        if (rank >= score || camps.some((c) => Math.hypot(c.x - x, c.y - y) < 35)) continue;
        let clear = true;
        for (let dx = -7; clear && dx <= 7; dx += 2)
          for (let dy = -7; clear && dy <= 7; dy += 2)
            clear =
              !inWater(x + dx, y + dy, op, -0.5) &&
              !onMesa(x + dx, y + dy, op) &&
              !(op.port && portRightOfWay(x + dx, y + dy, op.port));
        if (!clear) continue;
        // Favor a camp from which a commander can reach launch water quickly.
        const shoreline =
          !op.coastal ||
          [
            [12, 0],
            [-12, 0],
            [0, 12],
            [0, -12],
          ].some(([dx, dy]) => inWater(x + dx, y + dy, op, 1));
        const cost = rank + (shoreline ? 0 : 120);
        if (cost < score) {
          best = { x, y };
          score = cost;
        }
      }
    }
    if (!best) throw new Error("No dry base site on " + op.name);
    camps.push(best);
  }
  return camps;
}

// Build one sector per commander around the map center. Campuses keep their
// usual building orientation so each hauler has the same opening route.
function versusSectors(count) {
  return Array.from({length:count}, (_, seat) => {
    const angle = Math.PI / 4 + seat * 2 * Math.PI / count;
    return (radius, side = 0) => [
      Math.round(radius * Math.cos(angle) - side * Math.sin(angle)),
      -16 + Math.round(radius * Math.sin(angle) + side * Math.cos(angle)),
    ];
  });
}
function faultGates(sectors) {
  const mesas = [], roads = [], deposits = [];
  for (const point of sectors) {
    mesas.push([[32,-18],[44,-15],[45,14],[39,19],[31,14]].map(([r,s]) => point(r,s)));
    roads.push([point(80),point(51),point(37,-24),point(17,-9),[0,-16]],
      [point(51),point(43,24),point(27,25)]);
    deposits.push(["metal",...point(21,-9)],["oil",...point(43,31)],
      ["metal",...point(54,-19)],["oil",...point(59,-27)],["metal",...point(22,16)],["oil",...point(14,21)]);
  }
  return {mesas,roads,deposits};
}
function crownSound(sectors) {
  const islands = [[0,-16,24,24]], deposits = [];
  for (const point of sectors) {
    const [x,y] = point(80);
    islands.push([x,y-12,27,23]);
    deposits.push(["offshoreMetal",x+9,y+22],["offshoreOil",x-9,y+22],
      ["metal",...point(14,-5)],["oil",...point(14,5)],
      ["metal",x-18,y-18],["oil",x-12,y-22],
      ["offshoreMetal",...point(43,-11)],["offshoreOil",...point(43,11)]);
  }
  return {coastal:true, ocean:true, islands, deposits};
}
function oilNarrows(sectors) {
  const lakes = [], roads = [], deposits = [];
  const halfAngle = Math.PI / sectors.length;
  for (const point of sectors) {
    const cx = 34 * Math.cos(halfAngle), cy = 34 * Math.sin(halfAngle);
    const radius = Math.round(cy-5);
    lakes.push([...point(cx,cy),radius,radius]);
    roads.push([point(80),point(48),point(18),[0,-16]]);
    deposits.push(["metal",...point(70,20)],["metal",...point(70,-20)],["oil",...point(12)],
      ["metal",...point(51,-8)],["oil",...point(45)],["metal",...point(23)],["oil",...point(7)]);
  }
  return {lakes,roads,deposits};
}
function versusLayout(map, count) {
  const definition = VERSUS_MAPS[map];
  if (!definition.layout) return definition;
  const sectors = versusSectors(count);
  return {
    ...definition, number:"VS", roads:[], frontierRoads:[], outerRoads:[],
    nearbyFields:[], spareFields:[], frontier:[],
    camps:sectors.map(point => {const [x,y] = point(80); return {x,y};}),
    ...definition.layout(sectors),
  };
}
