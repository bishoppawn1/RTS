# Iron Basin

A single-player isometric strategy game about keeping a supply line running while an opposing base builds its own army. Both 80 × 80 maps have distant starting bases and forward clearings with metal and oil that either side can claim.

- [Play Foothold](https://bishoppawn1.github.io/RTS/) to command ground forces and helicopters in the river basin.
- [Play Tidewater](https://bishoppawn1.github.io/RTS/?operation=tidewater) to launch patrol boats and coastal monitors from a shipyard.

Serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/` to play locally. Run `node --test tests/game.test.cjs` for the simulation checks. The [game specification](spec.md) describes controls, costs, production, and the enemy economy.
