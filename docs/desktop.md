# Windows desktop

Download the Windows x64 setup file from [GitHub Releases](https://github.com/suzhiboy/readmezoom/releases). The standard installer can use the WebView2 runtime already installed on your PC. It needs a connection only if Windows has to install that runtime. The editor works offline for screenshot import, tour editing, project save and open, and export. MP4 export uses the H.264 encoder available to WebView2.

Click **Check for updates** in the toolbar to see whether a newer version is available. Save your editable tour before choosing **Download and install**. Checking and downloading an update requires a connection to GitHub. The app verifies the installer signature before starting the Windows installer.

For an update from a setup file, save your tour as JSON, close ReadmeZoom, and run the newer setup file over the existing installation. Reopen the saved tour from the folder button after setup. The Windows 1.5.0 to 1.5.1 upgrade was tested with a saved tour and a Chinese language preference.

## Build on Windows

Install Node.js 22.16 or later, the stable Rust MSVC toolchain, Microsoft C++ Build Tools, and WebView2. From the repository root, run `npm ci`. Provide `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` for the configured update signing key, then run `npm run desktop -- build --ci`. The NSIS installer and `.sig` file are in `src-tauri/target/release/bundle/nsis/`. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) · [Tauri update signing](https://v2.tauri.app/plugin/updater/#signing-updates)

For setup on a machine without WebView2 or an internet connection, build with `npm run desktop -- build --ci --config src-tauri/tauri.offline.conf.json`. This bundles the full WebView2 runtime installer. Use the standard installer for the update manifest so installed copies can download a smaller package.

The version for the desktop app comes from `package.json`. Update `package-lock.json` and the desktop Cargo package version when incrementing it. To build on GitHub, run the `Draft Windows release` workflow with the matching `vX.Y.Z` tag and the two repository signing secrets. It attaches the signed installer, `latest.json`, and `SHA256SUMS.txt` to a draft release. For a locally built installer, run `./scripts/prepare-windows-release.ps1 -Tag vX.Y.Z -RepositoryUrl https://github.com/suzhiboy/readmezoom` to assemble the same files. Use `-IncludeOffline` if you also kept the full installer and signature with `-offline-setup` in their names. Publish the draft as the latest stable release after checking its assets. Keep the same update signing key for subsequent releases so existing installs can verify them.
