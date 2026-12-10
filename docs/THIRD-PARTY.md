# Third-Party Notices

World Simulator: Play God is built with the following open-source projects and fonts. The full texts are in [licenses/](licenses/) and the packaged app includes them under <code>resources/licenses/</code> and <code>resources/THIRD-PARTY-NOTICES.txt</code>.

| Component | Version | License | Role |
|---|---|---|---|
| [Electron](https://www.electronjs.org/) | 45.6.2 | MIT | Desktop runtime. Bundled license: <code>LICENSE.electron.txt</code>. |
| [Chromium](https://www.chromium.org/) | as embedded in Electron | BSD-style and third-party licenses | Rendering engine. Bundled license: <code>LICENSES.chromium.html</code>. |
| [Node.js](https://nodejs.org/) | as embedded in Electron | MIT and third-party licenses | Main-process runtime. |
| [Three.js](https://threejs.org/) | 0.187.0 | MIT | Optional 3D inspection diorama. |
| [Sora](https://fonts.google.com/specimen/Sora) | via @fontsource 5.3.1 | SIL OFL 1.1 | Interface and display type. |
| [Unbounded](https://fonts.google.com/specimen/Unbounded) | via @fontsource 5.3.1 | SIL OFL 1.1 | Display type. |
| [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) | via @fontsource 5.3.2 | SIL OFL 1.1 | Small labels and metadata. |
| [esbuild](https://esbuild.github.io/) | 0.28.2 | MIT | Development bundler. Not shipped at runtime. |
| [electron-builder](https://www.electron.build/) | 26.18.0 | MIT | Packaging tool. Not shipped at runtime. |
| [Playwright](https://playwright.dev/) | 1.65.2 | Apache-2.0 | End-to-end testing. Not shipped at runtime. |
| [@resvg/resvg-js](https://github.com/thx/resvg-js) | 2.6.2 | MPL-2.0 | Development icon rasterizer. Not shipped at runtime. |

## Notes

- Electron's installer includes <code>LICENSE.electron.txt</code> and <code>LICENSES.chromium.html</code> in the installed application folder.
- Three.js and the three font families are the runtime components that are redistributed inside the app; their full license texts are included in the packaged <code>resources/licenses/</code> folder.
- Build/test-only tools are listed for transparency. Their binaries are not included in the shipped application.
- No remote CDN, font service, analytics SDK, or crash reporter is used at runtime.

## Brand assets

The AshWorkz name, ember mark, splash artwork, main-menu artwork, and the World Simulator interface are © 2026 AshWorkz and are not covered by the open-source licenses above. They were created from the supplied SplashCreator export and project artwork.

See the packaged plain-text notice at <code>resources/THIRD-PARTY-NOTICES.txt</code> or the source file [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
