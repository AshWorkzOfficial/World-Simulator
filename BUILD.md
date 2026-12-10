# Building World Simulator: Play God

This document covers a Windows development build and the packaged installer/portable executable.

## Prerequisites

- **Windows 10 or 11, x64** for packaging.
- **Node.js 20 or newer**; the reference build used Node 22.23.5.
- npm.
- No Python, Visual Studio C++ workload, or native module build is required.

The app has no runtime npm dependencies. Electron, esbuild, Three.js, Playwright, and the build tools are development dependencies; the shipped app is self-contained.

## Install dependencies

From the project root:

~~~powershell
npm.cmd ci
~~~

Use <code>npm.cmd ci</code> to reproduce the lockfile exactly, or <code>npm.cmd install</code> when updating dependencies. In PowerShell, use <code>npm.cmd</code> rather than <code>npm</code> if the execution policy blocks <code>npm.ps1</code>.

## Build and run

~~~powershell
npm.cmd run build
npm.cmd start
~~~

- <code>npm run build</code> regenerates the multi-size icon and the renderer bundle.
- <code>npm start</code> does the same and launches Electron.
- <code>npm run dev</code> rebuilds the renderer but skips icon generation.

The renderer bundle is generated into <code>app/</code>. Do not edit <code>app/bundle.js</code> by hand; edit <code>src/renderer/</code> and rebuild.

## What the build does

1. <code>scripts/make-icon.js</code> rasterizes <code>assets/icon.svg</code> with resvg into a 512 px PNG and a multi-resolution <code>assets/icon.ico</code>.
2. <code>scripts/build-renderer.js</code> bundles <code>src/renderer/app.mjs</code> with esbuild for Chromium 120, copies <code>index.html</code>, <code>styles.css</code>, fonts, and the app icon into <code>app/</code>.
3. Electron loads <code>src/renderer/index.html</code>; the HTML references the generated sibling assets by relative path.
4. <code>electron-builder</code> packages <code>src/main/</code>, the HTML/CSS, <code>app/</code>, and <code>assets/icon.png</code> into <code>app.asar</code>. Development-only files and tests are excluded by the whitelist in <code>package.json</code>.
5. <code>extraResources</code> copies <code>docs/THIRD-PARTY-NOTICES.txt</code> and the <code>docs/licenses/</code> folder into the installed <code>resources/</code> directory, so license notices ship with the executable.

## Automated tests

~~~powershell
npm.cmd test
~~~

This runs, in order:

| Suite | Command | What it covers |
|---|---|---|
| Unit | <code>npm run test:unit</code> | World generation, sanitization, human lives and relationships, dedication/build pacing, memories, build-by-hand guards, action schema, store encryption, custom-provider URL rules, OpenRouter test mode. |
| Splash | <code>npm run test:splash</code> | Splash renders and hold-to-skip reaches onboarding. |
| Offline | <code>npm run test:offline</code> | No-key onboarding path, tour offer, keyless wish fallback. |
| Close | <code>npm run test:close</code> | Closing the window saves the live world and it survives relaunch. |
| E2E | <code>npm run test:e2e</code> | Full Playwright Electron flow: onboarding, key, tutorial, settings, custom provider, world setup/templates, wish, chat, hand-building, time pause/speed, blessing, custom inhabitant, appearance editing, journal lives, world export/import, checksum-verified update download and checksum rejection, names/minimap, 3D, save/library/reload, end world, quit, relaunch. |

The tests launch Electron with a temporary user-data directory and <code>WS_TEST=1</code>, which uses a deterministic OpenRouter mock. The update test starts a loopback HTTP manifest server; loopback HTTP is accepted only in this test mode. No real key or external network request is required. Screenshots are written under <code>tests/screenshots/run-&lt;timestamp&gt;/</code>; this folder is ignored by git.

If Electron was installed unusually, make sure the inherited <code>ELECTRON_RUN_AS_NODE</code> variable is not set. The Playwright tests remove it themselves.

## Package the Windows app

~~~powershell
npm.cmd run dist
~~~

This runs the icon/renderer build, then:

~~~text
electron-builder --win nsis portable
~~~

Outputs in <code>release/</code>:

| Output | Purpose |
|---|---|
| <code>WorldSimulator-PlayGod-Setup-1.0.1.exe</code> | NSIS installer. Per-user, choice of install directory, desktop and Start Menu shortcuts. |
| <code>WorldSimulator-PlayGod-Portable-1.0.1.exe</code> | Portable self-extracting launcher. |
| <code>win-unpacked/</code> | Unpacked application, useful for smoke tests. |
| <code>builder-debug.yml</code> | electron-builder debug metadata. |

The installer and portable executable are about 110–125 MB each. The app is packaged for **Windows x64 only** and is **not code-signed** in this configuration. Windows SmartScreen may warn on first launch. <code>release/SHA256SUMS.txt</code> records both final digests.

### Publishing updates

The app reads an HTTPS JSON manifest from **Settings → Updates**. A minimal manifest:

~~~json
{
  "version": "1.0.2",
  "notes": "Release notes shown before download.",
  "platforms": {
    "win32-x64": {
      "url": "https://example.com/WorldSimulator-PlayGod-Setup-1.0.2.exe",
      "sha256": "64 lowercase hex characters",
      "size": 123456789
    }
  }
}
~~~

Use the final installer's byte size and SHA-256. The check refuses a missing checksum, an artifact over 300 MB, an insecure artifact URL, or a redirect to a rejected address. The download is written to a temporary `.part` file and only renamed into the update folder after the size and digest match. Installation is a separate player action; it is never silent.

After each release, compute the digest in PowerShell:

~~~powershell
Get-FileHash "release\WorldSimulator-PlayGod-Setup-1.0.2.exe" -Algorithm SHA256
(Get-Item "release\WorldSimulator-PlayGod-Setup-1.0.2.exe").Length
~~~

No manifest URL is hard-coded in the source. Hosting, certificate, and CDN choices belong to the publisher.

## Code signing

The current release is deliberately unsigned. To sign, provide an Authenticode certificate to electron-builder through the standard environment variables before running <code>npm run dist</code>:

~~~powershell
$env:CSC_LINK = "C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD = "certificate-password"
npm.cmd run dist
~~~

electron-builder signs the executable, installer, and uninstaller. Do not set <code>win.signAndEditExecutable</code> to <code>false</code>: that also disables the icon and version-resource editing that gives the executable its AshWorkz branding. The reference build leaves the option at its default and correctly embeds the icon and "AshWorkz" company metadata.

A timestamp server is configured by electron-builder's defaults. Use a trusted certificate; self-signed builds will still trigger SmartScreen.

## Verify a packaged build

Run the packaged smoke test:

~~~powershell
npm.cmd run test:packaged
~~~

It launches <code>release/win-unpacked/World Simulator Play God.exe</code> with a temporary profile, checks onboarding and key saving, creates a world, saves, opens the Three.js diorama, relaunches, and verifies the saved world appears in the library.

To test an installed copy instead, set <code>WS_EXE</code> to the installed executable:

~~~powershell
$env:WS_EXE = "$env:TEMP\ws-install\World Simulator Play God.exe"
node tests/packaged.test.mjs
Remove-Item Env:WS_EXE
~~~

### Silent installer check

The NSIS installer supports silent installation. <code>/D=</code> must be the last argument and the path must not be quoted:

~~~powershell
$dir = Join-Path $env:TEMP ("ws-install-" + [guid]::NewGuid().ToString("N"))
$installer = (Resolve-Path "release\WorldSimulator-PlayGod-Setup-1.0.1.exe").Path
$p = Start-Process -FilePath $installer -ArgumentList @("/S", "/D=$dir") -Wait -PassThru
"installer exit: $($p.ExitCode)"
Test-Path (Join-Path $dir "World Simulator Play God.exe")
~~~

Uninstall silently with the generated uninstaller:

~~~powershell
$uninstaller = Join-Path $dir "Uninstall World Simulator Play God.exe"
Start-Process -FilePath $uninstaller -ArgumentList "/S" -Wait
Test-Path $dir  # should be false after the uninstaller finishes
~~~

## Where data lives

The app uses Electron's user-data directory, normally:

~~~text
%APPDATA%\World Simulator Play God\
  settings.json
  openrouter.key
  saves\<world-id>.json
~~~

The key file keeps its historic <code>openrouter.key</code> name but can hold a key for either provider. It is encrypted with Windows DPAPI through Electron <code>safeStorage</code> and is never plaintext. The portable build uses the same app-data folder rather than a folder beside the executable, so moving the portable .exe does not move your worlds.

## Clean rebuild

If generated assets seem stale:

1. Close all running copies of the app.
2. Remove the generated <code>app/</code> and <code>release/</code> folders.
3. Run <code>npm.cmd run dist</code>.

Do not delete <code>src/</code>, <code>assets/icon.svg</code>, or <code>package-lock.json</code>.

## Troubleshooting

- **<code>npm.ps1 cannot be loaded</code>**: use <code>npm.cmd</code>.
- **Electron fails to launch with a Node error**: remove an inherited <code>ELECTRON_RUN_AS_NODE</code> variable from the environment before launching.
- **Playwright cannot launch Electron**: install the Electron binary with <code>npm.cmd install</code>; the suite uses the local Electron, not a browser download.
- **Icon build fails**: confirm <code>assets/icon.svg</code> exists and reinstall dependencies; resvg is a development dependency.
- **Antivirus blocks the unsigned installer**: this is expected for an unsigned build. Sign the release or allow the specific file after verifying its source.
- **The app opens but AI wishes fail**: confirm the key in Settings, the selected model, and the network connection. The 2D world and tutorial do not need them.

## Reproducibility notes

- <code>package-lock.json</code> is committed; use <code>npm ci</code> for the exact dependency graph.
- The renderer is bundled from source; no remote scripts, fonts, or CDN assets are loaded at runtime.
- The world generator is deterministic for a given name/seed, size, and climate.
- Screenshots and test profiles are temporary and excluded from the packaged app.
