# Iron Basin

A single-player isometric strategy game about keeping a supply line running while an opposing base builds its own army. Choose from 16 missions on 224 × 224 battlefields, including eight skirmishes and eight training, challenge and survival operations.

- [Play Port Meridian](https://bishoppawn1.github.io/RTS/?operation=portMeridian) to take control of the harbor drawbridge.
- [Start Field School](https://bishoppawn1.github.io/RTS/?operation=fieldSchool) for a hands-on tutorial, or [play Last Light](https://bishoppawn1.github.io/RTS/?operation=lastLight) for endless horde defense.
- [Play Foothold](https://bishoppawn1.github.io/RTS/) to command ground forces and helicopters in the river basin.
- [Play Broken Isles](https://bishoppawn1.github.io/RTS/?operation=brokenIsles) to ferry troops and establish island refineries with construction pylons.
- [Play Tidewater](https://bishoppawn1.github.io/RTS/?operation=tidewater) to launch patrol boats and coastal monitors from a shipyard.
- Drive through the red mesa passes in [Switchback](https://bishoppawn1.github.io/RTS/?operation=switchback) or take the eastern highway in [Long Reach](https://bishoppawn1.github.io/RTS/?operation=longreach).
- Sail the central channel in [The Narrows](https://bishoppawn1.github.io/RTS/?operation=narrows) or ferry haulers through the tidal islands in [Saltmarsh](https://bishoppawn1.github.io/RTS/?operation=saltmarsh).

Serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/` to play locally. Run `node --test tests/game.test.cjs` for the simulation checks. The [game specification](spec.md) describes controls, costs, production, and the enemy economy.
