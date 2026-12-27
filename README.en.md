# χώρα · Chora

[中文](README.md) · [Visit the city](https://chora.brothforge.com/) · [Licensing and assets](NOTICE.md) · [Changes](CHANGELOG.md) · [Market guide](https://chora.brothforge.com/market) · [Seal of the Two Shores](SABAOTH.md)

Chora is a three-dimensional city by Brothforge. Walk between storefronts, ride a shuttle across a gap, and take a lift to a second world. The camera follows the party. A shop lights up when the visitor gets close enough to interact. Boarding starts a trip automatically. Walking resumes on a new input at the next stop.

This repository shares Chora’s original software and a runnable **rail example**. The example uses simple procedural geometry and the same movement, boarding and trip-clock modules as the city. The hosted experience uses separate art, motion, audio and editorial content. Visit the site to explore the complete city.

In [the city](https://chora.brothforge.com/), press M or tap the map. Choose the lift at Root Station and teleport to its doors. Step inside to ride up. Follow the rail instead to take the shuttle first. You can also visit [Arcana Arbor](https://arcanaarbor.brothforge.com/) directly.

## Run locally

Use Node.js 24 or later, npm, and a browser that supports WebGL 2 and import maps. Installation downloads a pinned copy of Three.js from npm. The example needs no credentials, cloud account or additional art.

```sh
npm ci --ignore-scripts
npm start
```

Open the [local example](http://127.0.0.1:4177/). To select another port, run `npm start -- 4180`.

1. Hold the forward button, ↑ / → or W / D. Release once aboard.
2. Press forward again after the shuttle stops. Walk into the lift. At the top, descend and walk left to board the return shuttle.
3. Try reversing just before boarding. Drag to look around. Press R to reset.

Touch controls work in mobile browsers. The development server listens on loopback only. For static hosting, run `npm run build` and serve only `dist/` over HTTP, retaining the license files inside.

## Explore the source

- [The example journey](example/ride.mjs) joins walking, travel, arrival and return.
- [Station input](preview/root-approach.mjs) handles turns, braking and boarding at the threshold.
- [Route clock](preview/route.mjs) and [vehicle motion](preview/transit.mjs) drive both the city and the example.
- [The city client](preview/journey.mjs) coordinates controls, camera, sound and scene changes.
- [The lift client](preview/arbor.mjs) and [the gateway](edge/portal.mjs) pin a manifest for the duration of a trip and check file integrity.

Run `npm test` to check both directions of travel, reversals, byte ranges, the integration contract and database separation. `npm run check` also builds the example. Node may report experimental SQLite and VM Modules warnings.

## Distribution

The `preview/` directory contains city client source for study and reuse. Interfaces marked `Asset boundary` stand in for private samples, displays and artwork. Opening that directory will not recreate the production city. Arcana Arbor is maintained separately. Only Chora’s side of the integration is included.

The [Worker factory](edge/worker.mjs) expects a host-provided resource manifest, static binding and separate databases initialized from [schema.sql](edge/schema.sql). Preview uses `TRIAL` with `TRIAL_HOST`. Production uses only `LIVE`. The rail example runs independently of these services.

The [MIT license](LICENSE) covers Chora’s own code. Read the [bilingual notice](NOTICE.md) for the boundaries on marks, assets and third-party work.
