"use strict";

const versus = (() => {
  let match = null;
  function finish() {
    if (!match.finished || ended) return;
    const winner = match.players.findIndex((p) => p.alive);
    match.end =
      winner === match.seat
        ? "Victory! Your HQ is the last standing."
        : winner < 0
          ? "Draw"
          : "Commander " + (winner + 1) + " wins";
    for (const key of Object.keys(match.stats.ally))
      match.stats.enemy[key] = match.players.reduce(
        (n, p, i) => n + (i === match.seat ? 0 : p.counters[key]),
        0,
      );
    ended = true;
    stop();
    resultMenu();
  }
  return {
    get match() {
      return match;
    },
    start(count, seat, map, aiCount = 0, factions = []) {
      match = new VersusMatch(count, map, aiCount);
      factions.forEach((id, i) => { match.players[i].hq.faction = id; });
      match.fitArmies();
      for (let i = 0; i < count; i++) match.forSeat(i, () => match.updateSight());
      const terrain = generateTerrain(match);
      match.nav = new Navigation(match, terrain.things);
      for (const u of match.units) Object.assign(u, match.nav.snap(u));
      match.switchSeat(seat);
      enterOperation(match, terrain, { x: match.hq.x, y: match.hq.y, zoom: 1 }, [match.hq]);
    },
    close() {
      match = null;
    },
    command(seat, cmd, mine) {
      if (!match.players[seat]?.alive || match.finished) return;
      match.forSeat(seat, () => applyCoopCommand(cmd, mine));
    },
    step() {
      match.tick(0.05);
      finish();
    },
    leave(seat) {
      if (match.finished) return;
      match.eliminate(seat);
      finish();
    },
  };
})();
