# MindWeave Desktop (Windows Native App)

Native Windows application built with **Electron**, **NSIS (`.exe`)**, and **`electron-updater`**.

## Key Features

- **Hybrid Automatic Updates**:
  - **Live Publication Sync**: Loads the published MindWeave deployment (`MINDWEAVE_APP_URL`) and monitors `/api/desktop/publication-version` so every web release arrives immediately without reinstalling.
  - **Native Shell Auto-Update**: Uses `electron-updater` against `/api/desktop/updates/win` (`latest.yml` + `.exe` + `.blockmap`) to silently download and install native Windows updates when the desktop runtime changes.
- **Native Windows Notifications**: Bridges MindWeave's notification center directly to Windows Action Center and automatically silences OS notifications while **Focus Mode** is active.
- **Windows System Tray**: Keeps MindWeave available in the taskbar notification area with quick actions (New Mind Map, New Whiteboard, Focus Mode toggle, Check for Updates, Quit) and live unread count tooltip.

## Building the Windows `.exe` Installer Locally (Windows 10/11)

```bash
cd desktop
npm install
npm run build:win
```

Output artifacts are generated inside `desktop/release/`:
- `MindWeave-Setup-<version>.exe` (NSIS installer)
- `MindWeave-Setup-<version>.exe.blockmap` (differential update map)
- `latest.yml` (auto-updater manifest)

## Syncing Releases Automatically with Publications

The workflow in `.github/workflows/desktop-windows-release.yml` automatically builds the Windows `.exe` installer and `latest.yml` on `windows-latest` whenever a release is published or triggered.

To serve compiled Windows releases directly from the MindWeave server:
- Place the generated `MindWeave-Setup-*.exe`, `*.blockmap`, and `latest.yml` inside `desktop/release/` (or set `DESKTOP_RELEASE_DIR`), **or**
- Point `DESKTOP_RELEASE_BASE_URL` to your HTTPS release host (for example, `https://github.com/<owner>/<repo>/releases/latest/download`).
