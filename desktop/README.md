# RutaViva Desktop (preview)

Mac Apple Silicon, Mac Intel and Windows x64. The original web app stays available at https://sebaaragon1977.github.io/Planes-de-ciclismo-by-Seba-Aragon/.

Downloads: https://github.com/sebaaragon1977/Planes-de-ciclismo-by-Seba-Aragon/releases (look for desktop-v releases).

The installer bundles the tracked routes, JavaScript, models and textures. It serves assets from a loopback-only HTTP server, preserving Web APIs and a persistent local profile. Remote map/elevation tiles, cloud accounts, rankings, multiplayer, AI and weather may require internet. Browser local storage does not automatically migrate. Test hardware and authentication before depending on this preview.

Build locally: from the repository root, run `cd desktop && npm install && npm test && npm run dist`. Requires Node 24 and native build platform. For development run `npm start`.

GitHub Actions creates Mac DMGs and a Windows NSIS EXE. Bump version in desktop/package.json on future releases, then push to main or dispatch RutaViva Desktop workflow. On launch and via RutaViva > Buscar actualizaciones, the app checks releases and offers the official download. Installing the newer version is user initiated. Full unattended updating requires signed installers; macOS notarization and Windows signing are not configured. Never bypass OS security warnings. Validate real FTMS, ANT+, authentication, offline routes and FPS before marking a release stable.
