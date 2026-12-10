# World Simulator: Play God

**A calm, AI-assisted sandbox where you shape a small world and the people who live in it.**

Published by **AshWorkz** · *Built Simple. Played Different.*

![World Simulator: Play God main menu](docs/images/menu.png)

World Simulator is a Windows desktop sandbox, not a game with a score. There is no win state, no fail state, and no correct way to play. You begin with a generated landscape and four people who already call it home. After that, the world is yours: change the land, add plants and animals, meet people, talk with them, or ask them to build something by hand and watch them do it.

Version **1.0.1** is about the people inside that landscape. They form friendships and rivalries, keep diaries, grow older, choose hobbies, follow routines, raise families, and talk to one another in their own voices. They do not know there is a player watching. A priest may *claim* to speak for you, but no inhabitant can actually hold a conversation with you. The only exception is when you deliberately send them a message; even then they are confused, guarded, or interpretive rather than instantly obedient.

The world is seen from above in soft, readable 2D. When you want to look closer at a person or a finished structure, a small Three.js diorama opens for inspection. The diorama is a window, not a separate game mode; the world remains 2D.

## Install and run

Two Windows x64 builds are included in <code>[releases tab](https://github.com/AshWorkzOfficial/World-Simulator/releases/tag/Release)</code> and are NOT opensource:

| Build | File | Notes |
|---|---|---|
| Installer | <code[>release/WorldSimulator-PlayGod-Setup-1.0.1.exe](https://github.com/AshWorkzOfficial/World-Simulator/releases/tag/Release)</code> | Per-user install, desktop and Start Menu shortcuts, uninstaller included. |
| Portable | <code>[release/WorldSimulator-PlayGod-Portable-1.0.1.exe](https://github.com/AshWorkzOfficial/World-Simulator/releases/tag/Release)</code> | Self-extracting portable launcher. Saves still live in your Windows app-data folder. |

Requirements: **Windows 10 or 11, 64-bit**, an OpenGL/WebGL-capable graphics driver, and a connection to your chosen AI provider for wishes and conversations. OpenRouter needs internet access; a local OpenAI-compatible server may not. The 2D world, simulation, journal, and tutorial work without a provider. 

The builds are **not code-signed**. Windows SmartScreen may show a warning on first launch. Choose **More info → Run anyway** only if you trust this copy.

The app includes an update checker, but it is **off by default until a publisher configures a manifest URL**. A check only compares version metadata; downloading an installer and starting it are separate, explicit actions. There is no silent background install and no telemetry.

For installation details, save locations, and packaging from source, see [BUILD.md](BUILD.md).

## First launch

1. The AshWorkz splash plays. You can hold the skip control at the bottom to move on immediately.
2. You are offered a first-launch tour and asked for an **OpenRouter API key**. Get a key at [openrouter.ai/keys](https://openrouter.ai/keys).
3. The key is checked with one small request before it is accepted, then encrypted with Windows' built-in protection. It is never written to a log or shown again.
4. You can skip the key, take the tour, or choose **Not now** and add a key later in Settings. Skip is deliberate: the tutorial, world generation, and 2D play are usable offline.
5. If you run a local or OpenAI-compatible model, choose **Settings → Provider → Custom OpenAI-compatible** and enter its base URL and model name. A key is optional for local endpoints.

## Playing

### Begin a world

Choose **Play**, then give the world a name and a seed. The seed is generated automatically but can be edited to reproduce a landscape. Choose:

- **Size**: Small (64 × 64), Medium (96 × 96), or Large (128 × 128).
- **Climate**: Temperate, Lush, Arid, Frost, or Volcanic. Climate biases terrain, weather, and the plants and animals that settle in.
- **Starting stores**: Scarce, Steady, or Abundant food and materials. This changes the first year, not the difficulty curve.
- **Template**: Valley, Green, Frost, Ash, or Coast applies a size and climate combination. Every value can still be changed by hand.
- **People**: Start with four people and a small settlement, or begin with an empty land.

The same seed, size, and climate always produce the same starting land. After generation, the map appears immediately. Worlds can be exported as a single JSON file and imported from the world library.

### The map

Drag to look around, scroll to move closer, and click a person or structure to meet it. The corner minimap shows where you are. Names can be turned off if you prefer a quieter map.

Each person has a unique name, a distinct drawn appearance, a personality, a mood, and a short memory. They move through the settlement, gather, build, and remember what you have said and done.

### People, not quest-givers

Everyone has their own life away from the player:

- **Character**: dedication, interests, fears, habits, speech style, social style, hobbies, and a personal goal.
- **Inner life**: mood, health, reputation, belief, a private thought, and a diary that records what mattered to them.
- **Relationships**: family ties, partners, friendships, rivalries, acquaintances, and opinions of one another.
- **Time**: childhood, youth, adulthood, and old age, with birthdays and generational history.
- **Autonomy**: routines, personal projects, meals, rest, gathering, visiting, and conversations with other inhabitants. They choose what to do; they do not wait for the player to assign a quest.

Dedication is not a cosmetic label. A devoted person keeps working through a long task, returns to it over multiple in-game days, and produces sturdier work. A careless person may finish faster, leave rough edges, or quietly settle for the easiest version. The same difference applies to gathering and construction.

You can create a custom inhabitant from **Powers → Create → Custom person**, then adjust their appearance in the profile editor. Custom people enter the same social world as everyone else.

### The world around them

The settlement stores and consumes food, wood, stone, and water. People build and repair by hand, and the settlement grows according to what it can actually support. Wildlife moves through the map; weather and the four seasons change temperature, growth, and mood; day and night alter the light.

Settlements develop a reputation and a visible identity from what their people do. Discoveries and festivals become part of local history. Children are born, elders die, and the settlement continues without the camera following every moment.

### Make a wish

The command bar at the bottom of the world accepts free-form text. Anything can be asked for; the selected model turns the text into a small, whitelisted set of actions. For example:

- "A line of pines along the northern ridge."
- "A shallow pond near the camp, with reeds at its edge."
- "Add three deer and a pair of rabbits in the meadow."
- "Let a traveller named Maren arrive and look for a place to stay."
- "Ask someone to build a small shrine beside the path."

Wishes can reshape terrain, add plants and props, add animals, bring people into the world, clear an area, or assign a person to build. They never spawn a finished building. A building wish becomes a real task: someone gathers the materials, carries them to the site, and builds it over time. If nobody is available, the app says so instead of pretending.

AI output is treated as untrusted input and checked against a strict action schema. Counts, positions, terrain types, and species are clamped or rejected; only validated changes are applied to the world.

### Talk to people

Open a person's card and choose **Talk**. You can ask about their life, tell them about the world, or ask them to build something. They answer in their own voice and keep a short memory of the conversation and their days. They also know the names of the other people around them.

This is the **only** channel through which an inhabitant can hear the player. There is no general “speak to God” feature. Priests and believers may interpret a storm, a blessing, or a run of good luck as a sign and may claim to know what you want, but they are guessing. A first message from the player is met with confusion, not automatic agreement. People may refuse, misunderstand, argue, or comply for their own reasons.

When you ask for a building in conversation, the person responds in character; if they take the task, the same hand-building process begins. Chat pauses the simulation while it is open, so nobody disappears in the middle of a sentence.

### Building by hand

Buildings have a material cost and a construction time. A hut needs **5 wood and 1 stone**; larger structures cost more. Walking to resources, gathering, carrying, and building all happen in the world. There is no instant placement path, even for AI requests or god powers.

The selected person's task and the structure's progress are visible while the work is under way. Dedication changes the pace and quality: a devoted builder may stay with a difficult structure for multiple in-game days, while a careless builder may stop early with a rougher result. You can watch, open the journal, or attend to another part of the world.

### Time and god powers

The clock belongs to the player. The time dock can pause, run at ½×, 1×, 2×, or 4×, and unspool the last few moments with **Rewind**. Inhabitants do not comment on the controls, notice being paused, or refer to the player's clock.

The power rail includes blessings, revelations, weather control, terrain shaping, object and animal spawning, healing and harm, festivals, discoveries, and disasters such as wildfire, flood, drought, tornado, tsunami, and earthquake. **Alignment** shifts between gentle and tyrant; prayers can be answered, ignored, or governed by a policy. Powers can affect plants and animals as well as people, and their consequences are written into the world's history rather than hidden.

### Journal

The journal is a living record. Open it with the journal button or **J**. Its tabs show the **Chronicle**, **Small moments**, **The living**, and **The passed**, with counts for living people, births, deaths, and things made by hand. The Chronicle is newest-first; the other tabs hold personal and generational detail. Each life entry includes age and stage, dedication, current goal, bonds, and the latest diary line.

### Saves and library

Saves are local JSON files. The game autosaves while a world is open, and closing the window saves the current world before quitting. **Ctrl+S** saves immediately; the pause menu also has a save action. The main menu's **Play** screen lists saved worlds with a thumbnail, day, size, climate, people, and last-played time. Worlds can be reopened, exported, imported, or deleted.

### End a world

Escape opens the pause menu. Choose **End this world**, confirm, and the current world is saved before you return to setup. Ending is not deletion: the world stays in the library until you delete it there. You can begin another world with a new seed or return to an old one.

### Controls

| Action | Input |
|---|---|
| Look around | Drag the map |
| Zoom | Mouse wheel, or the + / − buttons |
| Select a person or structure | Click it |
| Talk | **Talk** on the person's card |
| Send a wish | Type in the command bar and press **Enter** |
| Previous commands | **↑** / **↓** in the command bar |
| Journal | **J**, or the journal button |
| Save now | **Ctrl+S** |
| Pause / close a panel | **Esc** |
| Send a chat message | Type and press **Enter**; **Esc** closes chat |

## Tutorial

The five-step tutorial is offered on first launch and can be started again from the main menu at any time. It walks through looking around, meeting a person, making a wish, understanding hand-building, and finding the pause menu. It is completely skippable, uses a small local script rather than the network, and does not create a special world.

## Settings

Settings are available from the main menu and the pause menu:

- **Provider**: OpenRouter or a custom OpenAI-compatible endpoint. A custom endpoint needs a base URL and a model name. HTTPS is required for remote hosts; plain HTTP is accepted only for loopback addresses such as `http://127.0.0.1:11434/v1`.
- **Credential**: the OpenRouter key is checked and encrypted before saving. A key is optional for a custom provider that does not require one. It is stored separately from settings and is never shown again.
- **Model**: choose from several OpenRouter models, from quick and inexpensive to more expressive. The default is GPT-4.1 mini. If a saved model is no longer listed, it is kept in the selector so an existing configuration is not silently changed.
- **Sound**: volume, generative ambience, and effects. Audio is synthesized locally with the Web Audio API; no sound files are downloaded.
- **Display**: fullscreen, reduce motion, names on the map, and minimap.
- **Updates**: a publisher-hosted manifest URL, optional check on launch, and a manual **Check for updates** flow. Blank by default.
- **About**: version, Electron/Chromium versions, publisher, and links.

Custom providers are assumed to expose an OpenAI-compatible `POST /chat/completions` endpoint. Other APIs and provider-specific authentication schemes are not supported. Display and audio settings apply immediately and are remembered.

## Privacy and security

- The API key is held by Electron's **main process** only. The renderer is sandboxed with <code>contextIsolation</code>, no Node integration, and Chromium's sandbox. It can request key validation or saving, but cannot read the key back.
- On save, the key is encrypted with Electron <code>safeStorage</code>, which uses Windows DPAPI. If OS encryption is unavailable, saving the key is refused rather than writing plaintext.
- With OpenRouter selected, the key is sent only in the <code>Authorization</code> header to **openrouter.ai**. With a custom provider, the key (if one is saved) is sent only to the configured base URL. There is no analytics service, crash reporter, or other network destination.
- To interpret a wish or reply in chat, the app sends the text plus a small, relevant summary of the world and nearby people to the selected provider. That provider's privacy policy applies to the content.
- The update checker contacts only the configured manifest URL. Downloads require HTTPS and a matching SHA-256 checksum; remote manifests are rejected over plain HTTP. Loopback HTTP is accepted only in the test mode used by the automated suite.
- The renderer has a strict Content Security Policy with <code>connect-src 'none'</code>. AI and key requests happen in the main process.
- AI text is escaped before display. Actions are whitelisted and bounded; the app never evaluates model output as code.
- Saves and settings contain no API key. The key file lives next to them but is encrypted.

Local data is stored under:

~~~text
%APPDATA%\World Simulator Play God\
  settings.json
  openrouter.key        (DPAPI-encrypted; never plaintext)
  saves\<world-id>.json
~~~

The exact folder name follows the installed product name. The portable build also uses this app-data location; it does not write saves beside the .exe. Uninstalling the app does not automatically delete your worlds.

## Build from source

Prerequisites: **Node.js 20+** (tested with Node 22), npm, and Windows for packaging. No Python or C++ toolchain is needed.

~~~powershell
npm.cmd install
npm.cmd run build
npm.cmd start
~~~

Use <code>npm.cmd</code> in PowerShell if script execution policy blocks <code>npm.ps1</code>. <code>npm start</code> rebuilds the icon and renderer before launching. <code>npm run dev</code> skips the icon rebuild.

Run the automated suites:

~~~powershell
npm.cmd test
~~~

This runs 20 unit tests, the splash test, offline/keyless test, close-to-save test, and a 20-step Playwright Electron flow covering custom people, time controls, world export/import, custom providers, the journal, and a checksum-verified update download. The packaged smoke test is separate:

~~~powershell
npm.cmd run dist
npm.cmd run test:packaged
~~~

Build the Windows installer and portable executable:

~~~powershell
npm.cmd run dist
~~~

Artifacts are written to <code>release/</code>:

- <code>WorldSimulator-PlayGod-Setup-1.0.1.exe</code>
- <code>WorldSimulator-PlayGod-Portable-1.0.1.exe</code>
- <code>win-unpacked/</code> (unpacked test build)

See [BUILD.md](BUILD.md) for packaging, signing, and update-manifest hosting notes.

### Publisher update manifest

When you host a release, publish a small JSON manifest over HTTPS:

~~~json
{
  "version": "1.0.2",
  "notes": "What changed.",
  "platforms": {
    "win32-x64": {
      "url": "https://example.com/WorldSimulator-PlayGod-Setup-1.0.2.exe",
      "sha256": "lowercase 64-character SHA-256",
      "size": 123456789
    }
  }
}
~~~

Set the manifest URL in **Settings → Updates**. The artifact URL must be HTTPS and the checksum is mandatory. A downloaded installer is kept only after its size and SHA-256 match, and installation starts only when the player chooses **Install**. Redirects are rechecked, and no remote code is executed during the check.

## How it is put together

~~~text
src/main/            Electron main process: windows, IPC, safeStorage, AI providers, saves,
                     update checking and verification
src/main/preload.js  The small, explicit bridge exposed to the renderer
src/renderer/        UI shell, screens, onboarding, tutorial, game loop
src/renderer/engine/ Deterministic world generation, simulation, actions, renderer, 3D
app/                 Generated renderer bundle and copied assets (not edited by hand)
assets/              App icon source and generated .ico/.png
scripts/             esbuild bundle and icon generation
tests/               Unit, Playwright E2E, offline, splash, close, packaged smoke tests
docs/                Design notes, test report, screenshots, third-party notices
~~~

The renderer is bundled by esbuild into <code>app/bundle.js</code>; the engine modules remain plain ESM and are also tested directly under Node. World state is plain JSON, which keeps save/load and testing simple. Three.js is bundled locally; nothing is loaded from a CDN.

Read [docs/DESIGN.md](docs/DESIGN.md) for the 2D/3D split, simulation model, AI action boundary, and data flow. Read [docs/TEST-REPORT.md](docs/TEST-REPORT.md) for the test checklist and known issues.

## Known limitations

- The build is **unsigned**, so SmartScreen may warn. The update centre is fully functional, but no manifest URL is hosted by the publisher in this source tree; until one is configured, the app reports that no manifest is set.
- The automated suite uses a deterministic OpenRouter mock. A live model generation was not run in the test environment because no real API key was available. Key validation, request shape, and the full action path are covered; model prose will vary.
- Model availability changes. The presets were checked against OpenRouter's public model catalog when this build was made; if a model is retired, choose another in Settings.
- Audio is generated and routed through the tested volume/mute paths, but the final subjective mix was not listened to by the automated test environment.
- The 3D diorama needs WebGL. On a machine with WebGL unavailable or blocked, the diorama shows an explanatory fallback; the 2D world, chat, and building continue to work.
- AI interpretation is inherently variable. It can decline a request, return malformed output, or produce a smaller result than expected. The app reports failures rather than applying an unvalidated action.
- Worlds and settings are local only. There is no cloud sync or merge; avoid running two copies against the same profile at once.
- The interface is English-only. The game is packaged for Windows x64 only.

## Credits

**World Simulator: Play God** and its visual identity are by **AshWorkz**. The AshWorkz ember mark, splash, and menu are based on the supplied SplashCreator export.

Third-party software and font notices are listed in [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md). Thank you to the Electron, Chromium, Three.js, esbuild, and font projects that make this possible.

---

Copyright © 2026 AshWorkz. All rights reserved.
