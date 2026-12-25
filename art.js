"use strict";
const SHADE = new Map();
function tone(hex, m) {
  const key = hex + ":" + m;
  if (SHADE.has(key)) return SHADE.get(key);
  const v = parseInt(hex.slice(1), 16);
  const out =
    "rgb(" +
    [v >> 16, (v >> 8) & 255, v & 255]
      .map((n) => Math.min(255, Math.round(n * m)))
      .join(",") +
    ")";
  SHADE.set(key, out);
  return out;
}
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
class Painter {
  constructor(c, scale = 1, ox = 0, oy = 0) {
    this.c = c;
    this.scale = scale;
    this.ox = ox;
    this.oy = oy;
    this.cx = 0;
    this.cy = 0;
    this.x = 0;
    this.y = 0;
    this.rot = 0;
    this.elevation = 0;
  }
  screen(x, y, z = 0) {
    return [
      this.ox + (x - this.cx - (y - this.cy)) * 0.866 * this.scale,
      this.oy +
        (x - this.cx + (y - this.cy)) * 0.45 * this.scale -
        z * this.scale,
    ];
  }
  groundPoint(x, y) {
    const across = (x - this.ox) / (0.866 * this.scale),
      down = (y - this.oy) / (0.45 * this.scale);
    return {
      x: this.cx + (across + down) / 2,
      y: this.cy + (down - across) / 2,
    };
  }
  point(x, y, z = 0) {
    const a = this.rot;
    if (this.modelSize) {
      x *= this.modelSize.x;
      y *= this.modelSize.y;
      z *= this.modelSize.z;
    }
    if (this.projectShadow) {
      x += z * 0.79;
      y -= z * 0.19;
      z = 0;
    }
    if (this.bank) {
      const height = z - 0.3;
      const side = y * this.bank.cos + height * this.bank.sin;
      z = 0.3 + height * this.bank.cos - y * this.bank.sin;
      y = side;
    }
    return this.screen(
      this.x + x * Math.cos(a) - y * Math.sin(a),
      this.y + x * Math.sin(a) + y * Math.cos(a),
      z + this.elevation,
    );
  }
  shape(pts, fill, stroke = null, lw = 1) {
    if (!pts.length) return;
    const c = this.c;
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  poly(pts, color) {
    this.shape(
      pts.map((p) => this.point(...p)),
      color,
    );
  }
  water(operation, inset, color) {
    if (operation.mesas) return;
    if (!operation.islands && !operation.lakes) {
      this.poly(waterOutline(operation, inset), color);
      return;
    }
    const c = this.c;
    c.beginPath();
    const loop = (points) => {
      points.forEach(([x, y], i) =>
        i ? c.lineTo(...this.point(x, y)) : c.moveTo(...this.point(x, y)),
      );
      c.closePath();
    };
    if (!operation.lakes) loop(waterOutline(operation, inset));
    const expand = operation.lakes ? -inset : inset;
    for (const [cx, cy, rx, ry] of operation.lakes || operation.islands)
      loop(
        Array.from({ length: 96 }, (_, i) => {
          const angle = (i * Math.PI) / 48;
          const k = shorelineScale(angle, cx, cy);
          return [
            cx + (rx + expand) * k * Math.cos(angle),
            cy + (ry + expand) * k * Math.sin(angle),
          ];
        }),
      );
    c.fillStyle = color;
    c.fill("evenodd");
  }
  line(a, b, color, width = 0.04) {
    let c = this.c;
    c.beginPath();
    c.moveTo(...this.point(...a));
    c.lineTo(...this.point(...b));
    c.strokeStyle = color;
    c.lineWidth = Math.max(0.55, this.scale * width);
    c.stroke();
  }
  box(x, y, z, w, d, h, col) {
    const v = [
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x, y + d],
      ],
      tops = v.map((p) => this.point(...p, z + h)),
      bots = v.map((p) => this.point(...p, z));
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4;
      if (tops[j][0] - tops[i][0] < 0) {
        const n = this.rot + (i * Math.PI) / 2;
        const light = Math.round((0.68 - 0.19 * Math.cos(n) - 0.12 * Math.sin(n)) * 32) / 32;
        let side = tone(col, light);
        if (!this.projectShadow && h * this.scale > 10) {
          const shade = this.c.createLinearGradient(...tops[i], ...bots[i]);
          shade.addColorStop(0, tone(col, light * 0.76));
          shade.addColorStop(0.18, side);
          shade.addColorStop(1, tone(col, light * 0.77));
          side = shade;
        }
        this.shape([bots[i], bots[j], tops[j], tops[i]], side);
      }
    }
    const bevel = !this.projectShadow && Math.min(w,d) * this.scale > 8;
    this.shape(tops, col, bevel ? "#fff7da55" : null, 0.85);
  }
  cyl(x, y, z, r, h, col, n = 12, r2 = r, capped = true) {
    let top = [],
      bot = [];
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2;
      top.push(this.point(x + r2 * Math.cos(a), y + r2 * Math.sin(a), z + h));
      bot.push(this.point(x + r * Math.cos(a), y + r * Math.sin(a), z));
    }
    for (let i = 0; i < n; i++) {
      let j = (i + 1) % n;
      if (bot[j][0] < bot[i][0])
        this.shape(
          [bot[i], bot[j], top[j], top[i]],
          tone(
            col,
            Math.round(
              (0.69 + 0.26 * Math.sin((i / n) * 6.28 + this.rot - 0.66)) * 16,
            ) / 16,
          ),
        );
    }
    if (capped)
      this.shape(top, col, r2 * this.scale > 6 && !this.projectShadow ? "#fffadc70" : null, 0.85);
  }
  shadow(w, d, offset = 0.15) {
    if (this.projectShadow) return;
    const [cx,cy] = this.point(0,0);
    const [ax,ay] = this.point(w*0.74,0);
    const [bx,by] = this.point(0,d*0.77);
    const c = this.c;
    c.save();
    c.transform(ax-cx,ay-cy,bx-cx,by-cy,cx + offset*this.scale*0.65,cy + offset*this.scale*0.4);
    const shade = c.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,"#0b1b21b8");
    shade.addColorStop(0.54,"#11201f85");
    shade.addColorStop(1,"#11201f00");
    c.fillStyle = shade;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
  // Bake a flat silhouette from model geometry before painting the lit sprite.
  castShadow(draw) {
    const c = this.c;
    this.projectShadow = true;
    draw();
    this.projectShadow = false;
    c.save();
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#15262f56";
    c.fillRect(0,0,c.canvas.width,c.canvas.height);
    c.restore();
  }
}
function crate(p, x, y, z = 0, c = "#a79b71") {
  p.box(x, y, z, 0.38, 0.34, 0.33, c);
  for (let t of [0.05, 0.28])
    p.box(x + t, y - 0.008, z + 0.01, 0.042, 0.36, 0.33, "#666457");
}
function vents(p, x, y, z, n) {
  p.box(x, y, z, n * 0.105 + 0.1, 0.38, 0.065, "#494f4c");
  for (let i = 0; i < n; i++)
    p.box(
      x + 0.04 + i * 0.105,
      y + 0.04,
      z + 0.062,
      0.046,
      0.3,
      0.035,
      "#a8b0a3",
    );
}
function dish(p, x, y, z) {
  p.cyl(x, y, z, 0.14, 0.17, "#878b78");
  p.line([x, y, z], [x - 0.05, y, z + 0.56], "#d1cfb8", 0.08);
  let rim = [];
  for (let i = 0; i < 15; i++) {
    let a = (i / 15) * 6.28;
    rim.push([
      x + 0.43 * Math.cos(a),
      y + 0.34 * Math.sin(a),
      z + 0.58 - 0.2 * Math.sin(a),
    ]);
  }
  p.poly(rim, "#d3d6bd");
  for (let i = 0; i < 15; i++) {
    p.poly(
      [[x, y, z + 0.42], rim[i], rim[(i + 1) % 15]],
      i < 8 ? "#aeb6a3" : "#ccd0b9",
    );
  }
  p.line([x, y, z + 0.45], [x, y - 0.22, z + 0.88], "#6d756b", 0.035);
}
function hqModel(p, enemy = false) {
  const green = enemy ? "#b64c37" : "#287d7b",
    light = enemy ? "#eb7754" : "#55c2b3",
    dark = "#344951";
  p.shadow(3.25, 2.8, 0.38);
  p.box(-1.55, -1.25, 0, 3.1, 2.5, 0.12, "#a5a58f");
  p.box(-1.39, -1.12, 0.12, 0.34, 0.42, 1.12, dark);
  p.box(-1.38, -0.96, 0.12, 2.52, 1.85, 0.62, "#aaa990");
  p.box(-1.47, -1.04, 0.73, 2.7, 2.04, 0.11, green);
  p.box(-1.33, -0.94, 0.84, 2.44, 1.82, 0.08, "#a4ae9c");
  p.box(-1.2, -0.82, 0.9, 1.44, 1.3, 0.6, "#a1afa8");
  p.box(-1.24, -0.86, 1.45, 1.54, 1.39, 0.09, dark);
  p.box(-1.27, -0.89, 1.53, 1.6, 1.45, 0.11, light);
  p.box(-1.16, -0.79, 1.64, 1.39, 1.24, 0.035, "#9daa97");
  for (let i = 0; i < 4; i++)
    p.box(-1.14 + i * 0.34, 0.476, 1.15, 0.26, 0.036, 0.21, "#344b4e");
  for (let i = 0; i < 3; i++)
    p.box(0.235, -0.7 + i * 0.38, 1.15, 0.035, 0.3, 0.21, "#3e5758");
  vents(p, 0.48, -0.65, 0.925, 4);
  vents(p, 0.48, -0.14, 0.925, 4);
  // Window reflections, roof parapet and a recessed communications platform.
  for (let i = 0; i < 4; i++)
    p.line([-1.13+i*0.34,0.515,1.32],[-0.9+i*0.34,0.515,1.32],"#80c9d3",0.034);
  for (let i = 0; i < 3; i++)
    p.line([0.274,-0.69+i*0.38,1.32],[0.274,-0.42+i*0.38,1.32],"#57909e",0.034);
  for (const y of [-0.75,0.36]) p.box(-1.13,y,1.675,1.31,0.045,0.06,dark);
  p.cyl(-0.48,-0.27,1.68,0.43,0.045,dark,12);
  dish(p, -0.48, -0.27, 1.72);
  p.line([-1.08, 0.26, 1.65], [-1.08, 0.26, 2.7], "#515c57", 0.035);
  p.line([-1.08, 0.26, 2.59], [-1.08, 0.26, 2.71], "#ff7846", 0.07);
  p.poly([[-1.08,0.26,2.53],[-1.51,0.38,2.58],[-1.68,0.39,2.54],[-1.68,0.39,2.23],[-1.49,0.38,2.27],[-1.08,0.26,2.22]],green);
  p.line([-1.38,0.34,2.55],[-1.38,0.34,2.27],"#ffefc3",0.06);
  p.box(1.142,-0.79,0.22,0.035,1.42,0.27,dark);
  for (let j=0; j<5; j++)
    p.box(1.18,-0.74+j*0.27,0.27,0.022,0.19,0.15,"#6eabb3");
  p.box(1.14,-0.84,0.54,0.06,1.55,0.075,light);

  p.box(-1.32, 0.9, 0.12, 1.45, 0.14, 0.5, "#69756b");
  for (let i = 0; i < 4; i++)
    p.box(-1.23 + i * 0.32, 1.033, 0.26, 0.24, 0.02, 0.24, "#364b4c");
  p.box(0.34, 0.88, 0.12, 0.67, 0.16, 0.53, "#515958");
  for (let i = 0; i < 5; i++)
    p.line(
      [0.37, 1.049, 0.19 + i * 0.075],
      [0.96, 1.049, 0.19 + i * 0.075],
      "#a1a298",
      0.016,
    );
  p.box(0.24, 0.92, 0.65, 0.9, 0.3, 0.09, green);
  p.box(0.29, 1.04, 0.02, 0.81, 0.41, 0.08, "#b1ad93");
  for (const x of [0.32,0.99]) p.box(x,1.057,0.49,0.074,0.04,0.09,"#ffd378");
  for (let i=0; i<3; i++)
    p.line([0.38+i*0.23,1.37,0.11],[0.48+i*0.23,1.22,0.11],"#ffce64",0.052);
  crate(p, 1.05, 0.45, 0.12);
  crate(p, 1.04, 0.02, 0.12, "#929a79");
}
function tower(p, x, y, z, h, base, top, col) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < 4; i++) {
    const [a, b] = corners[i],
      [c, d] = corners[(i + 1) % 4];
    p.line(
      [x + a * base, y + b * base, z],
      [x + a * top, y + b * top, z + h],
      col,
      0.083,
    );
    for (let j = 0; j < 3; j++) {
      let t = j / 3,
        v = (j + 1) / 3,
        s = base + (top - base) * t,
        e = base + (top - base) * v;
      p.line(
        [x + a * s, y + b * s, z + h * t],
        [x + c * e, y + d * e, z + h * v],
        col,
        0.038,
      );
      p.line(
        [x + c * s, y + d * s, z + h * t],
        [x + a * e, y + b * e, z + h * v],
        col,
        0.038,
      );
    }
  }
}
function mineModel(p) {
  p.shadow(2.5, 2, 0.3);
  p.box(-1.22, -0.92, 0, 2.5, 1.83, 0.12, "#a5a38d");
  for (let i = 0; i < 7; i++)
    rock(
      p,
      -0.98 + (i % 4) * 0.31,
      -0.83 - Math.floor(i / 4) * 0.24,
      0.21 + (i % 3) * 0.09,
      i + 22,
      "#929792",
    );
  p.box(-1, -0.78, 0.13, 1.3, 1.48, 0.31, "#777969");
  p.cyl(-0.37, -0.15, 0.43, 0.56, 0.13, "#555b51");
  tower(p, -0.4, -0.18, 0.48, 1.7, 0.5, 0.23, "#555a4f");
  p.box(-0.73, -0.51, 2.13, 0.69, 0.66, 0.15, "#af8750");
  p.cyl(-0.4, -0.18, 0.48, 0.07, 1.81, "#bbac85");
  p.box(0.39, -0.79, 0.12, 0.67, 1.22, 0.67, "#9d9172");
  p.box(0.34, -0.86, 0.77, 0.78, 1.37, 0.12, "#6c7c6d");
  vents(p, 0.45, -0.63, 0.89, 4);
  p.box(0.42, 0.43, 0.12, 0.74, 0.4, 0.34, "#6f7568");
  p.box(-0.77,-0.53,2.28,0.74,0.7,0.045,"#f0b548");
  p.line([-0.4,-0.18,2.33],[-0.4,-0.18,2.51],"#ff7740",0.055);
  for (let i=0; i<6; i++) {
    p.line([-0.98+i*0.21,0.71,0.18],[-0.89+i*0.21,0.71,0.39],"#ffbe42",0.07);
    p.line([1.064,-0.67+i*0.15,0.3],[1.064,-0.67+i*0.15,0.64],"#444e50",0.045);
  }
  for (let i=0; i<4; i++) rock(p,0.52+i*0.15,0.62,0.15,15+i,"#91b4bd");
  crate(p, -0.95, 0.68, 0.13);
}
function oilModel(p, t) {
  p.shadow(2.6, 1.8);
  p.box(-1.28, -0.85, 0, 2.55, 1.72, 0.11, "#aaa48d");
  p.cyl(-0.76, -0.42, 0.11, 0.36, 0.63, "#a7a795");
  p.cyl(-0.76, -0.42, 0.59, 0.365, 0.065, "#73776b");
  tower(p, 0.24, 0.09, 0.11, 0.99, 0.35, 0.13, "#59645a");
  let h = Math.sin(t * 1.5) * 0.15;
  p.line([-0.65, 0.1, 1.22 + h], [1.02, 0.1, 1.19 - h], "#b18b51", 0.18);
  p.line([0.98, 0.1, 1.18 - h], [0.94, 0.1, 0.84 - h], "#8a663f", 0.17);
  p.line([0.94, 0.1, 0.84 - h], [0.94, 0.1, 0.11], "#55584b", 0.04);
  p.box(-0.85, 0.05, 0.11, 0.55, 0.49, 0.35, "#617267");
  p.line([-0.56, 0.22, 0.38], [-0.6, 0.14, 1.2 + h], "#6c6e5e", 0.07);
}
function resourceModel(p, type) {
  if (type === "metal") {
    let r = random(93);
    for (let i = 0; i < 12; i++)
      rock(
        p,
        (r() - 0.5) * 1.9,
        (r() - 0.5) * 1.5,
        0.22 + r() * 0.38,
        2 + i,
        "#9ba49a",
      );
  } else {
    p.shadow(1.44, 1.36);
    p.cyl(0, 0, 0.012, 0.64, 0.07, "#535756", 12);
    p.cyl(0, 0, 0.082, 0.57, 0.025, "#827868");
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      p.cyl(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.107, 0.042, 0.035, "#c6bd9a", 6);
    }
    p.cyl(0, 0, 0.08, 0.29, 0.13, "#858779");
    p.cyl(0, 0, 0.21, 0.105, 0.57, "#5b645a");
    p.box(-0.34, -0.09, 0.49, 0.68, 0.18, 0.11, "#7a8273");
    for (let x of [-0.32, 0.24]) p.cyl(x, 0, 0.5, 0.14, 0.065, "#a67b4e");
    p.cyl(0, 0, 0.78, 0.2, 0.07, "#ea9237");
    p.cyl(0, 0, 0.85, 0.125, 0.01, "#594b3c");
    p.line([-0.13, 0, 0.86], [0.13, 0, 0.86], "#f5b64e", 0.04);
    p.line([0, -0.13, 0.86], [0, 0.13, 0.86], "#f5b64e", 0.04);
  }
}
function truckModel(p, cargo, enemy) {
  const paint = enemy ? "#d47153" : "#50b3ac";
  p.shadow(1.05, 0.52);
  p.box(-0.56, -0.28, 0.16, 1.13, 0.56, 0.13, "#50564f");
  for (const x of [-0.4, -0.13, 0.38])
    for (const y of [-0.28, 0.28]) {
      p.box(x - 0.099, y - 0.056, 0.035, 0.205, 0.113, 0.22, "#333c38");
      p.box(x - 0.049, y - 0.06, 0.075, 0.105, 0.121, 0.1, "#777c70");
    }
  p.box(-0.55, -0.253, 0.28, 0.72, 0.51, 0.22, "#708477");
  p.box(-0.52, -0.219, 0.5, 0.65, 0.44, 0.02, cargo ? "#99acaa" : "#34434a");
  for (let i = 0; i < 5; i++)
    p.box(-0.5 + i * 0.14, 0.251, 0.31, 0.026, 0.011, 0.16, "#9d9f89");
  p.box(0.21, -0.25, 0.29, 0.37, 0.5, 0.27, enemy ? "#b47d62" : "#78968c");
  p.box(0.31, -0.23, 0.505, 0.233, 0.46, 0.14, "#405456");
  p.box(0.2, -0.26, 0.644, 0.36, 0.52, 0.047, paint);
  p.box(0.53, -0.25, 0.3, 0.14, 0.5, 0.14, paint);
  p.box(0.28,0,0.7,0.12,0.08,0.065,"#ffbf40");
  for (const y of [-0.268,0.268]) p.line([-0.53,y,0.48],[0.16,y,0.48],"#e6ac4a",0.039);
  if (cargo === "oil") {
    for (const x of [-0.37,-0.07]) {
      p.cyl(x,0,0.52,0.14,0.17,"#e08d36",8);
      p.cyl(x,0,0.69,0.1,0.012,"#494c44",8);
    }
  } else if (cargo) {
    for (let i=0; i<4; i++) rock(p,-0.42+i*0.14,0,0.145,6+i,"#a8c0c2");
  }
  p.box(0.66, -0.22, 0.31, 0.02, 0.09, 0.064, "#e2d3a0");
  p.box(0.66, 0.13, 0.31, 0.02, 0.09, 0.064, "#e2d3a0");
}
// Hull-local track dimensions: rear, front, outer edge, belt width, bottom, top.
const TRACKS = {
  lightTank: [-0.49, 0.57, 0.33, 0.15, 0.075, 0.25],
  tank: [-0.64, 0.65, 0.40, 0.18, 0.07, 0.28],
  heavyTank: [-0.78, 0.81, 0.49, 0.27, 0.07, 0.31],
  guardTank: [-0.67, 0.71, 0.46, 0.23, 0.07, 0.32],
  recoveryCrawler: [-0.67, 0.71, 0.46, 0.23, 0.07, 0.32],
  tankDestroyer: [-0.66, 0.70, 0.39, 0.18, 0.065, 0.26],
  siegeGun: [-0.72, 0.76, 0.44, 0.20, 0.06, 0.29],
  colossus: [-0.97, 0.97, 0.65, 0.32, 0.08, 0.40],
};
function movingTracks(p, track, distance) {
  const [rear, front, edge, width, bottom, top] = track;
  const cos = Math.cos(p.rot), sin = Math.sin(p.rot);
  const y = cos > sin ? edge : -edge;
  const end = cos + sin > 0 ? front : rear;
  // Follow one continuous loop. The lower run moves back at road speed.
  const length = front - rear, height = top - bottom;
  const loop = 2 * (length + height);
  const count = Math.round(loop / 0.163);
  const c = p.c;
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const s = (distance + i * loop / count) % loop;
    if (s < length) {
      c.moveTo(...p.point(rear + s, y, top));
      c.lineTo(...p.point(rear + s, y, top - 0.046));
    } else if (s >= length + height && s < loop - height) {
      const x = front - (s - length - height);
      c.moveTo(...p.point(x, y, bottom));
      c.lineTo(...p.point(x, y, bottom + 0.048));
    } else if (end === front ? s < length + height : s >= loop - height) {
      const z = end === front ? top - (s - length) : top - (loop - s);
      for (const side of [-1, 1]) {
        c.moveTo(...p.point(end, side * edge, z));
        c.lineTo(...p.point(end, side * (edge - width), z));
      }
    }
  }
  c.lineWidth = Math.max(0.8, p.scale * 0.035);
  c.strokeStyle = "#999f8d";
  c.stroke();
}
function tankModel(p, type, enemy, aim = p.rot) {
  const hull = p.rot;
  const col = enemy ? "#bf7557" : "#69968b";
  if (type === "recoveryCrawler" || type === "guardTank") {
    p.shadow(1.5, 0.94);
    for (const y of [-0.46, 0.23])
      p.box(-0.67, y, 0.07, 1.38, 0.23, 0.28, "#454e44");
    p.box(-0.69, -0.37, 0.31, 1.4, 0.74, 0.27, col);
    if (type === "recoveryCrawler") {
      p.box(0.12, -0.29, 0.58, 0.43, 0.57, 0.23, "#798e81");
      p.cyl(-0.33, 0, 0.58, 0.24, 0.18, "#9c9168", 8);
      p.line([-0.35, 0, 0.7], [0.17, -0.18, 1.18], "#c9ab69", 0.12);
      p.line([0.17, -0.18, 1.18], [0.37, -0.18, 0.85], "#8b805c", 0.06);
    } else {
      for (const y of [-0.47, 0.34])
        for (const x of [-0.63, -0.2, 0.23])
          p.box(x, y, 0.33, 0.37, 0.13, 0.25, "#939a83");
      p.rot = aim;
      p.cyl(0, 0, 0.57, 0.34, 0.22, col, 8, 0.27);
      p.box(0.16, -0.065, 0.66, 0.61, 0.13, 0.125, "#59685a");
      p.rot = hull;
    }
    return;
  }
  if (type === "lightTank") {
    p.shadow(1.05, 0.65);
    for (const y of [-0.32, 0.18]) {
      p.box(-0.49, y, 0.075, 1.06, 0.15, 0.19, "#454e44");
      for (let i = 0; i < 4; i++)
        p.box(-0.45 + i * 0.25, y - 0.012, 0.11, 0.14, 0.17, 0.1, "#737d6b");
    }
    p.box(-0.46, -0.27, 0.25, 0.98, 0.54, 0.14, col);
    p.box(-0.43, -0.21, 0.4, 0.25, 0.42, 0.045, "#525e52");
    p.rot = aim;
    p.cyl(0.02, 0, 0.39, 0.23, 0.13, col, 7, 0.18);
    p.box(0.15, -0.037, 0.46, 0.58, 0.074, 0.059, "#66725f");
    p.line([-0.11, 0.13, 0.51], [-0.21, 0.15, 0.91], "#505b50", 0.018);
    p.rot = hull;
    return;
  }
  if (type === "tankDestroyer") {
    p.shadow(1.46, 0.83);
    for (const y of [-0.39, 0.21])
      p.box(-0.66, y, 0.065, 1.36, 0.18, 0.22, "#434e48");
    p.box(-0.65, -0.31, 0.25, 1.31, 0.62, 0.19, col);
    p.box(-0.57, -0.28, 0.44, 0.32, 0.56, 0.055, "#5d6b59");
    p.rot = aim;
    p.cyl(0, 0, 0.44, 0.32, 0.14, col, 6, 0.23);
    p.line([0.12, 0, 0.54], [1.14, 0, 0.58], "#505e53", 0.083);
    p.box(1.03, -0.075, 0.52, 0.24, 0.15, 0.13, col);
    p.rot = hull;
    return;
  }
  if (type === "siegeGun") {
    p.shadow(1.56, 0.88);
    for (const y of [-0.44, 0.24])
      p.box(-0.72, y, 0.06, 1.48, 0.2, 0.26, "#434e48");
    p.box(-0.69, -0.34, 0.29, 1.4, 0.68, 0.22, col);
    p.rot = aim;
    p.box(-0.47, -0.26, 0.5, 0.69, 0.52, 0.3, col);
    p.line([0.04, 0, 0.68], [1.18, 0, 1.0], "#596658", 0.13);
    p.line([1.03, 0, 0.96], [1.26, 0, 1.02], col, 0.19);
    p.rot = hull;
    return;
  }
  if (type === "heavyTank") {
    p.shadow(1.62, 1.02);
    for (const y of [-0.49, 0.22]) {
      p.box(-0.78, y, 0.07, 1.59, 0.27, 0.31, "#434a41");
      for (let i = 0; i < 6; i++)
        p.box(-0.73 + i * 0.255, y - 0.015, 0.13, 0.17, 0.3, 0.16, "#666e5f");
    }
    p.box(-0.72, -0.39, 0.33, 1.49, 0.78, 0.25, col);
    for (const y of [-0.49, 0.3])
      for (let i = 0; i < 4; i++)
        p.box(-0.74 + i * 0.38, y, 0.31, 0.345, 0.2, 0.18, col);
    p.rot = aim;
    p.cyl(-0.06, 0, 0.57, 0.42, 0.24, col, 8, 0.34);
    p.box(-0.46, -0.27, 0.6, 0.17, 0.54, 0.18, "#687261");
    p.cyl(-0.15, 0.03, 0.81, 0.14, 0.047, "#64705e", 8);
    p.box(0.23, -0.085, 0.64, 0.94, 0.17, 0.14, "#606b58");
    p.box(1.09, -0.105, 0.62, 0.24, 0.21, 0.17, col);
    p.rot = hull;
    return;
  }
  p.shadow(1.2, 0.72);
  for (let y of [-0.4, 0.22]) {
    p.box(-0.64, y, 0.07, 1.29, 0.18, 0.23, "#454e44");
    for (let i = 0; i < 7; i++)
      p.box(-0.58 + i * 0.17, y - 0.008, 0.1, 0.095, 0.197, 0.135, "#6f7563");
  }
  p.box(-0.57, -0.335, 0.28, 1.2, 0.67, 0.18, col);
  p.box(-0.63, -0.42, 0.3, 1.24, 0.16, 0.055, col);
  p.box(-0.63, 0.26, 0.3, 1.24, 0.16, 0.055, col);
  p.rot = aim;
  p.cyl(-0.04, 0, 0.46, 0.32, 0.19, col, 8, 0.29);
  p.cyl(-0.13, -0.04, 0.65, 0.14, 0.05, "#657260", 8);
  p.box(0.16, -0.06, 0.54, 0.76, 0.12, 0.09, "#697560");
  p.box(0.81, -0.074, 0.53, 0.21, 0.15, 0.115, col);
  p.line([-0.24, 0.17, 0.59], [-0.3, 0.18, 1.08], "#49544a", 0.019);
  p.rot = hull;
}
function shipyardModel(p, built, enemy) {
  const deck = "#998b6e",
    edge = "#655f51";
  for (const y of [-0.86, 0.68]) {
    for (const x of [-0.8, 0.2, 1.2]) p.box(x, y, 0, 0.13, 0.15, 0.35, edge);
    p.box(-1.03, y - 0.09, 0.24, 2.48, 0.36, 0.13, deck);
    for (let x = -0.94; x < 1.4; x += 0.22)
      p.line([x, y - 0.08, 0.375], [x, y + 0.26, 0.375], edge, 0.018);
  }
  p.box(-1.06, -0.86, 0.24, 0.52, 1.89, 0.13, deck);
  if (!built) {
    for (const y of [-0.75, 0.85])
      p.cyl(1.28, y, 0.37, 0.073, 0.3, "#d3ba7f", 6);
    return;
  }
  p.box(-1.23, -0.7, 0.35, 0.73, 0.86, 0.64, enemy ? "#a47763" : "#728c83");
  p.box(-1.28, -0.75, 0.99, 0.83, 0.96, 0.09, "#536965");
  p.box(-0.55, -0.58, 0.7, 0.09, 0.61, 0.18, "#455962");
  p.cyl(-0.75, 0.66, 0.36, 0.24, 0.18, "#6a7568", 8);
  tower(p, -0.75, 0.66, 0.54, 1.02, 0.19, 0.12, "#ad975a");
  p.line([-0.87, 0.66, 1.39], [0.65, 0.59, 1.85], "#b6a46d", 0.12);
  p.line([0.65, 0.59, 1.85], [0.64, 0.59, 1.16], "#485650", 0.029);
  crate(p, 0.12, -0.78, 0.38);
}
function boatModel(p, enemy, underway, type, aboard, cargo) {
  const monitor = type === "monitor";
  const col = enemy ? "#c67b64" : "#8cabaf";
  const length = TYPES[type].hullLength;
  const beam = length ? length * (type === "battleship" ? 0.15 : 0.13) : 0;
  const hull =
    (type === "landingShip" || type === "seaHauler")
      ? [
          [-1.25, -0.49],
          [0.84, -0.54],
          [1.23, -0.44],
          [1.23, 0.44],
          [0.84, 0.54],
          [-1.25, 0.49],
        ]
      : type === "rocketBarge"
        ? [
            [-1.03, -0.45],
            [0.77, -0.45],
            [1, -0.28],
            [1, 0.28],
            [0.77, 0.45],
            [-1.03, 0.45],
          ]
        : length
          ? [
              [-0.49 * length, -0.77 * beam],
              [-0.37 * length, -beam],
              [0.27 * length, -beam],
              [0.5 * length, 0],
              [0.27 * length, beam],
              [-0.37 * length, beam],
              [-0.49 * length, 0.77 * beam],
            ]
          : monitor
            ? [
                [-1.26, -0.45],
                [0.9, -0.45],
                [1.42, -0.14],
                [1.42, 0.14],
                [0.9, 0.45],
                [-1.26, 0.45],
              ]
            : [
                [-0.92, -0.33],
                [0.49, -0.33],
                [1.14, 0],
                [0.49, 0.33],
                [-0.92, 0.33],
              ];
  p.poly(hull.map(([x,y]) => [x+0.12,y+0.03,0]), "#10364b88");
  p.poly(hull.map(([x,y]) => [x*1.04,y*1.13,0]), "#b7f9f0a3");
  if (underway)
    for (const side of [-1, 1]) {
      p.line(
        [-0.79, side * 0.29, 0.02],
        [-1.6, side * 0.52, 0.02],
        "#c0d6c8",
        0.045,
      );
      p.line(
        [-0.86, side * 0.16, 0.015],
        [-1.9, side * 0.26, 0.015],
        "#94b7b0",
        0.032,
      );
    }
  for (let i = 0; i < hull.length; i++) {
    const [x, y] = hull[i],
      [xx, yy] = hull[(i + 1) % hull.length];
    p.poly(
      [
        [x * 0.93, y * 0.73, 0.015],
        [xx * 0.93, yy * 0.73, 0.015],
        [xx, yy, 0.25],
        [x, y, 0.25],
      ],
      "#324c58",
    );
  }
  p.poly(
    hull.map(([x, y]) => [x, y, 0.25]),
    col,
  );
  for (let i=0; i<hull.length; i++) {
    const a = hull[i], b = hull[(i+1)%hull.length];
    p.line([...a,0.26],[...b,0.26],"#d7e1d6",0.024);
  }
  if (type === "leviathan") {
    p.box(-1.8,-0.39,0.25,3.8,0.78,0.22,col);
    for (const x of [-1.8,-0.95,0.75,1.55]) {
      p.cyl(x,0,0.44,0.34,0.28,"#566b70",8);
      for (const y of [-0.12,0.12]) p.box(x,y-0.045,0.6,0.8,0.09,0.12,"#adb5a6");
    }
    p.box(-0.43,-0.34,0.47,0.94,0.68,0.5,col);
    p.cyl(0,0,0.97,0.31,0.23,"#8bd0cf",8);
    return;
  }
  if (type === "carrier") {
    const deck = [
      [-2.8, -0.82],
      [-1.8, -1.03],
      [1.25, -0.96],
      [2.8, -0.66],
      [2.85, 0.63],
      [1.6, 0.84],
      [-2.8, 0.84],
    ];
    p.poly(
      deck.map(([x, y]) => [x, y, 0.49]),
      "#606d6a",
    );
    for (let i = 0; i < deck.length; i++) {
      const [x, y] = deck[i],
        [xx, yy] = deck[(i + 1) % deck.length];
      p.line([x, y, 0.5], [xx, yy, 0.5], "#c5c4a6", 0.035);
    }
    for (let i = -2.6; i < 2.6; i += 0.68)
      p.line([i, -0.24, 0.51], [i + 0.36, -0.24, 0.51], "#dddbc2", 0.056);
    for (let i = 0; i < 4; i++)
      p.line(
        [-2.4 + i * 0.23, -0.64, 0.51],
        [-2.36 + i * 0.23, 0.1, 0.51],
        "#bebcaa",
        0.03,
      );
    p.box(-0.52, 0.4, 0.5, 1.05, 0.36, 0.39, col);
    p.box(-0.25, 0.38, 0.89, 0.62, 0.38, 0.19, "#455e61");
    p.box(-0.28, 0.36, 1.08, 0.68, 0.42, 0.07, col);
    p.line([0, 0.54, 1.14], [0, 0.54, 1.54], "#677b75", 0.06);
    for (let i = 0; i < aboard; i++) {
      const x = i < 2 ? -2.15 + i * 0.72 : 0.92 + (i - 2) * 0.72;
      const outline = [
        [0.31, 0],
        [-0.17, -0.2],
        [-0.1, -0.04],
        [-0.25, -0.08],
        [-0.25, 0.08],
        [-0.1, 0.04],
        [-0.17, 0.2],
      ];
      p.poly(
        outline.map(([dx, dy]) => [x + dx, 0.45 + dy, 0.55]),
        enemy ? "#d6b3a1" : "#d3d9ce",
      );
    }
    return;
  }
  if (type === "seaHauler") {
    p.box(-1.02, -0.35, 0.25, 0.52, 0.7, 0.4, col);
    p.box(-0.97, -0.3, 0.65, 0.44, 0.6, 0.17, "#507583");
    p.box(-1.03, -0.37, 0.82, 0.55, 0.74, 0.06, "#e1ba73");
    for (const y of [-0.44, 0.36]) p.box(-0.42, y, 0.25, 1.44, 0.08, 0.25, col);
    if (cargo) for (const x of [-0.32, 0.12, 0.56]) p.box(x, -0.28, 0.26, 0.36, 0.56, 0.29, "#b69761");
    return;
  }
  if (type === "landingShip") {
    p.box(-1.08, -0.42, 0.25, 0.55, 0.84, 0.34, col);
    p.box(-0.99, -0.35, 0.59, 0.38, 0.7, 0.15, "#50676a");
    p.box(-1.02, -0.37, 0.74, 0.44, 0.74, 0.06, col);
    for (const y of [-0.48, 0.37]) p.box(-0.5, y, 0.25, 1.6, 0.11, 0.25, col);
    p.box(-0.48, -0.35, 0.25, 1.55, 0.7, 0.025, "#666b5c");
    p.box(1.07, -0.43, 0.25, 0.13, 0.86, 0.23, "#a59a76");
    for (const y of [-0.29, -0.1, 0.1, 0.29])
      p.line([1.21, y, 0.26], [1.21, y, 0.46], "#555c53", 0.035);
    for (let i = 0; i < aboard; i++)
      p.box(
        -0.4 + Math.floor(i / 2) * 0.32,
        -0.3 + (i % 2) * 0.31,
        0.28,
        0.24,
        0.24,
        0.14,
        "#93957b",
      );
    return;
  }
  if (length) {
    const bridge = enemy ? "#b3947c" : "#98a9a3";
    p.box(
      -length * 0.23,
      -beam * 0.67,
      0.25,
      length * 0.32,
      beam * 1.34,
      0.36,
      bridge,
    );
    p.box(
      -length * 0.06,
      -beam * 0.55,
      0.61,
      length * 0.14,
      beam * 1.1,
      0.3,
      col,
    );
    p.box(
      -length * 0.055,
      -beam * 0.51,
      0.89,
      length * 0.13,
      beam * 1.02,
      0.1,
      "#465e65",
    );
    p.cyl(-length * 0.15, 0, 0.6, 0.16, 0.54, "#627571", 8);
    p.line([0, 0, 0.99], [0, 0, 1.52], "#596c68", 0.05);
    p.line([0, -0.25, 1.46], [0, 0.25, 1.46], bridge, 0.09);
    const mounts =
      type === "battleship"
        ? [0.27, 0.14, -0.34]
        : type === "destroyer"
          ? [0.25, -0.32]
          : [0.26];
    for (const pos of mounts) {
      const x = length * pos,
        sign = Math.sign(pos);
      p.cyl(x, 0, 0.26, beam * 0.49, 0.23, bridge, 8, beam * 0.38);
      for (const y of type === "battleship" ? [-0.12, 0, 0.12] : [0])
        p.line(
          [x, y, 0.44],
          [x + sign * (beam + 0.15), y, 0.49],
          "#51615e",
          0.073,
        );
    }
    if (type === "frigate") {
      p.cyl(-length * 0.33, 0, 0.25, 0.29, 0.24, col, 8);
      for (const y of [-0.16, 0.1])
        p.box(-length * 0.36, y, 0.49, 0.45, 0.12, 0.18, "#bdc7bd");
    }
    if (type === "missileCruiser") {
      for (const x of [-1.68, -1.27, 0.48])
        for (const y of [-0.26, 0.04]) {
          p.box(x, y, 0.26, 0.35, 0.22, 0.17, "#556c6b");
          p.box(x + 0.03, y + 0.025, 0.43, 0.29, 0.17, 0.025, "#98aba1");
        }
      p.cyl(-0.46, 0, 1.02, 0.18, 0.22, "#c7cabc", 10, 0.11);
    }
    if (type === "destroyer")
      for (let i = 0; i < 3; i++)
        p.box(-0.97 + i * 0.14, -0.25, 0.27, 0.11, 0.5, 0.08, "#536661");
    return;
  }
  if (monitor) {
    p.box(-1.01, -0.32, 0.25, 0.66, 0.64, 0.28, col);
    p.box(-0.91, -0.28, 0.53, 0.45, 0.56, 0.16, "#526666");
    p.box(-0.98, -0.33, 0.69, 0.58, 0.66, 0.06, enemy ? "#bb6144" : "#468782");
    p.cyl(-0.29, 0.16, 0.25, 0.14, 0.44, "#4b5b56", 8);
    p.line([-0.71, 0, 0.74], [-0.71, 0, 1.15], "#54665f", 0.045);
    p.line([-0.71, -0.19, 1.03], [-0.71, 0.19, 1.03], "#758279", 0.05);
    p.cyl(0.43, 0, 0.25, 0.37, 0.26, col, 8, 0.29);
    p.box(0.6, -0.085, 0.36, 0.91, 0.17, 0.14, "#505e55");
    p.box(1.38, -0.1, 0.354, 0.23, 0.2, 0.15, col);
    for (const y of [-0.37, 0.32])
      p.box(-0.29, y, 0.26, 0.34, 0.05, 0.13, "#b09b70");
    return;
  }
  p.box(-0.48, -0.21, 0.25, 0.66, 0.42, 0.25, "#a2ada0");
  p.box(-0.39, -0.19, 0.5, 0.53, 0.38, 0.16, "#566b6a");
  p.box(-0.44, -0.23, 0.66, 0.61, 0.46, 0.045, enemy ? "#bb6144" : "#468782");
  p.line([-0.32, 0, 0.7], [-0.32, 0, 1.07], "#576a62", 0.037);
  if (type === "rocketBarge") {
    p.box(0.13, -0.34, 0.26, 0.53, 0.68, 0.15, "#556864");
    for (const y of [-0.26, -0.09, 0.09, 0.26])
      p.line([0.15, y, 0.41], [0.86, y, 0.7], col, 0.12);
    return;
  }
  if (type === "cutter") {
    p.box(-0.55, -0.24, 0.68, 0.6, 0.48, 0.06, "#c7ac78");
    p.line([-0.8, 0.28, 0.29], [-0.22, 0.28, 0.29], "#c4b589", 0.05);
    p.line([0.21, 0, 0.33], [0.68, 0, 0.38], "#495e59", 0.06);
    return;
  }
  if (type === "tender") {
    crate(p, 0.26, -0.13, 0.26);
    p.cyl(-0.65, 0, 0.26, 0.13, 0.55, "#c3a561");
    p.line([-0.65, 0, 0.79], [-0.06, 0.31, 1.13], "#c3a561", 0.11);
    p.line([-0.06, 0.31, 1.13], [-0.06, 0.31, 0.7], "#4e5854", 0.025);
    for (const y of [-0.31, 0.31])
      p.line([-0.88, y, 0.24], [-0.4, y, 0.24], "#dbbc78", 0.09);
    return;
  }
  if (type === "torpedoBoat") {
    for (const y of [-0.28, 0.28]) {
      p.line([-0.58, y, 0.35], [0.62, y, 0.35], "#454f51", 0.13);
      p.line([0.43, y, 0.35], [0.64, y, 0.35], "#bdc3a9", 0.14);
    }
    return;
  }
  p.cyl(0.48, 0, 0.25, 0.17, 0.14, col, 8, 0.13);
  p.line([0.52, 0, 0.37], [0.92, 0, 0.4], "#586a60", 0.055);
}
function helicopterModel(p, enemy, time, type) {
  const body = enemy ? "#aa7058" : "#708a7c",
    trim = enemy ? "#d69a74" : "#a0bda3";
  // Twin skids, raised tail boom and a glazed two-seat nose.
  for (const y of [-0.31, 0.31]) {
    p.line([-0.53, y, 0.04], [0.58, y, 0.04], "#465950", 0.055);
    p.line([0.58, y, 0.04], [0.67, y, 0.12], "#465950", 0.055);
    for (const x of [-0.33, 0.32])
      p.line([x, y, 0.05], [x, y * 0.62, 0.25], trim, 0.044);
  }
  p.line([-1.23, 0, 0.52], [-0.34, 0, 0.34], body, 0.15);
  p.poly(
    [
      [-1.26, 0, 0.46],
      [-1.34, 0, 0.87],
      [-1.16, 0, 0.81],
      [-1.03, 0, 0.46],
    ],
    trim,
  );
  p.box(-1.1, -0.29, 0.49, 0.22, 0.58, 0.047, body);
  p.box(-0.43, -0.24, 0.22, 0.93, 0.48, 0.33, body);
  p.box(-0.34, -0.19, 0.54, 0.47, 0.38, 0.13, trim);
  p.poly(
    [
      [0.13, -0.24, 0.55],
      [0.15, 0.24, 0.55],
      [0.67, 0.17, 0.37],
      [0.68, -0.17, 0.37],
    ],
    "#8faeb0",
  );
  p.poly(
    [
      [0.16, 0.24, 0.54],
      [0.66, 0.17, 0.37],
      [0.57, 0.19, 0.25],
      [0.16, 0.25, 0.33],
    ],
    "#455c63",
  );
  p.box(-0.13, -0.47, 0.28, 0.44, 0.14, 0.12, body);
  p.box(-0.13, 0.33, 0.28, 0.44, 0.14, 0.12, body);
  p.cyl(-0.04, 0, 0.65, 0.055, 0.13, "#485449", 6);
  if (type === "medevac") {
    for (const y of [-0.42, 0.26]) {
      p.box(-0.38, y, 0.23, 0.78, 0.16, 0.25, "#d2cfb8");
      p.box(-0.13, y - 0.01, 0.24, 0.13, 0.18, 0.25, "#61978b");
    }
  }
  if (type === "gunship") {
    p.box(-0.25, -0.71, 0.35, 0.49, 1.42, 0.09, body);
    for (const y of [-0.72, 0.53])
      p.box(-0.32, y, 0.23, 0.68, 0.19, 0.17, trim);
    p.cyl(0.46, 0, 0.13, 0.13, 0.11, body, 8);
    p.line([0.45, 0, 0.17], [0.89, 0, 0.17], "#485449", 0.065);
  }
  const angle = p.rot;
  p.rot += time * 16 + 0.38;
  for (let i = 0; i < 4; i++) {
    p.poly(
      [
        [0.04, -0.035, 0.79],
        [1.13, -0.075, 0.78],
        [1.23, 0.023, 0.78],
        [0.04, 0.045, 0.79],
      ],
      "#454f48",
    );
    p.rot += Math.PI / 2;
  }
  p.rot = angle;
}
function transportModel(p, enemy, time) {
  const body = enemy ? "#a17058" : "#7e8b67",
    trim = enemy ? "#ca9773" : "#b0b898";
  for (const y of [-0.29, 0.29])
    for (const x of [-0.57, 0.49])
      p.box(x, y - 0.055, 0.03, 0.2, 0.11, 0.17, "#38443d");
  p.box(-0.81, -0.31, 0.18, 1.55, 0.62, 0.42, body);
  p.box(0.49, -0.27, 0.45, 0.37, 0.54, 0.19, "#657f83");
  p.box(-0.75, -0.27, 0.6, 1.39, 0.54, 0.08, trim);
  for (const y of [-0.321, 0.308])
    for (const x of [-0.51, -0.18, 0.15])
      p.box(x, y, 0.39, 0.17, 0.016, 0.13, "#3f5659");
  for (const x of [-0.66, 0.58]) {
    const h = x < 0 ? 0.95 : 0.79;
    p.cyl(x, 0, 0.67, 0.095, h - 0.67, trim, 8);
    for (let i = 0; i < 3; i++) {
      const a = time * (x < 0 ? 14 : -14) + (i * Math.PI * 2) / 3;
      p.line(
        [x, 0, h],
        [x + 0.86 * Math.cos(a), 0.86 * Math.sin(a), h],
        "#3d4944",
        0.065,
      );
    }
  }
}
function aircraftModel(p, type, enemy) {
  const strike = type === "strikeJet",
    color = enemy ? "#aa7861" : strike ? "#7e8b78" : "#83999b";
  const trim = enemy ? "#dab296" : "#b9c9ba",
    wing =
      type === "bomber" ? 1.5 : type === "maritimePlane"
        ? 1.27
        : strike || type === "twinTail"
          ? 1.08
          : 0.83;
  for (const side of [-1, 1]) {
    p.poly(
      [
        [0.4, side * 0.11, 0.3],
        [type === "maritimePlane" ? 0.18 : -0.39, side * wing, 0.25],
        [-0.67, side * wing, 0.24],
        [-0.54, side * 0.11, 0.29],
      ],
      color,
    );
    p.poly(
      [
        [-0.58, side * 0.07, 0.32],
        [-0.99, side * 0.46, 0.32],
        [-1.03, side * 0.14, 0.34],
      ],
      trim,
    );
    if (type === "bomber")
      for (const offset of [0.55, 1.05]) p.box(-0.49, side * offset - 0.085, 0.16, 0.58, 0.17, 0.2, trim);
    if (strike)
      p.line(
        [-0.33, side * 0.61, 0.2],
        [0.23, side * 0.61, 0.2],
        "#54655b",
        0.105,
      );
  }
  p.box(-0.88, -0.115, 0.23, 1.45, 0.23, 0.18, color);
  p.poly(
    [
      [0.54, -0.115, 0.4],
      [1.13, 0, 0.29],
      [0.54, 0.115, 0.4],
    ],
    trim,
  );
  p.box(0.08, -0.095, 0.41, 0.42, 0.19, 0.1, "#4e6c74");
  if (type === "maritimePlane") {
    for (const side of [-1, 1]) {
      p.box(-0.29, side * 0.55 - 0.08, 0.19, 0.54, 0.16, 0.21, color);
      p.line(
        [0.28, side * 0.55 - 0.23, 0.29],
        [0.28, side * 0.55 + 0.23, 0.29],
        "#465b61",
        0.035,
      );
    }
    p.cyl(-0.18, 0, 0.41, 0.22, 0.09, trim, 10);
  }
  for (const y of type === "twinTail" ? [-0.2, 0.2] : [0])
    p.poly(
      [
        [-0.9, y, 0.4],
        [-0.95, y * 1.6, 0.79],
        [-0.65, y * 1.6, 0.64],
        [-0.48, y, 0.4],
      ],
      trim,
    );
}
function armoredCarModel(p, type, enemy, aim = p.rot) {
  const turn = aim - p.rot,
    along = Math.cos(turn),
    across = Math.sin(turn);
  const flak = type === "flakCarrier",
    color = enemy ? "#d17c5b" : "#62988e";
  p.shadow(1.07, 0.63);
  for (const y of [-0.29, 0.29])
    for (const x of flak ? [-0.44, -0.09, 0.36] : [-0.39, 0.33])
      p.box(x - 0.11, y - 0.055, 0.035, 0.23, 0.11, 0.24, "#37433f");
  p.box(-0.57, -0.265, 0.18, 1.15, 0.53, 0.23, color);
  p.box(0.1, -0.22, 0.4, 0.31, 0.44, 0.16, "#344952");
  p.box(0.09,-0.22,0.56,0.23,0.44,0.045,color);
  p.box(-0.29,-0.24,0.41,0.11,0.48,0.03,enemy ? "#ff8765" : "#87e7d4");
  for (const y of [-0.21,0.12]) p.box(0.58,y,0.33,0.03,0.09,0.05,"#ffdc8a");
  if (flak) {
    p.cyl(-0.22, 0, 0.41, 0.25, 0.19, color, 8);
    for (const y of [-0.14, 0.14])
      p.line(
        [-0.2 - y * across, y * along, 0.55],
        [-0.2 + 0.61 * along - y * across, 0.61 * across + y * along, 0.92],
        "#46564f",
        0.075,
      );
  } else {
    p.box(-0.29, -0.22, 0.4, 0.4, 0.44, 0.19, color);
    p.line([-0.41, 0.13, 0.41], [-0.5, 0.13, 0.89], "#54635b", 0.028);
    p.line(
      [-0.1, 0, 0.65],
      [-0.1 + 0.5 * along, 0.5 * across, 0.65],
      "#49564c",
      0.06,
    );
  }
}
function infantryModel(p, type, enemy = false, stride) {
  const c = enemy ? "#b46850" : "#48776d";
  p.shadow(0.34, 0.26);
  const walking = stride !== undefined;
  const wave = walking ? Math.sin(stride) : 0;
  const rise = walking ? Math.abs(Math.cos(stride)) * 0.033 : 0;
  // Draw the far leg first. The planted boot sweeps back while the other
  // clears the ground, bending at the knee as it moves past the hip.
  const near = Math.cos(p.rot) > Math.sin(p.rot) ? 1 : -1;
  p.c.save();
  p.c.lineCap = "round";
  for (const side of [-near, near]) {
    const y = side * 0.076;
    const swing = walking && side * Math.cos(stride) > 0;
    const reach = !walking ? side * 0.055 : swing
      ? side * wave * 0.177
      : side * Math.asin(wave) * 0.354 / Math.PI;
    const lift = walking ? Math.max(0, side * Math.cos(stride)) * 0.094 : 0;
    const knee = [reach * 0.48 + 0.025 + lift * 0.81, y, 0.145 + lift * 0.52];
    p.line([0, y, 0.255 + rise], knee, side === near ? "#526452" : "#3f5149", 0.108);
    p.line(knee, [reach, y, lift + 0.033], "#38493f", 0.084);
    p.box(reach - 0.047, y - 0.046, lift, 0.145, 0.092, 0.063, "#293530");
  }
  p.elevation += rise;
  for (const side of [-1, 1]) {
    const y = side * 0.143;
    const elbow = [0.016 - side * wave * 0.079, y, 0.271];
    p.line([0, y, 0.41], elbow, c, 0.074);
    p.line(elbow, [0.128, y, 0.35], "#948b6b", 0.057);
  }
  p.c.restore();
  p.box(-0.11, -0.14, 0.22, 0.23, 0.28, 0.25, c);
  p.box(-0.17, -0.1, 0.27, 0.08, 0.21, 0.19, "#777d64");
  p.cyl(0, 0, 0.46, 0.089, 0.085, "#b09875", 7);
  p.cyl(-0.008, 0, 0.52, 0.12, 0.078, c, 8, 0.09);
  for (const y of [-0.17,0.118]) p.box(-0.09,y,0.34,0.18,0.057,0.083,enemy ? "#ff8959" : "#73ddd3");
  if (type === "surgeon") {
    p.box(-0.23, -0.13, 0.27, 0.15, 0.26, 0.25, "#d8dac9");
    p.box(-0.2, 0.13, 0.32, 0.11, 0.03, 0.11, "#5a9c8d");
    p.box(0.03, 0.13, 0.2, 0.21, 0.12, 0.16, "#92b9aa");
    p.cyl(0, 0, 0.57, 0.1, 0.025, "#c8d7c6", 8);
  } else if (type === "breacher") {
    p.box(0.08, -0.17, 0.17, 0.09, 0.28, 0.32, "#647268");
    p.box(0.12, -0.14, 0.41, 0.07, 0.21, 0.045, "#9fada0");
    p.line([0.03, 0.13, 0.34], [0.33, 0.13, 0.35], "#505e50", 0.07);
  } else if (type === "skirmisher") {
    p.cyl(0, 0, 0.55, 0.11, 0.04, "#969e74", 8);
    p.line([-0.13, -0.09, 0.39], [-0.17, -0.1, 0.7], "#4e5e51", 0.017);
    p.line([0.02, 0.1, 0.36], [0.27, 0.1, 0.34], "#4e5d50", 0.043);
  } else if (type === "aaTrooper") {
    for (const y of [0.08, 0.18])
      p.line([-0.24, y, 0.38], [0.3, y, 0.61], "#717966", 0.075);
    p.box(-0.2, -0.12, 0.24, 0.12, 0.23, 0.2, "#8b9076");
  } else if (type === "mechanic") {
    p.box(-0.21, -0.13, 0.25, 0.14, 0.29, 0.17, "#93784e");
    p.box(0.08, 0.13, 0.19, 0.2, 0.11, 0.14, "#a99363");
    p.line([0.02, 0.14, 0.37], [0.25, 0.17, 0.43], "#bdc2af", 0.045);
    p.cyl(0, 0, 0.55, 0.12, 0.06, "#b3a06d", 8);
  } else if (type === "medic") {
    p.box(-0.22, -0.12, 0.28, 0.13, 0.25, 0.19, "#d7cda9");
    p.box(-0.15, 0.15, 0.28, 0.14, 0.07, 0.16, "#abc5a1");
    p.cyl(0, 0, 0.562, 0.1, 0.027, "#c3cfac", 8);
  } else if (type === "rocketeer") {
    p.line([-0.19, 0.13, 0.43], [0.45, 0.13, 0.46], "#5a604c", 0.105);
    p.line([0.33, 0.13, 0.455], [0.44, 0.13, 0.46], "#a59a6e", 0.12);
  } else if (type === "marksman") {
    p.cyl(0, 0, 0.53, 0.14, 0.07, "#728263", 9);
    p.line([-0.13, 0.13, 0.37], [0.57, 0.13, 0.38], "#465447", 0.045);
    p.box(0.07, 0.09, 0.41, 0.16, 0.075, 0.045, "#687662");
  } else if (type === "gunner") {
    p.box(-0.15, -0.16, 0.27, 0.26, 0.32, 0.18, "#586652");
    p.line([0.02, 0.14, 0.33], [0.47, 0.14, 0.34], "#36453c", 0.072);
    p.box(0.06, 0.11, 0.22, 0.12, 0.12, 0.14, "#aa996b");
  } else p.line([0.03, 0.12, 0.37], [0.34, 0.12, 0.38], "#394640", 0.047);
  p.elevation -= rise;
}
function rock(p, x, y, r, seed, col) {
  let rand = random(seed * 931 + 1),
    pts = [],
    tops = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    let a = ((i + rand() * 0.36) / n) * 6.283,
      s = r * (0.8 + rand() * 0.3);
    pts.push([x + Math.cos(a) * s, y + Math.sin(a) * s, 0.016]);
    tops.push([
      x + Math.cos(a) * s * 0.58 - 0.05 * r,
      y + Math.sin(a) * s * 0.55,
      r * (0.55 + rand() * 0.51),
    ]);
  }
  let cap = [x - r * 0.07, y - r * 0.1, r * 0.96];
  for (let i = 0; i < n; i++) {
    let j = (i + 1) % n;
    if (p.point(...pts[j])[0] < p.point(...pts[i])[0])
      p.poly([pts[i], pts[j], tops[j], tops[i]], tone(col, 0.62 + i * 0.033));
  }
  for (let i = 0; i < n; i++)
    p.poly([tops[i], tops[(i + 1) % n], cap], tone(col, 0.84 + i * 0.039));
}
function pine(p, height, seed) {
  let r = random(seed),
    w = height * (0.19 + r() * 0.045);
  p.shadow(w*2, w*2);
  p.poly(
    [[-w*0.45,0], [w*0.45,-w*0.6], [height*0.45,-w*1.3],
     [height*0.8,-height*0.19], [height*0.35,w*0.46]],
    "#142e324d",
  );
  p.box(-0.055, -0.055, 0, 0.11, 0.11, height * 0.35, "#746a51");
  const colors = ["#365f4d", "#476f50", "#587b53", "#678b58"];
  const tint = 0.88 + r() * 0.22;
  for (let layer = 0; layer < 4; layer++) {
    let rad = w * (1.14 - layer * 0.22),
      z = height * (0.14 + layer * 0.17);
    let base = [];
    for (let i = 0; i < 7; i++) {
      let a = (i / 7) * 6.28 + seed * 0.36;
      let s = rad * (0.86 + r() * 0.2);
      base.push([s * Math.cos(a), s * Math.sin(a), z + r() * 0.065 * height]);
    }
    for (let i = 0; i < 7; i++) {
      let j = (i + 1) % 7;
      if (p.point(...base[j])[0] < p.point(...base[i])[0])
        p.poly(
          [base[i], base[j], [0, 0, z + height * (0.44 - layer * 0.03)]],
          tone(colors[layer], Math.round((tint - base[i][0] / rad * 0.23) * 12) / 12),
        );
    }
  }
}
function facilityModel(p, type, enemy = false) {
  const trim = enemy ? "#cf6647" : "#359692";
  p.shadow(2.72, 2.08, 0.26);
  const width = type === "infantrySchool" ? 1.94 : 2.68;
  p.box(-width / 2, -1.02, 0, width, 2.04, 0.12, "#a2a38d");
  if (type === "helipad") {
    p.cyl(0.15, 0, 0.13, 0.92, 0.055, "#626e66", 12);
    const stripe = "#e2dfae";
    for (const y of [-0.26, 0.26])
      p.box(-0.21, y - 0.045, 0.188, 0.7, 0.09, 0.015, stripe);
    p.box(0.09, -0.24, 0.189, 0.09, 0.5, 0.015, stripe);
    p.box(-1.18, -0.83, 0.13, 0.48, 0.66, 0.55, "#869386");
    p.box(-1.21, -0.86, 0.69, 0.54, 0.72, 0.07, "#5d716b");
    p.line([-1.06, -0.63, 0.75], [-1.06, -0.63, 1.31], "#57675e", 0.04);
    for (const x of [-1.15, 1.15])
      for (const y of [-0.8, 0.8]) p.cyl(x, y, 0.12, 0.065, 0.1, "#eac77b", 6);
  } else if (type === "armory") {
    p.box(-1.16, -0.77, 0.12, 2.12, 1.44, 0.66, "#717c6c");
    p.box(-1.21, -0.83, 0.77, 2.22, 1.56, 0.14, "#a6a28a");
    for (const x of [-0.94, -0.48, -0.02])
      p.box(x, -0.67, 0.91, 0.28, 1.15, 0.1, "#879180");
    p.box(0.96, -0.49, 0.13, 0.05, 0.87, 0.54, "#465549");
    for (const y of [-0.59, 0.4])
      p.box(1.04, y, 0.12, 0.2, 0.13, 0.22, "#c2a66d");
    crate(p, -0.67, 0.78, 0.12);
  } else if (type === "infantrySchool") {
    p.box(-0.89, -0.85, 0.12, 1.63, 0.93, 0.56, "#8b927c");
    p.box(-0.95, -0.91, 0.68, 1.75, 1.04, 0.095, "#62725d");
    for (const x of [-0.64, -0.06, 0.46]) {
      p.box(x, 0.43, 0.12, 0.07, 0.07, 0.35, "#625e49");
      p.box(x - 0.1, 0.44, 0.43, 0.28, 0.055, 0.24, "#beae83");
    }
  } else if (type === "navalBureau") {
    p.box(-1.21, -0.79, 0.12, 1.04, 1.45, 0.65, "#889898");
    p.box(-1.26, -0.83, 0.76, 1.14, 1.54, 0.09, "#576e76");
    p.box(-0.08, -0.7, 0.12, 1.3, 1.45, 0.15, "#b3baa5");
    p.box(0.02, -0.61, 0.28, 1.1, 1.25, 0.035, "#5a878c");
    p.poly(
      [
        [0.33, -0.38, 0.34],
        [0.76, -0.38, 0.34],
        [0.76, 0.2, 0.34],
        [0.55, 0.43, 0.34],
        [0.33, 0.2, 0.34],
      ],
      "#c9cfbb",
    );
    p.box(0.45, -0.21, 0.34, 0.19, 0.31, 0.11, "#8d9b93");
    p.line([-0.89, 0, 0.85], [-0.89, 0, 1.39], "#56696a", 0.035);
  } else if (type === "avionicsLab") {
    p.box(-1.19, -0.85, 0.12, 2.1, 1.42, 0.64, "#969f95");
    p.box(-1.22, -0.9, 0.76, 2.19, 1.52, 0.1, "#657b75");
    for (let i = 0; i < 5; i++)
      p.box(-1 + i * 0.36, 0.57, 0.39, 0.29, 0.035, 0.23, "#537780");
    p.cyl(-0.62, 0, 0.86, 0.29, 0.18, "#d3d5bb", 12);
    dish(p, 0.48, -0.15, 0.86);
    p.box(0.92, 0.38, 0.13, 0.32, 0.36, 0.41, "#a99b70");
  } else if (type === "refinery") {
    for (const x of [-0.78, -0.12]) {
      p.cyl(x, -0.43, 0.12, 0.31, 1.33, "#c7d1cd");
      for (const z of [0.39, 0.91, 1.39])
        p.cyl(x, -0.43, z, 0.325, 0.07, "#d98539", 12, 0.325, false);
      p.cyl(x, -0.43, 1.45, 0.3, 0.18, "#d8ded3", 12, 0.14);
      p.cyl(x,-0.43,1.63,0.112,0.07,"#526269");
      for (const y of [-0.61,-0.51]) p.line([x+0.3,y,0.18],[x+0.3,y,1.44],"#637780",0.036);
    }
    p.cyl(0.77, -0.38, 0.12, 0.4, 0.75, "#829384");
    p.line([-0.77, -0.44, 1.56], [-0.12, -0.44, 1.56], "#8e9587", 0.09);
    p.cyl(0.77, -0.38, 0.57, 0.405, 0.12, trim, 12, 0.405, false);
    p.cyl(0.77,-0.38,0.87,0.35,0.065,"#b4c1bc");
    p.cyl(0.77,-0.38,0.935,0.13,0.04,"#576a68");
    p.line([0.77,-0.38,0.98],[0.77,0.48,0.98],"#ecac4e",0.065);
    p.line([0.77,0.48,0.98],[0.77,0.48,0.46],"#ecac4e",0.065);
    p.box(-1.14, 0.15, 0.12, 1.12, 0.64, 0.48, "#7e8978");
    p.box(-1.16,0.12,0.55,1.16,0.71,0.06,trim);
    for (let i=0; i<5; i++) p.box(-1.05+i*0.2,0.79,0.28,0.125,0.02,0.15,"#40575d");
    vents(p, -1, 0.25, 0.6, 6);
    p.box(0.22, 0.18, 0.12, 0.71, 0.55, 0.41, "#9c926d");
    p.box(0.18,0.14,0.53,0.79,0.63,0.065,trim);
    for (let i=0; i<4; i++) p.line([0.3+i*0.16,0.77,0.2],[0.36+i*0.16,0.77,0.46],"#ffbe42",0.055);
    for (let i = 0; i < 4; i++)
      p.box(0.62 + i * 0.16, 0.83, 0.13, 0.08, 0.1, 0.025, "#dfbd72");
  } else if (type === "barracks") {
    for (const y of [-0.79, 0.18]) {
      p.box(-1.09, y, 0.12, 2.15, 0.7, 0.47, "#8c9880");
      p.poly(
        [
          [-1.16, y - 0.05, 0.56],
          [1.13, y - 0.05, 0.56],
          [1.13, y + 0.35, 0.88],
          [-1.16, y + 0.35, 0.88],
        ],
        "#7f9178",
      );
      p.poly(
        [
          [-1.16, y + 0.35, 0.88],
          [1.13, y + 0.35, 0.88],
          [1.13, y + 0.75, 0.56],
          [-1.16, y + 0.75, 0.56],
        ],
        "#647963",
      );
      p.poly(
        [
          [1.09, y, 0.56],
          [1.09, y + 0.7, 0.56],
          [1.09, y + 0.35, 0.87],
        ],
        "#a5ae95",
      );
      for (let i = 0; i < 3; i++)
        p.box(-0.92 + i * 0.56, y + 0.7, 0.27, 0.26, 0.02, 0.19, "#455951");
      p.box(1.07, y + 0.24, 0.12, 0.03, 0.25, 0.35, "#515e51");
    }
    p.line([-1.18, 0.86, 0.12], [-1.18, 0.86, 1.48], "#687469", 0.035);
    p.poly(
      [
        [-1.18, 0.86, 1.47],
        [-0.68, 0.86, 1.38],
        [-1.18, 0.86, 1.19],
      ],
      trim,
    );
  } else {
    p.box(-1.15, -0.86, 0.12, 2.28, 1.66, 0.85, "#899483");
    p.box(-1.23, -0.94, 0.94, 2.46, 1.84, 0.13, trim);
    for (let i = 0; i < 3; i++)
      p.box(-1.08 + i * 0.72, -0.71, 1.07, 0.53, 1.38, 0.12, "#9aa797");
    p.box(1.13, -0.62, 0.13, 0.03, 1.1, 0.63, "#485950");
    for (let i = 0; i < 5; i++)
      p.box(1.16, -0.6, 0.23 + i * 0.105, 0.02, 1.06, 0.026, "#959c8c");
    for (let i = 0; i < 5; i++)
      p.box(-0.99 + i * 0.39, 0.81, 0.57, 0.29, 0.03, 0.22, "#405554");
    crate(p, 0.66, 0.69, 0.12);
  }
}
function constructionModel(p, o) {
  const progress = 1 - o.remaining / TYPES[o.type].buildTime,
    top = 0.45 + progress * 0.88;
  p.box(-1.24, -0.92, 0, 2.48, 1.84, 0.14, "#989887");
  p.box(-0.94, -0.64, 0.14, 1.91, 1.25, progress * 0.73, "#848e7d");
  for (const y of [-0.8, 0.8]) {
    for (const x of [-1.13, 0, 1.13])
      p.line([x, y, 0.14], [x, y, top + 0.17], "#bb965f", 0.07);
    p.line([-1.13, y, top], [1.13, y, top], "#a38962", 0.06);
    p.line([-1.13, y, 0.14], [0, y, top], "#a99b7d", 0.045);
    p.line([0, y, top], [1.13, y, 0.14], "#a99b7d", 0.045);
  }
  crate(p, 0.73, 0.56, 0.14);
}
function model(p, type, opts = {}) {
  const tiles = opts.savedTiles || TYPES[type].tiles;
  if (!tiles) {
    const scale = opts.variant === "ironclad" ? 1.1 : opts.variant === "guild" ? 0.88 : 1;
    const deployed = opts.holdingPosition && STANCES[opts.variant]?.[type] && !TYPES[type].naval;
    if (scale === 1 && !deployed) return drawModel(p, type, opts);
    const previous = p.modelSize;
    p.modelSize = {x: scale, y: scale, z: scale};
    if (deployed) {
      const paint = FACTIONS[opts.variant].color;
      for (const x of [-0.45, 0.45]) for (const side of [-1, 1]) {
        p.line([x, side * 0.32, 0.26], [x, side * 0.72, 0.07], "#364348", 0.09);
        p.box(x - 0.12, side * 0.72 - 0.09, 0, 0.24, 0.18, 0.08, paint);
      }
    }
    drawModel(p, type, opts);
    p.modelSize = previous;
    return;
  }
  // Facility models are authored on a 3 × 2 pad; the small school and turret use 2 × 2.
  const baseWidth =
    !opts.remaining && (type === "infantrySchool" || TYPES[type]?.defense) ? 2 : 3;
  const sx = tiles[0] / baseWidth,
    sy = tiles[1] / 2;
  p.modelSize = { x: sx, y: sy, z: Math.sqrt(Math.min(sx, sy)) };
  drawModel(p, type, opts);
  p.modelSize = null;
}
function drawModel(p, type, opts) {
  if (opts.remaining > 0) {
    constructionModel(p, opts);
    return;
  }
  switch (type) {
    case "bastion":
    case "forge":
    case "observatory":
    case "siegeBattery": {
      const color = FACTIONS[TYPES[type].faction].color;
      const steel = opts.team === "enemy" ? "#965e50" : "#526b68";
      const half = type === "siegeBattery" ? 1 : 1.5;
      p.box(-half+0.02,-0.98,0,2*half-0.04,1.96,0.21,"#777f78");
      p.box(-half+0.18,-0.86,0.21,2*half-0.36,1.72,0.78,steel);
      p.box(-half+0.14,-0.9,0.98,2*half-0.28,1.8,0.1,color);
      if (type !== "siegeBattery")
        p.box(1.32,-0.51,0.22,0.04,1.02,0.58,"#27373b");
      if (type === "siegeBattery") {
        const base = p.rot;
        p.cyl(0,0,1.08,0.73,0.2,"#27373b",12);
        p.rot = opts.aimAngle ?? base;
        p.box(-0.68,-0.55,1.28,1.21,1.1,0.43,steel);
        p.box(-0.54,-0.46,1.71,0.85,0.92,0.1,"#bdd2d2");
        for (const y of [-0.34, 0.18]) {
          p.box(0.48,y,1.46,1.39,0.16,0.16,"#27373b");
          p.box(1.55,y-0.02,1.44,0.21,0.2,0.2,color);
        }
        p.rot = base;
      } else if (type === "observatory") {
        // Twin assembly bays with skylights.
        for (const x of [-1.24, 0.04]) {
          p.box(x,-0.78,1.08,1.2,1.56,0.28,steel);
          p.box(x+0.13,-0.62,1.36,0.94,1.24,0.08,"#253d46");
          for (const y of [-0.5,-0.12,0.26])
            p.box(x+0.2,y,1.44,0.8,0.2,0.04,"#9dc6cb");
          p.box(x+0.12,0.86,0.21,0.96,0.04,0.64,"#26363e");
          p.box(x+0.12,0.9,0.85,0.96,0.04,0.08,color);
        }
      } else if (type === "forge") {
        for (const x of [-0.85, -0.18, 0.49]) {
          p.cyl(x,-0.28,1.08,0.25,0.86,"#494a47",8);
          p.cyl(x,-0.28,1.94,0.23,0.1,"#ff9444",8);
        }
      } else {
        for (const x of [-1,1]) for (const y of [-0.57,0.57]) p.cyl(x,y,1.08,0.3,0.48,steel,8);
        p.box(-0.5,-0.15,1.08,1,0.3,0.09,"#fff5dc");
        p.box(-0.15,-0.5,1.08,0.3,1,0.1,"#fff5dc");
      }
      break;
    }
    case "warden":
    case "lifeline":
    case "outrider":
    case "kite":
    case "riveter":
    case "arcRover": {
      const enemy = opts.team === "enemy";
      if (type === "kite") helicopterModel(p, enemy, opts.time || 0, "helicopter");
      else if (type === "outrider" || type === "arcRover")
        armoredCarModel(p, type === "outrider" ? "scoutCar" : "flakCarrier", enemy, opts.aimAngle);
      else tankModel(p, type === "warden" ? "guardTank" : "recoveryCrawler", enemy, opts.aimAngle);
      const color = type === "warden" || type === "lifeline" ? FACTIONS.ironclad.color :
        type === "kite" || type === "outrider" ? FACTIONS.farwatch.color : FACTIONS.guild.color;
      for (const y of [-0.32,0.32]) p.box(-0.43,y,0.43,0.53,0.09,0.13,color);
      if (type === "lifeline") p.cyl(0,0,0.6,0.18,0.18,color,8);
      break;
    }
    case "offshoreMetal":
    case "offshoreOil":
    case "seaRefinery": {
      const metal = type === "offshoreMetal";
      if (opts.built === false) {
        const color = metal ? "#71cbcb" : "#efb15c";
        p.cyl(0, 0, 0, 0.49, 0.19, color, 8);
        tower(p, 0, 0, 0.18, 0.88, 0.26, 0.09, "#435d63");
        p.cyl(0, 0, 1.02, 0.17, 0.15, color, 8);
      } else {
        for (const y of [-0.97, 0.73]) p.box(-1.45, y, 0, 2.9, 0.24, 0.23, "#446b78");
        if (metal) mineModel(p);
        else if (type === "offshoreOil") oilModel(p, opts.time || 0);
        else facilityModel(p, "refinery", opts.team === "enemy");
        for (const x of [-1.28, 1.18]) p.cyl(x, 0.86, 0.19, 0.085, 0.26, "#eabd73");
      }
      break;
    }
    case "refinery":
    case "helipad":
    case "factory":
    case "armory":
    case "infantrySchool":
    case "avionicsLab":
    case "navalBureau":
    case "barracks":
      facilityModel(p, type, opts.team === "enemy");
      if (opts.team === "enemy")
        p.box(0.65, 0.9, 0.12, 0.52, 0.1, 0.18, "#b16e55");
      break;
    case "pylon": {
      const color = opts.team === "enemy" ? "#ac755f" : "#70958b";
      p.box(-0.45, -0.45, 0, 0.9, 0.9, 0.2, "#83948d");
      for (const x of [-0.32, 0.32])
        for (const y of [-0.32, 0.32]) {
          p.line([x, y, 0.2], [x * 0.34, y * 0.34, 1.8], color, 0.09);
          p.line([x, y, 0.22], [-x * 0.65, y * 0.65, 1.02], "#53645e", 0.055);
        }
      p.cyl(0, 0, 1.62, 0.23, 0.22, color, 8);
      p.line([0, 0, 1.8], [0, 0, 2.35], "#596762", 0.07);
      p.cyl(0, 0, 2.25, 0.09, 0.12, "#f4d78b", 8);
      break;
    }
    case "airTurret":
    case "seaTurret":
    case "shoreBattery":
    case "turret": {
      const heading = p.rot,
        col = opts.team === "enemy" ? "#ab8269" : "#859680";
      p.shadow(1.7, 1.6);
      p.box(-0.81, -0.78, 0.02, 1.62, 1.56, 0.2, "#989b89");
      p.cyl(0, 0, 0.22, 0.6, 0.31, "#5e6d61", 8);
      p.rot = opts.aimAngle || 0;
      p.box(-0.4, -0.31, 0.52, 0.74, 0.62, 0.28, col);
      if (type === "seaTurret" || type === "shoreBattery") {
        p.box(0.2, -0.1, 0.62, 1.12, 0.2, 0.19, "#45545b");
        p.cyl(-0.32, 0, 0.8, 0.24, 0.18, "#a1a9a1", 8);
      } else if (type === "airTurret") {
        for (const y of [-0.29, 0.12]) {
          p.box(-0.26, y, 0.8, 0.65, 0.19, 0.22, "#566975");
          p.box(0.27, y, 0.96, 0.24, 0.19, 0.15, "#c2c7aa");
        }
      } else
        for (const y of [-0.15, 0.15])
          p.box(0.24, y - 0.05, 0.62, 0.76, 0.1, 0.1, "#49594c");
      p.rot = heading;
      break;
    }
    case "hq":
      hqModel(p);
      break;
    case "enemyHQ":
      hqModel(p, true);
      break;
    case "metal":
      opts.built === false ? resourceModel(p, type) : mineModel(p);
      break;
    case "oil":
      opts.built === false
        ? resourceModel(p, type)
        : oilModel(p, opts.time || 0);
      break;
    case "truck":
      truckModel(p, opts.cargo && (opts.cargoType || "metal"), opts.team === "enemy");
      break;
    case "shipyard":
      shipyardModel(p, opts.built !== false, opts.team === "enemy");
      break;
    case "carrier":
    case "landingShip":
    case "seaHauler":
    case "patrolBoat":
    case "frigate":
    case "destroyer":
    case "leviathan":
    case "battleship":
    case "cutter":
    case "rocketBarge":
    case "missileCruiser":
    case "monitor":
    case "torpedoBoat":
    case "tender":
      boatModel(
        p,
        opts.team === "enemy",
        opts.goal,
        type,
        opts.passengers?.length ?? (type === "carrier" ? 2 : 0),
        opts.cargo,
      );
      break;
    case "colossus": {
      const plate = opts.team === "enemy" ? "#ad7964" : "#849787";
      p.shadow(2,1.35);
      for (const y of [-0.64,0.33]) p.box(-0.97,y,0.08,1.94,0.32,0.34,"#414b47");
      p.box(-0.91,-0.49,0.39,1.82,0.98,0.29,plate);
      const hull = p.rot;
      p.rot = opts.aimAngle ?? hull;
      p.cyl(0,0,0.68,0.43,0.25,plate,8);
      p.box(0,-0.17,0.75,1.18,0.34,0.25,"#556360");
      for (const x of [0.5,0.7,0.9]) p.box(x,-0.19,0.74,0.1,0.38,0.28,"#d7b06c");
      p.rot = hull;
      break;
    }
    case "aegis": {
      const plate = opts.team === "enemy" ? "#aa7869" : "#788f98";
      p.box(-0.85,-0.38,0.25,1.85,0.76,0.58,plate);
      p.box(0.46,-0.31,0.75,0.46,0.62,0.14,"#8dc6d0");
      for (const x of [-0.65,0.62]) for (const y of [-0.87,0.87]) {
        p.line([x,0,0.53],[x,y,0.5],plate,0.15);
        p.cyl(x,y,0.39,0.38,0.19,"#465861",12);
        p.cyl(x,y,0.59,0.26,0.06,"#9eddd6",12);
      }
      p.cyl(-0.15,0,0.84,0.27,0.19,"#80c5b4",8);
      break;
    }
    case "transport":
      transportModel(p, opts.team === "enemy", opts.time || 0);
      break;
    case "interceptor":
    case "maritimePlane":
    case "twinTail":
    case "bomber":
    case "strikeJet":
      if (opts.bank)
        p.bank = { sin: Math.sin(opts.bank), cos: Math.cos(opts.bank) };
      aircraftModel(p, type, opts.team === "enemy");
      p.bank = null;
      break;
    case "scoutCar":
    case "flakCarrier":
      armoredCarModel(p, type, opts.team === "enemy", opts.aimAngle);
      break;
    case "medevac":
    case "gunship":
    case "helicopter":
      helicopterModel(p, opts.team === "enemy", opts.time || 0, type);
      break;
    case "recoveryCrawler":
    case "guardTank":
    case "tankDestroyer":
    case "siegeGun":
    case "lightTank":
    case "heavyTank":
    case "tank":
      tankModel(p, type, opts.team === "enemy", opts.aimAngle);
      break;
    case "infantry":
    case "medic":
    case "mechanic":
    case "rocketeer":
    case "marksman":
    case "surgeon":
    case "aaTrooper":
    case "skirmisher":
    case "breacher":
    case "gunner":
      infantryModel(p, type, opts.team === "enemy", opts.stride);
      break;
  }
}
