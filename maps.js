"use strict";
const ORIGINAL_MAP = { left: -40, right: 40, top: -56, bottom: 24, size: 80 };
const PREVIOUS_MAP = { left: -56, right: 56, top: -72, bottom: 40, size: 112 };
const MAP = { left: -72, right: 72, top: -88, bottom: 56, size: 144 };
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
  relaxed: { name: "Build-up", forceSize: 6 },
  standard: { name: "Standard", forceSize: 4 },
  veteran: { name: "Veteran", forceSize: 3 },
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
function waterBanks(y, operation) {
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
  const [west, east] = waterBanks(point.y, operation);
  return point.x < west ? -1 : point.x > east ? 1 : 0;
}
function inWater(x, y, operation, inset = 0) {
  const [left, right] = waterBanks(y, operation);
  return x >= left + inset && x <= right - inset;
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
    const [left, right] = waterBanks(row + i / 4, operation);
    if (col < left + 0.06 || col + 1 > right - 0.06) return false;
  }
  return true;
}
function waterOutline(operation, inset = 0) {
  const left = [],
    right = [];
  for (let y = MAP.top - 10; y <= MAP.bottom + 10; y += 0.34) {
    const [a, b] = waterBanks(y, operation);
    left.push([a + inset, y]);
    right.push([b - inset, y]);
  }
  return left.concat(right.reverse());
}
