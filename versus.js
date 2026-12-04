"use strict";
const versus = (() => {
  const el = (id) => document.getElementById(id);
  const canvas = el("vsMap"),
    ctx = canvas.getContext("2d");
  const colors = ["#94e8be", "#ffac80", "#83c9ff", "#eab0ef"];
  let match,
    seat,
    selection = [],
    painter,
    buttonKey,
    buildMode = "",
    assigning = false,
    notice = "",
    until = 0;
  function message(text) {
    notice = text;
    until = performance.now() + 2200;
  }
  function start(count, localSeat) {
    stop();
    match = new VersusMatch(count);
    seat = localSeat;
    selection = [match.players[seat].hq];
    buttonKey = null;
    buildMode = "";
    assigning = false;
    until = 0;
    el("console").hidden = true;
    el("versus").hidden = false;
    draw();
  }
  function close() {
    match = null;
    el("versus").hidden = true;
    el("console").hidden = false;
  }
  function draw() {
    if (!match || document.hidden) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min((w - 16) / 64, (h - 32) / 34);
    painter = new Painter(ctx, scale, w / 2, h / 2 + 6);
    const p = painter;
    for (let x = -18; x < 18; x += 3)
      for (let y = -18; y < 18; y += 3) {
        p.shape(
          [
            [x, y],
            [x + 3, y],
            [x + 3, y + 3],
            [x, y + 3],
          ].map(([a, b]) => p.screen(a, b)),
          ((x + y) / 3) % 2 ? "#727c5e" : "#788163",
          "#667258",
          0.5,
        );
      }
    for (const d of match.deposits) {
      if (!match.vacant(d)) continue;
      const [x, y] = p.screen(d.x, d.y);
      ctx.beginPath();
      ctx.ellipse(x, y, scale * 0.95, scale * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = d.type === "metal" ? "#254f50" : "#624922";
      ctx.fill();
      ctx.strokeStyle = buildMode === d.type ? "#fff" : "#d3cfaf";
      ctx.stroke();
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText(d.type === "metal" ? "Metal" : "Oil", x, y + 3);
    }
    selection = selection.filter((o) => match.entities.includes(o));
    const sorted = [...match.entities].sort((a, b) => a.x + a.y - b.x - b.y);
    for (const o of sorted) {
      const [sx, sy] = p.screen(o.x, o.y);
      const radius = (TYPES[o.type].trainTime ? 0.8 : 1.9) * scale;
      ctx.beginPath();
      ctx.ellipse(sx, sy, radius, radius * 0.53, 0, 0, 2 * Math.PI);
      ctx.strokeStyle = selection.includes(o) ? "#fff" : colors[o.seat];
      ctx.lineWidth = selection.includes(o) ? 3 : 2;
      ctx.stroke();
      p.x = o.x;
      p.y = o.y;
      p.rot = TYPES[o.type].trainTime ? o.angle : 0;
      p.elevation = unitAltitude(o);
      model(p, o.type, {
        type: o.type,
        team: o.seat === seat ? "ally" : "enemy",
        time: match.time,
        angle: o.angle,
        built: o.built,
        remaining: o.remaining,
        cargo: o.cargo,
      });
      p.elevation = 0;
      if (o.type === "hq" || o.hp < TYPES[o.type].hp) {
        const [x, y] = p.screen(
          o.x,
          o.y,
          unitAltitude(o) + (o.type === "hq" ? 2.7 : 1.2),
        );
        ctx.fillStyle = "#26302b";
        ctx.fillRect(x - 12, y, 24, 3);
        ctx.fillStyle = colors[o.seat];
        ctx.fillRect(x - 12, y, (24 * Math.max(0, o.hp)) / TYPES[o.type].hp, 3);
        if (o.type === "hq") {
          ctx.textAlign = "center";
          ctx.font = "bold 12px sans-serif";
          ctx.fillStyle = "#fff";
          ctx.fillText("P" + (o.seat + 1), x, y - 3);
        }
      }
    }
    for (const s of match.shots) {
      ctx.beginPath();
      ctx.moveTo(...p.screen(s.x, s.y, s.z + 0.5));
      ctx.lineTo(
        ...p.screen(s.target.x, s.target.y, unitAltitude(s.target) + 0.4),
      );
      ctx.strokeStyle = "#ffe49a";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    hud();
  }
  function hud() {
    const player = match.players[seat],
      alive = match.players.filter((p) => p.alive);
    el("vsCommander").textContent =
      "Commander " + (seat + 1) + " · " + alive.length + " HQs standing";
    el("vsCommander").style.color = colors[seat];
    el("vsBalance").textContent =
      Math.floor(player.metal) + " metal · " + Math.floor(player.oil) + " oil";
    el("vsState").textContent = match.finished
      ? player.alive
        ? "Victory! Your HQ is the last standing."
        : alive.length
          ? "Commander " + (match.players.indexOf(alive[0]) + 1) + " wins."
          : "Draw. All headquarters fell."
      : !player.alive
        ? "HQ lost. Spectating the remaining commanders."
        : performance.now() < until
          ? notice
          : assigning
            ? "Click one of your operating mines or oil wells."
            : buildMode === "menu"
              ? "Choose a structure to build."
              : buildMode
                ? TYPES[buildMode].extractionRate
                  ? "Click an empty matching deposit near your base."
                  : "Click open ground within 10 tiles of a completed building."
                : "Build to expand, or select a facility to train units.";
    const o = selection[0],
      queue = o?.queue;
    if (!player.alive || match.finished) {
      buildMode = "";
      assigning = false;
    }
    const detail = o?.remaining
      ? " · " + Math.ceil(o.remaining) + "s to completion"
      : o?.type === "truck"
        ? o.cargo
          ? " · Delivering " + o.cargo + " " + o.cargoType
          : o.job
            ? " · Collecting " + o.job.type
            : " · Automatic dispatch"
        : TYPES[o?.type]?.extractionRate
          ? " · " + Math.floor(o.reserve) + "/160 stored"
          : "";
    el("vsSelection").textContent =
      selection.length > 1
        ? selection.length + " units selected"
        : o
          ? TYPES[o.type].name +
            detail +
            (queue?.length
              ? " · " +
                TYPES[queue[0].type].name +
                " " +
                Math.ceil(queue[0].left) +
                "s · " +
                queue.length +
                "/5"
              : "")
          : "No selection";
    const options = buildMode
      ? VERSUS_BUILDINGS
      : o?.built
        ? VERSUS_ROSTER[o.type] || []
        : [];
    el("vsBuild").disabled = !player.alive || match.finished;
    el("vsBuild").textContent = buildMode ? "Cancel build" : "Build";
    el("vsBuild").setAttribute("aria-expanded", String(!!buildMode));
    const key = [
      o?.id,
      match.finished,
      queue?.length,
      buildMode,
      assigning,
      o?.built,
      ...options.map((type) => affordable(type)),
    ].join("/");
    if (buttonKey !== key) {
      buttonKey = key;
      el("vsProduction").replaceChildren();
      for (const type of options) {
        const b = document.createElement("button"),
          stats = TYPES[type];
        b.textContent = stats.name + " · " + stats.cost.join("/");
        b.title =
          stats.cost[0] +
          " metal, " +
          stats.cost[1] +
          " oil · " +
          (buildMode ? stats.buildTime : stats.trainTime) +
          " seconds";
        b.disabled =
          match.finished ||
          !affordable(type) ||
          (!buildMode && queue?.length >= 5);
        b.onclick = () => {
          if (buildMode) {
            buildMode = type;
            until = 0;
            draw();
          } else coop.submit({ kind: "train", building: o.id, type });
        };
        el("vsProduction").append(b);
      }
      if (!buildMode && o?.type === "truck" && selection.length === 1) {
        for (const label of [
          assigning ? "Cancel route" : "Assign route",
          "Automatic",
        ]) {
          const btn = document.createElement("button");
          btn.textContent = label;
          btn.onclick = () => {
            assigning = label === "Assign route";
            if (label === "Automatic")
              coop.submit({ kind: "route", truck: o.id, site: null });
            until = 0;
            draw();
          };
          el("vsProduction").append(btn);
        }
      }
    }
    el("vsArmy").disabled = !player.alive || match.finished;
  }
  function affordable(type) {
    const [metal, oil] = TYPES[type].cost,
      player = match.players[seat];
    return player.metal >= metal && player.oil >= oil;
  }
  function click(e) {
    if (!match || match.finished || !match.players[seat].alive || !painter)
      return;
    const r = canvas.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    if (buildMode) {
      if (e.button === 2) {
        buildMode = "";
        draw();
        return;
      }
      if (buildMode === "menu") return;
      let pos = painter.groundPoint(x, y);
      if (TYPES[buildMode].extractionRate) {
        pos = match.deposits.find((d) => {
          const [sx, sy] = painter.screen(d.x, d.y);
          return (
            d.type === buildMode &&
            match.vacant(d) &&
            Math.hypot(sx - x, sy - y) < Math.max(9, painter.scale)
          );
        });
        if (!pos) {
          message("Choose a matching empty deposit.");
          draw();
          return;
        }
      }
      coop.submit({ kind: "build", type: buildMode, x: pos.x, y: pos.y });
      return;
    }
    let hit,
      nearest = Infinity;
    for (const o of match.entities) {
      const z = unitAltitude(o) + (TYPES[o.type].trainTime ? 0.35 : 0.65);
      const [sx, sy] = painter.screen(o.x, o.y, z);
      const dist = Math.hypot(sx - x, (sy - y) * 1.35);
      const radius = Math.max(
        8,
        painter.scale * (TYPES[o.type].trainTime ? 0.94 : 1.65),
      );
      if (dist < radius && dist < nearest) {
        nearest = dist;
        hit = o;
      }
    }
    if (assigning) {
      if (
        selection[0]?.type === "truck" &&
        hit?.seat === seat &&
        hit.built &&
        TYPES[hit.type].extractionRate
      ) {
        coop.submit({ kind: "route", truck: selection[0].id, site: hit.id });
        assigning = false;
      } else message("Choose one of your operating mines or wells.");
      draw();
      return;
    }
    if (hit?.seat === seat && e.button !== 2) {
      selection = [hit];
      draw();
      return;
    }
    const army = selection.filter((o) => TYPES[o.type].trainTime);
    if (!army.length) {
      message("Select a unit or use Select army to issue orders.");
      draw();
      return;
    }
    const pos = hit || painter.groundPoint(x, y);
    coop.submit({
      kind: "order",
      units: army.map((o) => o.id),
      target: hit?.id,
      x: bound(pos.x, -18, 18),
      y: bound(pos.y, -18, 18),
    });
  }
  canvas.onclick = click;
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    click(e);
  };
  el("vsBuild").onclick = () => {
    buildMode = buildMode ? "" : "menu";
    assigning = false;
    until = 0;
    draw();
  };
  el("vsArmy").onclick = () => {
    buildMode = "";
    assigning = false;
    selection = match.entities.filter(
      (o) => o.seat === seat && TYPES[o.type].damage && TYPES[o.type].trainTime,
    );
    draw();
  };
  el("vsLobby").onclick = () => coop.show();
  new ResizeObserver(draw).observe(canvas);
  document.addEventListener("visibilitychange", draw);
  return {
    start,
    close,
    draw,
    get match() {
      return match;
    },
    command(sender, cmd, mine) {
      const accepted = match.command(sender, cmd);
      if (mine && cmd.kind === "build") {
        if (accepted) {
          buildMode = "";
          selection = [match.entities[match.entities.length - 1]];
          message(TYPES[cmd.type].name + " construction started.");
        } else
          message("Cannot build here. Check space, build range and resources.");
      } else if (mine && !accepted) message("Order unavailable.");
      draw();
    },
    step() {
      match.tick(0.05);
      draw();
    },
    leave(slot) {
      if (match.finished) return;
      match.eliminate(slot);
      draw();
    },
  };
})();
