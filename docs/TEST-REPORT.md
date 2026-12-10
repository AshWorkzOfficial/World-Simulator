# Test Report — World Simulator: Play God 1.0.1

**Overall result: PASS**, with the limitations listed at the end.

- **Date:** 9 December 2026
- **Host:** Windows 10 Pro 22H2, x64 (build 19045)
- **Runtime:** Electron 45.6.2, Node 22.23.5, npm 10.9.9
- **Build under test:** 1.0.1, Windows x64 installer and portable executable

## Automated results

| Suite | Command | Result | Checks |
|---|---|---|---|
| Unit | <code>npm run test:unit</code> | **PASS** | 20/20 tests |
| Splash | <code>npm run test:splash</code> | **PASS** | 1/1 |
| Offline / keyless | <code>npm run test:offline</code> | **PASS** | 1/1 |
| Close-to-save | <code>npm run test:close</code> | **PASS** | 1/1 |
| End-to-end | <code>npm run test:e2e</code> | **PASS** | 20/20 steps |
| Packaged smoke | <code>npm run test:packaged</code> | **PASS** | unpacked and installed copy |
| Installer lifecycle | silent install + installed smoke + silent uninstall | **PASS** | install directory and shortcuts removed |

The full <code>npm test</code> pipeline passed, and the unit and end-to-end suites were re-run after the final test additions. The E2E run collected screenshots and reported no renderer console errors or uncaught page errors. The run includes a loopback manifest server: a matching SHA-256 download is accepted and a tampered artifact is rejected with <code>bad_checksum</code>.

## Feature checklist

| # | Feature / check | Result | Evidence |
|---|---|---|---|
| 1 | App launches; splash branding, wordmark, AshWorkz publisher line | **PASS** | Visual review; splash test |
| 2 | Splash auto sequence and hold-to-skip | **PASS** | Automated hold-to-skip; visual review of both frames |
| 3 | First-launch onboarding appears; key field masked | **PASS** | E2E step 1 |
| 4 | Invalid API key rejected without being saved | **PASS** | E2E step 2 |
| 5 | Valid API key validated, saved encrypted, and never shown again | **PASS** | E2E step 2; Settings status "Saved and encrypted by Windows" |
| 6 | "Not now" reaches the tour offer; "Maybe later" reaches the menu without a key | **PASS** | Offline test |
| 7 | Keyless wish opens the key panel with a "No key saved" state | **PASS** | Offline test |
| 8 | Tour offer and five tutorial steps, including a wish and hand-building explanation | **PASS** | E2E step 3 |
| 9 | Tutorial can be started again from the main menu and skipped safely | **PASS** | E2E step 17 |
| 10 | Main menu: Play, Tutorial, Settings, About, Quit | **PASS** | E2E steps 4–6, 18–20 |
| 11 | Pause menu navigation, ending, saving, and return to menu | **PASS** | E2E steps 4, 18 |
| 12 | Settings key replace/remove/re-add; confirmation on removal | **PASS** | E2E step 5 |
| 13 | Settings model selection persists across relaunch | **PASS** | E2E step 5 and relaunch assertion |
| 14 | Volume, reduce motion, names, minimap, fullscreen apply and persist in the store | **PASS** | E2E step 5; store unit test |
| 15 | About panel shows publisher, version, Electron/Chromium, and tagline | **PASS** | E2E step 6 |
| 16 | World setup: automatic seed, reroll, name, Small/Medium/Large, five climates, starting stores, templates, humans toggle | **PASS** | E2E step 7 (templates set size/climate; Abundant stores visible); unit tests generate 64/96/128 and all five climates |
| 17 | World generation is deterministic for seed, size, and climate | **PASS** | Unit test 3 |
| 18 | Four starting people have unique names, distinct appearance, personality, and memory | **PASS** | Unit test 5; E2E step 7 asserts four inhabitants |
| 19 | Short-term memory cap (12 notes) works | **PASS** | Unit test 6 |
| 19a | Starting stores, custom inhabitants, and dedication shape a new life | **PASS** | Unit test 14 |
| 19b | A careless builder finishes early and rough; a devoted one works longer and better | **PASS** | Unit test 15 (measured: rough at a lower finish threshold, at least 1.5× longer for the devoted builder) |
| 19c | Prayers, blessings, and disasters leave accountable history | **PASS** | Unit test 16 |
| 20 | Top-down canvas renders the generated world; people, structures, and minimap are present | **PASS** | E2E step 7 screenshot; visual review |
| 21 | Wish is interpreted through the OpenRouter boundary and changes the world | **PASS** | E2E step 8 (deterministic mock) |
| 22 | AI actions are bounded: props, animals, people, terrain, clearing | **PASS** | Unit test 12; action whitelist reviewed |
| 23 | People can be selected, met, and opened in chat | **PASS** | E2E step 9; chat screenshot |
| 24 | Chat uses the person's voice, personality, other names, and short memory | **PASS** | E2E step 9; chat screenshot |
| 25 | Asking a person to build starts gather → build; nothing is completed instantly | **PASS** | Unit tests 8, 10, 11; E2E step 9 waits for gather and completion |
| 26 | Building progress reaches completion and the structure renders as finished | **PASS** | E2E step 9 assertions and building screenshot |
| 27 | Journal records events and opens from the HUD and J, with Chronicle / Small moments / The living / The passed tabs | **PASS** | E2E steps 10 and 14; screenshots |
| 27a | Time can be paused, resumed, and sped up; a held world does not advance | **PASS** | E2E steps 7 and 13 |
| 27b | A blessing power is applied and recorded in world history | **PASS** | E2E step 13 |
| 27c | A custom inhabitant arrives with dedication, fear, and habit, and their appearance can be edited and saved | **PASS** | E2E step 14 |
| 27d | Worlds export to a real JSON file and re-import into the library and can be opened again | **PASS** | E2E step 12 (native dialogs stubbed in the test harness) |
| 27e | An update manifest is checked and a verified installer downloaded; a tampered artifact is rejected | **PASS** | E2E step 16 against a loopback test server (plain HTTP is accepted only in test mode) |
| 27f | A custom OpenAI-compatible provider and model can be saved without a key | **PASS** | E2E step 15; unit test 19 |
| 28 | Names and minimap toggles take effect in-game | **PASS** | E2E step 10 |
| 29 | Three.js diorama opens for a person and a structure; orbit/zoom; disposes on close | **PASS** | E2E step 10; packaged smoke; screenshots |
| 30 | Manual save, library list, reload, and thumbnail card | **PASS** | E2E step 11 |
| 31 | Closing the window saves the live world; it survives relaunch | **PASS** | Close test |
| 32 | World deletion from the library only after confirmation | **PASS** | E2E step 11 |
| 33 | Ending a world asks for confirmation, saves first, and returns to setup | **PASS** | E2E step 18 |
| 34 | Quit exits the process cleanly; relaunch retains key and worlds | **PASS** | E2E steps 19–20 |
| 35 | Packaged executable starts, fonts load, world saves, 3D opens, library survives relaunch | **PASS** | Packaged smoke against <code>win-unpacked</code> |
| 36 | Installer installs silently, installed executable passes smoke, uninstaller removes it | **PASS** | Manual automated install/uninstall sequence |
| 37 | Executable metadata and icon are AshWorkz-branded | **PASS** | File description "World Simulator Play God"; company "AshWorkz"; icon inspected |
| 38 | No renderer console errors during the complete E2E flow | **PASS** | E2E assertion |

## What is not covered by automation

These are test gaps and environmental limits, not hidden failures:

1. **Live OpenRouter generation.** No real API key was available. The app was tested against a deterministic mock that exercises key validation, the request path, JSON parsing, action sanitization, chat sanitization, and building. The current model IDs were checked against OpenRouter's public catalog, but a live completion was not run. Model prose and compliance will vary.
2. **Audio listening.** Volume, ambience/effects toggles, and audio graph setup are wired and exercised at the UI/state level. The subjective mix was not monitored by the automated environment.
3. **Autosave interval.** Manual save and close-to-save are tested. The 50-second autosave timer was not allowed to elapse in the E2E suite; its code path shares the same save function.
4. **Portable launcher.** The portable executable was built from the same tested unpacked payload. The NSIS installer and installed copy were tested directly; the portable self-extractor was not separately driven by Playwright.
5. **All GPU/driver combinations.** The diorama uses WebGL. It passed on the test host; a WebGL-unavailable device should show the intended fallback.
6. **Long-session soak / 128 × 128 render performance.** Large worlds are generated and sanitized in unit tests, and multi-day simulations were run headlessly without invalid numeric fields, but the E2E flow uses a Small world for time and reproducibility. Extended memory/performance soak testing with a GPU was not performed.
7. **Custom provider against a live server.** Custom endpoint normalization, loopback-only HTTP rules, and keyless saving are unit and E2E tested. No third-party inference server was run during this build.
8. **Update installer launch.** A verified artifact is downloaded and stored, and a tampered artifact is rejected. The final installer launch step is not automated, since it would replace the running application.

## Artifacts

| File | Size | SHA-256 |
|---|---:|---|
| <code>WorldSimulator-PlayGod-Setup-1.0.1.exe</code> | 122,005,653 bytes (116.35 MiB) | <code>09E992EF9107B611829B98A0A969D34C9421A08F91490B68D5D3AB7AED85888E</code> |
| <code>WorldSimulator-PlayGod-Portable-1.0.1.exe</code> | 110,924,263 bytes (105.79 MiB) | <code>535C8C9084FA5AB8769643330C16B7E37C646E736473F4E6CDFF1522363A34D1</code> |

<code>release/SHA256SUMS.txt</code> contains both digests in a standard two-space format.

Both are unsigned. The installer creates per-user desktop and Start Menu shortcuts and an uninstaller; the 1.0.1 installer was installed silently, passed the packaged smoke test in its installed directory, and was then uninstalled silently with the directory removed. The final packaged app includes <code>resources/THIRD-PARTY-NOTICES.txt</code> and <code>resources/licenses/</code>; both were verified in the installed copy. Both artifacts carry the AshWorkz company, product, description, and 1.0.1 file version. Stale 1.0.0 installers were removed from <code>release/</code> after the 1.0.1 build.

## Reproducing

~~~powershell
npm.cmd ci
npm.cmd test
npm.cmd run dist
npm.cmd run test:packaged
~~~

The test runner and mock are documented in [BUILD.md](../BUILD.md). Design and security details are in [DESIGN.md](DESIGN.md).

## Known issues and limitations

- **Unsigned build.** Windows SmartScreen may warn. No certificate was available in the build environment.
- **Update hosting is publisher-side.** The updater is implemented and tested, but no manifest URL is hard-coded; until a publisher hosts a manifest and enters its URL in Settings, the update centre reports that none is configured.
- **Live AI variability.** A model can refuse, truncate, or return malformed JSON; the app shows an error and leaves the world unchanged rather than applying unvalidated data. A retired model must be replaced in Settings.
- **No cloud sync.** Saves are local. Running two app copies against the same profile can overwrite each other's latest save.
- **Portable data location.** The portable build still stores saves and settings in <code>%APPDATA%</code>. It is not a fully self-contained data-on-a-stick build.
- **English-only interface** and **Windows x64-only packaging**.
- **3D is an inspection diorama, not a full 3D world.** This is intentional; the 2D map is the game.
- **Autosave is interval-based.** A crash between autosaves can lose up to roughly 50 seconds of unsaved changes; use Ctrl+S or close normally.
- **No mod/plugin API.** Extending content currently means editing the source tables and rebuilding.

Copyright © 2026 AshWorkz. All rights reserved.
