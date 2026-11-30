"use strict";
const MAP = { left: -40, right: 40, top: -56, bottom: 24, size: 80 };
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
    [MAP.left, 2.7],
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
    [MAP.right, 2.65],
  ],
  [
    [-1, 3.25],
    [-1, 13],
    [-2.6, 15.2],
    [-2.6, MAP.bottom],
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
        [MAP.left, 2.7],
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
function waterBanks(y, operation) {
  if (operation.coastal)
    return [
      shore(y),
      operation.eastShore
        ? 29 + 1.5 * Math.sin(y * 0.15) + 0.7 * Math.cos(y * 0.32)
        : MAP.right + 10,
    ];
  const center = river(y);
  return [center - 1.52, center + 1.52];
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
