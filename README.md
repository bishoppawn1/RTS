# Iron Basin

An isometric strategy game about keeping a supply line running while an opposing base builds its own army. Choose from 16 missions on 224 × 224 battlefields, including eight skirmishes and eight training, challenge and survival operations.

**[Multiplayer](https://bishoppawn1.github.io/RTS/?multiplayer).** Open Multiplayer and choose Create lobby. Share the six-character code with up to three friends. Each friend opens Multiplayer, enters the code, and chooses Join lobby. The host can choose Co-op to start a fresh Foothold match. In co-op, everyone commands the allied army and spends from the same stockpile, with individual cameras, selections and control groups. Keep the host tab open. The lobby closes to new arrivals at deployment, and leaving as host ends the session. Multiplayer uses PeerJS signaling and a WebRTC data connection between browsers.

Choose Versus in the lobby for a two- to four-player free-for-all on Four Corners. Each commander starts with a separate HQ, barracks, factory, helipad, tank, scout car, 420 metal and 100 oil. Each commander also starts with a working metal mine, refinery and hauler. Haulers collect metal and oil from your extractors and credit your stockpile when they unload at your refinery. Open Build to place mines and oil wells on matching deposits, or place refineries and production buildings on clear ground within 10 tiles of a completed friendly structure. Each new refinery supplies one hauler. Train extra haulers at the factory. Select a hauler and choose Assign route to dedicate it to a mine or well, or Automatic to let it choose. Select a facility to buy units, including bombers at the helipad. Select a unit or Select army, then click a destination or enemy. Each commander sees the whole battlefield. Losing an HQ or leaving eliminates that commander. The last HQ standing wins. Keep the host connected through the match.

- [Play Port Meridian](https://bishoppawn1.github.io/RTS/?operation=portMeridian) to take control of the harbor drawbridge.
- [Start Field School](https://bishoppawn1.github.io/RTS/?operation=fieldSchool) for a hands-on tutorial, or [play Last Light](https://bishoppawn1.github.io/RTS/?operation=lastLight) for endless horde defense.
- [Play Foothold](https://bishoppawn1.github.io/RTS/) to command ground forces and helicopters in the river basin.
- [Play Broken Isles](https://bishoppawn1.github.io/RTS/?operation=brokenIsles) to ferry troops and establish island refineries with construction pylons.
- [Play Tidewater](https://bishoppawn1.github.io/RTS/?operation=tidewater) to launch patrol boats and coastal monitors from a shipyard.
- Drive through the red mesa passes in [Switchback](https://bishoppawn1.github.io/RTS/?operation=switchback) or take the eastern highway in [Long Reach](https://bishoppawn1.github.io/RTS/?operation=longreach).
- Sail the central channel in [The Narrows](https://bishoppawn1.github.io/RTS/?operation=narrows) or ferry haulers through the tidal islands in [Saltmarsh](https://bishoppawn1.github.io/RTS/?operation=saltmarsh).

Serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/` to play locally. Run `node --test tests/game.test.cjs` for the simulation checks. The [game specification](spec.md) describes controls, costs, production, and the enemy economy.
