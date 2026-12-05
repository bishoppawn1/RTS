// A half-tile navigation grid keeps vehicles on passable ground. Road cells have
// a lower travel cost so regular hauling routes prefer the prepared tracks.
class Navigation {
  constructor(sim, scenery) {
    this.sim = sim;
    this.scenery = scenery;
    this.size = MAP.size * 2 + 1;
    this.waterCost = new Uint8Array(this.size ** 2);
    this.deepWaterCost = new Uint8Array(this.size ** 2);
    this.terrainCost = this.makeTerrainCost();
    this.waterTerrain = this.waterCost.slice();
    this.deepWaterTerrain = this.deepWaterCost.slice();
    this.cost = new Float32Array(this.terrainCost.length);
    this.version = 0;
    this.rebuild();
  }
  index(x, y) {
    return y * this.size + x;
  }
  cell(p) {
    return this.index(
      bound(Math.round((p.x - MAP.left) * 2), 0, this.size - 1),
      bound(Math.round((p.y - MAP.top) * 2), 0, this.size - 1),
    );
  }
  position(i) {
    return {
      x: MAP.left + (i % this.size) / 2,
      y: MAP.top + Math.floor(i / this.size) / 2,
    };
  }
  makeTerrainCost() {
    const cost = new Float32Array(this.size ** 2);
    for (let i = 0; i < cost.length; i++) {
      const { x, y } = this.position(i);
      const operation = this.sim.operation;
      if (onMesa(x, y, operation)) continue;
      if (operation.coastal && inWater(x, y, operation, 0.65)) {
        this.waterCost[i] = 1;
        if (
          inWater(x, y, operation, 3.2) &&
          x <= MAP.right - 3 &&
          y >= MAP.top + 3 &&
          y <= MAP.bottom - 3
        )
          this.deepWaterCost[i] = 1;
      }
      if (
        inWater(x, y, operation, -0.13) &&
        (operation.coastal || operation.lakes ||
          Math.abs(y - BRIDGE.y) > BRIDGE.halfWidth ||
          Math.abs(x - BRIDGE.x) > BRIDGE.halfLength)
      )
        continue;
      cost[i] = 1.35;
    }
    // Rasterize only the cells beside each road segment on the larger maps.
    for (const path of this.sim.operation.roads) {
      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1], b = path[j];
        const left = Math.max(MAP.left * 2, Math.floor(Math.min(a[0], b[0]) * 2) - 1);
        const right = Math.min(MAP.right * 2, Math.ceil(Math.max(a[0], b[0]) * 2) + 1);
        const top = Math.max(MAP.top * 2, Math.floor(Math.min(a[1], b[1]) * 2) - 1);
        const bottom = Math.min(MAP.bottom * 2, Math.ceil(Math.max(a[1], b[1]) * 2) + 1);
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const cell = this.index(x - MAP.left * 2, y - MAP.top * 2);
            if (cost[cell] && segmentDistance(x / 2, y / 2, a, b) < 0.48) cost[cell] = 1;
          }
      }
    }
    for (const o of this.scenery)
      if (o.type === "pine" || (o.type === "rock" && o.h > 0.45))
        cost[this.cell(o)] = 0;
    return cost;
  }
  rebuild() {
    this.bridgeLanes = new Map();
    this.groundRegions = null;
    this.waterRegions = null;
    this.version++;
    this.waterCost.set(this.waterTerrain);
    this.deepWaterCost.set(this.deepWaterTerrain);
    this.cost.set(this.terrainCost);
    const port = this.sim.operation.port;
    if (port) {
      if (!this.sim.hq.bridgeRaised) {
        for (const r of bridgeSpans(port)) {
          this.blockFootprint(this.cost, r, r.w, r.d, 1);
          this.blockFootprint(this.waterCost, r, r.w + 2, r.d);
          this.blockFootprint(this.deepWaterCost, r, r.w + 2, r.d);
        }
      }
      for (const r of port.warehouses) this.blockFootprint(this.cost, r, r.w, r.d);
      this.blockFootprint(this.cost, port.house, 1.8, 1.3);
      if (port.eastHouse) this.blockFootprint(this.cost, port.eastHouse, 1.8, 1.3);
    }
    for (const s of this.sim.structures) {
      const base = s === this.sim.hq || s === this.sim.enemy;
      if (!s.built && !s.remaining && !base) continue;
      const [w, d] =
        s.savedTiles ||
        TYPES[s.type].tiles ||
        (base ? [3.4, 2.84] : [2.76, 2.06]);
      this.blockFootprint(this.cost, s, w, d);
      if (TYPES[s.type].offshore || (TYPES[s.type].amphibious && inWater(s.x,s.y,this.sim.operation))) {
        this.blockFootprint(this.waterCost, s, w + 1, d + 1);
        this.blockFootprint(this.deepWaterCost, s, w + 5.8, d + 5.8);
      }
    }
    if (port?.alleys.length) {
      this.infantryCost = this.cost.slice();
      for (const r of port.alleys) this.blockFootprint(this.cost, r, r.w, r.d);
    }
  }
  groundRegion(point) {
    this.groundRegions ||= new Int32Array(this.cost.length);
    return this.connectedRegion(point, this.cost, this.groundRegions);
  }
  waterRegion(point) {
    this.waterRegions ||= new Int32Array(this.waterCost.length);
    return this.connectedRegion(point, this.waterCost, this.waterRegions);
  }
  connectedRegion(point, grid, regions) {
    const cell = this.cell(point);
    if (!grid[cell]) return null;
    if (regions[cell]) return regions[cell];
    // Diagonal movement cannot cut corners, so cardinal neighbors identify each connected region.
    const label = cell + 1,
      open = [cell],
      width = this.size;
    regions[cell] = label;
    for (let i = 0; i < open.length; i++) {
      const at = open[i],
        x = at % width;
      for (const next of [
        at - width,
        at + width,
        x ? at - 1 : -1,
        x + 1 < width ? at + 1 : -1,
      ]) {
        if (!grid[next] || regions[next]) continue;
        regions[next] = label;
        open.push(next);
      }
    }
    return label;
  }
  bridgeLane(dir) {
    if (!this.bridgeLanes.has(dir)) {
      const y = BRIDGE.y - dir * 0.68,
        bank = BRIDGE.halfLength + 0.85;
      this.bridgeLanes.set(dir, {
        entry: this.snap({ x: BRIDGE.x - dir * bank, y }),
        exit: this.snap({ x: BRIDGE.x + dir * bank, y }),
      });
    }
    return this.bridgeLanes.get(dir);
  }
  blockFootprint(grid, s, w, d, value = 0) {
    // Cells precisely on the footprint boundary remain traversable.
    const left = Math.max(0, Math.floor((s.x - w / 2 - MAP.left) * 2) + 1);
    const right = Math.min(this.size, Math.ceil((s.x + w / 2 - MAP.left) * 2));
    const top = Math.max(0, Math.floor((s.y - d / 2 - MAP.top) * 2) + 1);
    const bottom = Math.min(this.size, Math.ceil((s.y + d / 2 - MAP.top) * 2));
    for (let y = top; y < bottom; y++)
      grid.fill(value, this.index(left, y), this.index(right, y));
  }
  nearest(i, cost = this.cost) {
    if (cost[i]) return i;
    let best = null,
      shortest = Infinity;
    const sx = i % this.size,
      sy = Math.floor(i / this.size);
    for (let y = 0; y < this.size; y++) {
      const dy = (y - sy) ** 2;
      if (dy > shortest) continue;
      for (let x = 0; x < this.size; x++) {
        const k = this.index(x, y);
        if (!cost[k]) continue;
        const d = (x - sx) ** 2 + dy;
        if (d < shortest) {
          best = k;
          shortest = d;
        }
      }
    }
    return best;
  }
  gridFor(unit) {
    if (this.infantryCost && TYPES[unit.type].infantry) return this.infantryCost;
    if (TYPES[unit.type].hullLength) return this.deepWaterCost;
    return TYPES[unit.type].naval ? this.waterCost : this.cost;
  }
  snap(point, cost = this.cost) {
    const i = this.cell(point);
    if (cost[i]) return point;
    const nearest = this.nearest(i, cost);
    return nearest === null ? point : this.position(nearest);
  }
  clearSegment(a, b, grid) {
    const steps = Math.ceil(distance(a, b) * 6);
    let previous = this.cell(a);
    for (let i = 1; i <= steps; i++) {
      const next = this.cell({
        x: a.x + ((b.x - a.x) * i) / steps,
        y: a.y + ((b.y - a.y) * i) / steps,
      });
      if (!grid[next]) return false;
      const dx = (next % this.size) - (previous % this.size);
      if (
        dx &&
        Math.abs(next - previous) > 1 &&
        (!grid[previous + dx] || !grid[next - dx])
      )
        return false;
      previous = next;
    }
    return true;
  }
  route(u, goal, traffic = false, cost = this.gridFor(u)) {
    const port = this.sim.operation.port;
    if (port?.eastHouse) {
      const water = TYPES[u.type].naval;
      const blocked = water ? !this.sim.hq.bridgeRaised : this.sim.hq.bridgeRaised;
      const axis = water ? "y" : "x";
      if (!water && port.spans && blocked &&
          islandRegion(u, this.sim.operation) !== islandRegion(goal, this.sim.operation)) return [];
      if (blocked && (u[axis]-port.deck[axis]) * (goal[axis]-port.deck[axis]) < 0 &&
          (water || riverSide(u,this.sim.operation) * riverSide(goal,this.sim.operation) === -1)) return [];
    }
    const congestion = traffic ? new Map() : null;
    if (traffic) {
      // Penalize occupied cells instead of closing a narrow bridge or loading bay.
      for (const peer of this.sim.units) {
        if (
          peer === u ||
          peer.type === "truck" ||
          TYPES[peer.type].altitude ||
          !!TYPES[peer.type].naval !== !!TYPES[u.type].naval ||
          distance(u, peer) > 6
        )
          continue;
        const clearance = unitRadius(u.type) + unitRadius(peer.type);
        const radius = Math.ceil(clearance * 2);
        const center = this.cell(peer);
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) {
            const k = center + y * this.size + x;
            if (cost[k] && distance(this.position(k), peer) < clearance + 0.15)
              congestion.set(k, (congestion.get(k) || 0) + 9);
          }
      }
    }
    const from = this.nearest(this.cell(u), cost),
      raw = this.cell(goal),
      to = this.nearest(raw, cost);
    if (from === null || to === null) return [];
    // A labeled landmass is fully explored, so a cross-island order can fail immediately.
    if (cost === this.cost && this.groundRegions && this.groundRegions[from] !== this.groundRegions[to]) return [];
    const prior = new Int32Array(cost.length).fill(-1),
      g = new Float32Array(cost.length).fill(Infinity),
      closed = new Uint8Array(cost.length);
    const queue = [{ i: from, f: 0 }],
      n = this.size,
      end = this.position(to);
    g[from] = 0;
    // The small local frontiers make a linear minimum lookup sufficient.
    while (queue.length) {
      let best = 0;
      for (let j = 1; j < queue.length; j++)
        if (queue[j].f < queue[best].f) best = j;
      const at = queue[best].i;
      queue[best] = queue[queue.length - 1];
      queue.pop();
      if (at === to) break;
      if (closed[at]) continue;
      closed[at] = 1;
      const x = at % n,
        y = Math.floor(at / n);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        let nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const next = this.index(nx, ny);
        if (closed[next] || !cost[next]) continue;
        if (dx && dy && (!cost[at + dx] || !cost[at + dy * n])) continue;
        const stepCost = cost[next] + (congestion?.get(next) || 0);
        let score = g[at] + (dx && dy ? 1.414 : 1) * stepCost;
        if (score >= g[next]) continue;
        g[next] = score;
        prior[next] = at;
        queue.push({
          i: next,
          f: score + distance(this.position(next), end) * 2,
        });
      }
    }
    let steps = [];
    if (from !== to && prior[to] < 0) return steps;
    for (let i = to; i !== from; i = prior[i]) steps.push(this.position(i));
    steps.reverse();
    if (raw === to) steps.push({ x: goal.x, y: goal.y });
    else if (!steps.length) steps.push(end);
    return steps;
  }
}
