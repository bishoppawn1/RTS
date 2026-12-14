"use strict";

// The host sequences every order and clock tick on the same ordered channel.
// Commander slots stay fixed from deployment until the match ends.
function factionPicker(id, initial, onChange) {
  const row = document.createElement("div");
  row.className = "pressure-setting faction-setting";
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = "Faction";
  const select = document.createElement("select");
  select.id = id;
  const description = document.createElement("small");
  for (const key of FACTION_IDS) select.add(new Option(FACTIONS[key].name, key));
  function show(key) {
    select.value = key;
    const faction = FACTIONS[key];
    const building = TYPES[faction.building];
    row.style.borderColor = faction.color;
    const battery = TYPES[faction.battery];
    const units = building.produces.map(type => TYPES[type].name).join(" and ");
    const ability = battery || building;
    description.textContent = faction.trait + ". " + ability.name + " · " + ability.role + ". " +
      (battery ? building.name + " trains " : "Trains ") + units + ".";
  }
  select.onchange = () => {
    show(select.value);
    onChange?.(select.value);
  };
  row.append(label, select, description);
  show(initial);
  return { row, select, show };
}

const coop = (() => {
  const el = id => document.getElementById(id);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const connections = new Map();
  let peer, uplink, code, host, roster = [], running = false;
  let mode = "versus", map = "fourCorners", seats = [], aiCount = 0;
  for (const [id,op] of Object.entries(VERSUS_MAPS)) {
    const size = op.maxPlayers === 2 ? "2 players" : "2–4 players";
    el("versusMap").add(new Option(op.name + " · " + size, id));
  }
  const capacity = () => mode === "versus" ? VERSUS_MAPS[map].maxPlayers : 4;
  let version = 0, deadline, clock, library;
  const status = text => { el("roomStatus").textContent = text; };
  const choices = new Map();
  const picker = factionPicker("roomFaction", "ironclad", faction => {
    if (running) return;
    if (host) {
      choices.set(peer.id, faction);
      rosterChanged();
    } else uplink?.send({type: "faction", faction});
  });
  el("versusMapField").before(picker.row);
  function factionOf(id) {
    return choices.get(mode === "coop" ? roster[0] : id) || "ironclad";
  }
  function render() {
    picker.select.disabled = running || (!host && mode === "coop");
    picker.show(factionOf(peer?.id));
    el("entry").hidden = !!peer && roster.length > 0;
    el("room").hidden = !el("entry").hidden;
    el("roomCode").textContent = code || "";
    const total = roster.length + aiCount;
    el("roomCount").textContent = total + "/" + capacity();
    el("roomRoster").replaceChildren(...roster.map((id, i) => {
      const li = document.createElement("li");
      const slot = running ? seats.indexOf(id) : i;
      li.textContent = "Commander " + (slot + 1) + (slot === 0 ? " · Host" : "") + (id === peer?.id ? " (you)" : "");
      li.textContent += " · " + FACTIONS[factionOf(id)].name;
      return li;
    }));
    for (let i = 0; i < aiCount; i++) {
      const li = document.createElement("li");
      li.textContent = "Commander " + ((running ? seats.length : roster.length) + i + 1) + " · AI";
      const slot = (running ? seats.length : roster.length) + i;
      li.textContent += " · " + FACTIONS[FACTION_IDS[slot % FACTION_IDS.length]].name;
      el("roomRoster").append(li);
    }
    el("aiControls").hidden = !host || running || mode !== "versus";
    el("addAI").disabled = total >= capacity();
    el("removeAI").disabled = aiCount === 0;
    el("versusMapField").hidden = mode !== "versus";
    for (const option of el("versusMap").options)
      option.disabled = roster.length > VERSUS_MAPS[option.value].maxPlayers;
    el("versusMap").value = map;
    el("versusMapBrief").textContent = VERSUS_MAPS[map]?.versusBrief || "";
    el("versusMap").disabled = !host || running;
    el("lobbyMode").value = mode;
    el("lobbyMode").disabled = !host || running;
    el("deployRoom").textContent = mode === "versus" ? "Start Versus" : "Start Foothold";
    el("deployRoom").disabled = mode === "versus" && roster.length + aiCount < 2;
    el("deployRoom").hidden = !host || running;
    el("leaveRoom").textContent = running ? "Leave match" : "Leave lobby";
    el("multiplayer").textContent = roster.length ? "Lobby · " + total + "/" + capacity() : "Multiplayer";
  }
  function broadcast(message) {
    for (const c of connections.values()) if (c.open) c.send(message);
  }
  function rosterChanged() {
    roster = [peer.id, ...connections.keys()];
    broadcast({type: "roster", roster, mode, map, aiCount, choices: roster.map(factionOf)});
    render();
  }
  function reset(message = "") {
    version++;
    clearTimeout(deadline);
    clearInterval(clock);
    const old = peer, wasRunning = running;
    peer = uplink = null;
    host = running = false;
    roster = [];
    connections.clear();
    choices.clear();
    old?.destroy();
    if (versus.match) versus.close();
    seats = [];
    aiCount = 0;
    mode = "versus";
    map = "fourCorners";
    if (wasRunning) startOperation("foothold", "standard");
    el("createLobby").disabled = el("joinForm").querySelector("button").disabled = false;
    status(message);
    render();
  }
  function show() {
    keys.clear();
    if (!el("lobby").open) el("lobby").showModal();
  }
  function fail(message) { reset(message); show(); }
  function start() {
    running = true;
    seats = [...roster];
    if (mode === "versus") versus.start(seats.length + aiCount, seats.indexOf(peer.id), map, aiCount, seats.map(factionOf));
    else startOperation("foothold", "standard", factionOf(peer.id));
    el("lobby").close();
    status("Match in progress.");
    render();
  }
  function step() {
    if (versus.match) return versus.step();
    if (sim.end) return;
    sim.tick(0.05);
    if (sim.end) { ended = true; stop(); resultMenu(); }
  }
  function commit(command, sender) {
    broadcast({type: "command", command, sender});
    applyOrder(command, sender);
  }
  function applyOrder(command, sender) {
    if (versus.match) versus.command(seats.indexOf(sender), command, sender === peer.id);
    else applyCoopCommand(command, sender === peer.id);
  }
  function incoming(c, generation) {
    c.on("open", () => {
      if (generation !== version) return;
      if (!host || running || 1 + connections.size + aiCount >= capacity() || connections.has(c.peer)) {
        c.send({type: "reject", reason: running ? "The match has already started." : "This lobby is full."});
        setTimeout(() => c.close(), 350);
        return;
      }
      connections.set(c.peer, c);
      rosterChanged();
    });
    c.on("data", m => {
      if (version !== generation || connections.get(c.peer) !== c) return;
      if (!running && mode === "versus" && m?.type === "faction" && FACTION_IDS.includes(m.faction)) {
        choices.set(c.peer, m.faction);
        rosterChanged();
      }
      if (running && m?.type === "command")
        commit(m.command, c.peer);
    });
    c.on("close", () => {
      if (generation !== version || connections.get(c.peer) !== c) return;
      connections.delete(c.peer);
      choices.delete(c.peer);
      if (versus.match) {
        const slot = seats.indexOf(c.peer);
        broadcast({type: "forfeit", slot});
        versus.leave(slot);
      }
      rosterChanged();
    });
  }
  function join(generation) {
    const c = uplink = peer.connect("iron-basin-v13-" + code, {reliable: true, serialization: "json"});
    c.on("data", m => {
      if (version !== generation || !m) return;
      if (m.type === "reject") return fail(m.reason);
      if (m.type === "roster") {
        clearTimeout(deadline);
        roster = m.roster;
        roster.forEach((id, i) => choices.set(id, m.choices[i]));
        aiCount = m.aiCount;
        mode = m.mode;
        map = m.map;
        status(running ? "Match in progress." : "Waiting for the host to start.");
        render();
      }
      if (m.type === "start" && !running) start();
      if (running && m.type === "tick") step();
      if (running && m.type === "command") applyOrder(m.command, m.sender);
      if (versus.match && m.type === "forfeit") versus.leave(m.slot);
    });
    c.on("close", () => { if (generation === version) fail("The host closed the connection."); });
  }
  async function connect(create) {
    const input = el("joinCode").value.trim().toUpperCase();
    if (!create && (input.length !== 6 || [...input].some(ch => !alphabet.includes(ch)))) {
      status("Enter the six-character code shown in the host’s lobby.");
      return;
    }
    reset();
    const generation = version;
    host = create;
    code = create ? [...crypto.getRandomValues(new Uint8Array(6))].map(n => alphabet[n % 32]).join("") : input;
    el("createLobby").disabled = el("joinForm").querySelector("button").disabled = true;
    status(create ? "Creating lobby…" : "Joining lobby…");
    deadline = setTimeout(() => fail("Connection timed out. Check your connection and try again."), 18000);
    try {
      if (!library) library = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "vendor/peerjs-1.5.5.min.js";
        script.onload = resolve;
        script.onerror = () => { library = null; reject(); };
        document.head.append(script);
      });
      await library;
      if (generation !== version) return;
      peer = new Peer(create ? "iron-basin-v13-" + code : undefined);
      peer.on("connection", c => incoming(c, generation));
      peer.on("error", e => {
        if (version !== generation) return;
        fail(e.type === "peer-unavailable" ? "Lobby not found. Check the code with the host." :
          e.type === "unavailable-id" ? "That code is in use. Create a lobby again." : "Could not connect. Try again.");
      });
      peer.on("open", () => {
        if (version !== generation) return;
        if (!create) return join(generation);
        clearTimeout(deadline);
        rosterChanged();
        status("Share the code with your commanders.");
      });
    } catch { if (generation === version) fail("Could not open the multiplayer connection."); }
  }
  el("multiplayer").onclick = show;
  el("closeLobby").onclick = () => el("lobby").close();
  el("lobby").addEventListener("close", () => { if (!roster.length) reset(); });
  el("createLobby").onclick = () => connect(true);
  el("joinForm").onsubmit = e => { e.preventDefault(); connect(false); };
  el("lobbyMode").onchange = () => {
    if (!host || running) return;
    mode = el("lobbyMode").value;
    if (mode !== "versus") aiCount = 0;
    else if (roster.length > capacity()) map = "fourCorners";
    rosterChanged();
  };
  function changeAI(delta) {
    if (!host || running || mode !== "versus") return;
    aiCount = Math.max(0, Math.min(capacity() - roster.length, aiCount + delta));
    rosterChanged();
  }
  el("addAI").onclick = () => changeAI(1);
  el("removeAI").onclick = () => changeAI(-1);
  el("versusMap").onchange = () => {
    if (!host || running) return;
    const chosen = el("versusMap").value;
    if (roster.length > VERSUS_MAPS[chosen].maxPlayers) return render();
    map = chosen;
    aiCount = Math.min(aiCount, capacity() - roster.length);
    rosterChanged();
  };
  el("deployRoom").onclick = () => {
    if (!host || running || (mode === "versus" && roster.length + aiCount < 2)) return;
    broadcast({type: "start"});
    start();
    clock = setInterval(() => { if (versus.match ? !versus.match.finished : !sim.end) { broadcast({type: "tick"}); step(); } }, 50);
  };
  el("leaveRoom").onclick = () => reset("You left the lobby.");
  return {
    get running() { return running; }, show,
    submit(command) {
      if (host) commit(command, peer.id);
      else if (uplink?.open) uplink.send({type: "command", command});
    },
  };
})();
