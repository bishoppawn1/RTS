"use strict";
const ROADS = [
  [
    [-20, 2.7],
    [-5, 2.7],
    [-3, 3.25],
    [0.7, 3.25],
    [1.65, 2.34],
    [1.65, -5.15],
    [2.65, -6.65],
    [2.65, -15.2],
    [-7, -15.2],
  ],
  [
    [1.65, 0.05],
    [3.45, 0.05],
    [4.95, 1.49],
    [7.3, 1.49],
    [8.5, 2.65],
    [18, 2.65],
  ],
  [
    [-1, 3.25],
    [-1, 13],
    [-2.6, 15.2],
    [-2.6, 20],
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
  relaxed: { name: "Build-up", firstRaid: 180, regroup: 95 },
  standard: { name: "Standard", firstRaid: 100, regroup: 65 },
  veteran: { name: "Veteran", firstRaid: 75, regroup: 45 },
};
const OPERATIONS = {
  foothold: {
    name: "Foothold",
    number: "01",
    seed: 76049,
    roads: ROADS,
    brief: "Expand from the inland mine and destroy the northern outpost.",
    enemy: { x: -6, y: -14 },
    oil: { x: 5.9, y: 1.5 },
  },
  tidewater: {
    name: "Tidewater",
    number: "02",
    seed: 119813,
    coastal: true,
    brief:
      "Establish a shipyard on the eastern shore. Escort coastal monitors up the bay to bombard the northern outpost.",
    enemy: { x: -1.2, y: -15.4 },
    oil: { x: -5.6, y: 6.1 },
    roads: [
      [
        [-20, 2.7],
        [-5, 2.7],
        [-3, 3.25],
        [0.7, 3.25],
        [1.55, 2.34],
        [1.55, -5.15],
        [0.45, -7.1],
        [0.45, -14.7],
        [-7, -15.2],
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
  if (operation.coastal) return [shore(y), 32];
  const center = river(y);
  return [center - 1.52, center + 1.52];
}
function inWater(x, y, operation, inset = 0) {
  const [left, right] = waterBanks(y, operation);
  return x >= left + inset && x <= right - inset;
}
function waterOutline(operation, inset = 0) {
  const left = [],
    right = [];
  for (let y = -29; y <= 29; y += 0.34) {
    const [a, b] = waterBanks(y, operation);
    left.push([a + inset, y]);
    right.push([b - inset, y]);
  }
  return left.concat(right.reverse());
}
