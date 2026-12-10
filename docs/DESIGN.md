# Design Notes

World Simulator: Play God is a calm sandbox about small changes, not a strategy game. The design goal is to make a living map feel legible and unhurried, while allowing natural-language wishes without letting model output become arbitrary code or an instant win button.

## The 2D / 3D split

The world is **primarily a top-down 2D canvas**. Three.js is used for a single optional inspection view, not for the world itself.

| Layer | Technology | What it does |
|---|---|---|
| Terrain and world | 2D Canvas | Tiles, coastline, paths, farms, shading, water, day/night, weather, props, structures, people, animals, selection, names, effects. |
| Interface | HTML/CSS | Menu, setup, HUD, command bar, cards, chat, journal, settings, modals, toasts. |
| Splash and identity | SVG + CSS | The AshWorkz ember mark, wordmark, menu atmosphere, and motion. |
| Closer look | Three.js (WebGL) | A small procedural diorama of the selected person, structure, plant, or animal, shown in a modal over the 2D world. |

**Why the split:** the top-down view is the game. Keeping it in 2D makes people and terrain readable at every zoom, avoids camera friction, keeps the simulation deterministic and testable, and lets the world render comfortably on modest hardware. A full 3D world would change the feel from a quiet map you observe to a camera you drive.

The 3D view is a deliberate exception: a hand-made keepsake of one thing. It uses a perspective camera, soft shadows, low-poly procedural geometry, and slow pointer orbiting. It has no gameplay authority. Closing the modal disposes its renderer, geometries, materials, and event listeners. If WebGL cannot start, the modal explains this and the 2D world continues.

The menu is also 2D. The only 3D object a player can encounter is the diorama.

## Architecture

~~~text
┌──────────────────────────── Electron main ────────────────────────────┐
│ main.js       windows, IPC, menu, close handshake, single network hub  │
│ store.js      settings, safeStorage-encrypted key, atomic save files   │
│ openrouter.js key validation, provider requests, bounded JSON          │
│ updater.js    HTTPS manifest, SHA-256 verification, installer hand-off  │
└───────────────────────────────┬───────────────────────────────────────┘
                                │ contextBridge, explicit IPC methods
┌───────────────────────────────┴───────────────────────────────────────┐
│ preload.js       small allow-listed API: info, settings, key, worlds,  │
│                  ai, window, openExternal, quit, closing handshake      │
└───────────────────────────────┬───────────────────────────────────────┘
┌───────────────────────────────┴───────────────────────────────────────┐
│ renderer (sandboxed)                                                  │
│ app.mjs      screens, onboarding, settings, world library, setup       │
│ game.mjs     game loop, input, chat, tutorial, save/autosave, diorama  │
│ ui.mjs       DOM modal/toast/focus helpers                             │
│ engine/world.mjs    generation, humans, serialization, sanitization    │
│ engine/life.mjs     traits, relationships, goals, diaries, life stages  │
│ engine/sim.mjs      clock, weather, movement, tasks, gathering, build  │
│ engine/powers.mjs   blessings, weather, terrain, disasters, alignment  │
│ engine/actions.mjs  AI action whitelist, apply, prompts, sanitization  │
│ engine/render.mjs   canvas renderer and camera                         │
│ engine/three-props.mjs Three.js diorama                                │
└────────────────────────────────────────────────────────────────────────┘
~~~

The renderer has no Node access. The main process is the only place that reads the encrypted key or calls the network. The renderer asks the main process to validate/save a credential, interpret a wish, or check/update the app; it never sees the saved key again.

### Process boundaries

- <code>BrowserWindow</code> uses <code>contextIsolation: true</code>, <code>nodeIntegration: false</code>, and <code>sandbox: true</code>.
- <code>preload.js</code> exposes a narrow object (<code>window.ash</code>) with fixed methods and validates/sanitizes arguments on the main side.
- The renderer CSP is <code>default-src 'self'; connect-src 'none'</code>. External links use the main process's <code>shell.openExternal</code> with URL validation.
- The API key is never sent to the renderer after saving, never logged, and never included in a save or settings file.

## World generation

<code>createWorld()</code> is deterministic for a given name/seed label, size, and climate:

1. Hash the seed label and build a seeded PRNG and value-noise field.
2. Shape elevation and moisture with fractal noise and a radial falloff so continents have coherent coastlines.
3. Assign biomes and terrain from elevation, moisture, temperature, and climate bias: deep/shallow water, sand, dry ground, grass, meadow, forest, rock, snow, ash, and related paths/farms.
4. Scatter props by biome with density caps: trees, bushes, flowers, reeds, rocks, mushrooms, dead trees, and palms.
5. Choose a central settlement site, carve paths, and add four people plus huts, a well, a campfire, and small farms unless "no humans" was selected. Starting stores scale with the chosen Scarce/Steady/Abundant setting.
6. Seed the founding family's relationships, traits, interests, fears, habits, goals, and first diaries.
7. Add wild animals, an initial event, and a spawn point for the camera.

World sizes are 64 × 64, 96 × 96, and 128 × 128. Terrain is stored as a flat array of tile IDs; props, structures, humans, animals, tasks, and events are arrays of plain objects. No object graph or runtime class is serialized.

A seed reproduces the land and starting settlement, but not the exact future: later wishes, conversations, and elapsed simulation use ordinary runtime randomness.

## Simulation

The simulation is intentionally small and legible:

- A day is 360 seconds and a year is 12 days, split into four three-day seasons. Time of day, season, and weather state (clear, rain, wind, heat, snow, storm, etc.) drive visual tone, growth, mood, and ambient audio.
- People wander, pause, eat, rest, gather, build, visit one another, and pursue personal goals. Each has a home, a task reference, emotions, a mood, a short memory, and a diary.
- The player can pause or set time to ½×, 1×, 2×, or 4×, and can unspool recent snapshots with rewind. NPC behaviour never references the clock controls.
- Autonomous conversations are generated locally from the participants' traits, opinions, mood, relationship, and current activity. They do not require a network request and cannot address the player.
- Animals wander and graze within their habitat; fish stay in water. Wildlife can be affected by weather, fire, and disasters.
- Props and structures are static except for construction progress and small visual animation.
- Settlement stores track food, wood, stone, and water. Food spoils above a threshold; construction and repairs consume materials. Settlements build new structures when they have people and supplies.
- Tasks are explicit records: gather stage, material needs and amounts, target resources, build stage, and build time. A structure is not complete until the build progress crosses the finish threshold in the simulation.
- Chat pauses the simulation. Any open modal or the pause menu also pauses it, so the world does not move while the player is reading.
- The journal records world events with day/time stamps, personal moments, living biographies, and the passed. It is capped and saved with the world.
- Births, aging, and deaths run through the simulation; `life.mjs` supplies the life model and `sim.mjs` owns world-changing lifecycle events.

### Building by hand

All building paths converge on <code>assignBuild()</code> in <code>engine/sim.mjs</code>:

1. Choose a free person and a legal land site.
2. Create an incomplete structure with a material requirement.
3. Assign a gather task. The person walks to wood/stone, collects the required amounts over time, and returns.
4. Switch to the build stage and increase progress over the structure's build time.
5. Mark the structure complete only when progress reaches the threshold.

The action handler maps <code>add_structure</code>, <code>assign_build</code>, and <code>build</code> to this same path. There is no AI action that completes a structure directly. A request with no available person or no suitable site returns a reason instead of a false success.

Dedication modifies both pace and outcome. A careless builder has a lower finish threshold and a faster careless pace, producing a rough structure; a devoted builder works longer and is more likely to reach sturdy or masterwork quality. This is deterministic enough to unit-test, not a cosmetic animation.

## Autonomy and inner life

<code>life.mjs</code> is deliberately free of world-generation imports so it can be tested in isolation. It provides:

- traits, interests, fears, habits, speech style, social style, hobbies, and dedication;
- needs, emotions, mood, belief, and private thoughts;
- relationship records with family, partner, friendship, rivalry, and acquaintance types;
- personal goals with progress;
- life stages, birthdays, aging, and generational links;
- diaries, memory summaries, prayer kinds, and settlement identity.

The simulation consults these fields when choosing routines, work, conversation partners, and reactions. NPC-to-NPC conversation is a local composition step, not a model call: two people exchange short lines based on their current activity, relationship, and opinions. This keeps ordinary social life available offline and prevents every small exchange from becoming an API cost.

### The player is not a voice in every head

There is no general prayer-to-player chat path. Priests may interpret events and *claim* divine knowledge, and individuals may pray, but the simulation only marks a prayer as heard/answered through the player's policy and actions. A direct player message is a separate channel with its own prompt; the person's first reaction is confusion, and later compliance is optional and in character. The model is explicitly instructed not to treat the player as an ordinary person standing in front of them or as an authority they must obey.

## God powers and time

<code>powers.mjs</code> exposes bounded operations for blessings, revelations, weather, terrain, props, animals, healing, harm, death, festivals, discoveries, and disasters. Every operation writes history or memory where appropriate. Killing and injuring can target people, animals, and plants; the same power set is not limited to humanoids.

The six disaster families are tsunami, tornado, earthquake, flood, drought, and wildfire. Each has bounded map effects and a visible aftermath. Alignment is a persistent gentle/tyrant value that changes how some powers feel to inhabitants and how prayers are interpreted.

Time is renderer-driven but state lives in the world: <code>clock</code>, <code>day</code>, <code>year</code>, <code>season</code>, and a small snapshot ring for rewind. Pausing stops the world tick; speed changes the number of simulated seconds per real second. No NPC dialogue or decision reads the speed setting or acknowledges rewind.

## The AI boundary

The player's free-form text is sent from the main process to the selected provider: OpenRouter by default, or a custom OpenAI-compatible endpoint. Custom remote endpoints require HTTPS; loopback HTTP is allowed for local models. Credentials are optional for a custom endpoint that does not require one. The response is parsed as JSON and passed through <code>sanitizeIntent()</code> and <code>applyIntent()</code>. The action model is small and closed:

| Action | Bounds |
|---|---|
| <code>spawn_human</code> | 1–2 people per action, sanitized name/personality/appearance, valid land near an area. |
| <code>add_prop</code> | Known prop kind, 1–12, land/water rules, global prop cap. |
| <code>add_animal</code> | Known species, 1–5, fish placed in water, land animals on land. |
| <code>sculpt_terrain</code> | Known terrain, radius 1–4, bounded area around the target. |
| <code>add_structure</code>, <code>assign_build</code>, <code>build</code> | Known structure kind, site validation, always assigned to a person as a gather/build task. |
| <code>clear_props</code> | Radius 1–6, only props, bounded to the selected area. |

Only five actions are accepted from one response. Unknown action types are ignored. Counts, radii, coordinates, names, and enum values are clamped, cleaned, or replaced with safe defaults. Narration is cleaned and length-capped.

Chat is a separate path: a character prompt includes the person's name, personality, mood, short memory, a small world summary, and the names of other people. The model returns a short reply plus an optional build intent. The reply is text; the intent goes through the same validation and building path. Model output is never evaluated, never inserted as HTML, and cannot call OS APIs.

OpenRouter requests use <code>response_format: json_object</code>. Custom providers receive the same messages but not OpenRouter-only headers or response-format fields. Requests use a bounded timeout, and failures produce a human-readable message and leave the world unchanged. An OpenRouter key is validated against <code>/key</code> before it is stored; a custom provider is checked by validating its URL/model configuration and an optional key. No completion request is sent during key validation.

## State, saving, and loading

- Humans use a versioned life schema (<code>lifeVersion: 2</code>) inside the world's plain JSON. Tiles, props, structures, humans, animals, tasks, events, history, journals, prayers, hazards, divine state, clock, seasons, weather, and seed metadata all serialize.
- <code>serializeWorld()</code> produces the save payload. <code>sanitizeLoadedWorld()</code> repairs or rejects malformed saved data on load, migrates old human records, and keeps every new life field. A corrupted field cannot inject invalid IDs or NaNs into the simulation.
- Main writes saves atomically: a temporary file is written and renamed into place.
- The renderer asks main to save; main owns the save directory and the file format.
- Autosave runs every 50 seconds while a world is open. A manual save, ending a world, and the close handshake save immediately.
- Each save also stores a 384 × 216 JPEG thumbnail for the world library.

The credential is stored separately in <code>openrouter.key</code> using Electron <code>safeStorage</code>; the filename is historic but the file can hold a custom provider's key. Settings live in <code>settings.json</code>. Saves never contain a key.

## Updates

<code>updater.js</code> fetches a publisher-hosted JSON manifest from the main process. The renderer never receives the installer bytes. A manifest must be HTTPS (except loopback HTTP in test mode), have a valid semantic version, a per-platform artifact, an HTTPS artifact URL, a size under 300 MB, and a 64-character SHA-256 digest. The artifact is downloaded into memory with a size cap, hashed, written as a <code>.part</code> file, and renamed only after verification. Installation is a separate call and re-hashes the file before spawning it. Redirects are checked after following; an unavailable final URL is rejected rather than trusted.

The updater is not a hidden background service. A fresh profile has no manifest URL. If one is configured, an optional launch check can notify the player, but the update centre always shows the version and notes before any download, and no installer starts without a click.

## Visual and interaction principles

- A warm, low-contrast dark shell with parchment ink and a single ember accent; the palette stays soft rather than saturated.
- UI is minimal at rest: the map, a thin HUD, the command bar, and one contextual card. Details appear on selection.
- Motion is slow and optional. "Reduce motion" calms camera movement and drifting effects.
- Type is chosen for character rather than density: Unbounded for display, Sora for prose, IBM Plex Mono for small labels.
- The command bar is always available, but hints adapt: no key, tutorial mode, or normal AI mode.
- Destructive actions (deleting a world, ending a world, removing a key) require a deliberate second action or confirmation.

## Testing design

The engine is deliberately importable under Node. Unit tests generate worlds, exercise lives and relationships, compare careless and devoted builders, apply AI intents, serialize/sanitize, validate provider URLs, and exercise the store with an in-memory safeStorage substitute. Playwright drives the real Electron app with a mock OpenRouter and temporary user-data directories. The E2E suite checks the visible flow, not just engine state, and verifies that no instant building appears. It also drives a loopback manifest server to prove that a matching SHA-256 is accepted and a tampered artifact is rejected.

The mock is deterministic so tests can assert exact narration/action behavior without network variability. See <code>tests/</code> and [TEST-REPORT.md](TEST-REPORT.md).

## Extension points

To add a new prop, add it to the prop definition tables and the renderer's draw switch, then add it to the AI's allowed kind list if it should be wishable. To add a structure, add its cost/build time, a renderer drawing, and (if desired) a 3D mesh; the build path is already generic.

To add a model, add its OpenRouter ID to the preset list in <code>app.mjs</code>. Keep unexpected saved model IDs visible so an older save does not silently switch models. For a different API shape, add a provider adapter in <code>openrouter.js</code> rather than loosening URL validation. Any new AI action must be added to both the prompt/schema and the whitelist in <code>actions.mjs</code>; never apply a raw action object directly.
