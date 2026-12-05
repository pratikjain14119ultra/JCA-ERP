# 🖥️ Windows Desktop (.EXE) Build & Packaging Guide
## Jainam Packwell Business Software

This guide explains how to package and compile the **Jainam Packwell ERP, Billing & Inventory System** into a standalone, offline-ready **Windows Desktop (.EXE)** installer and portable executable.

---

## 📋 Prerequisites

Before compiling the Windows application executable on your machine:

1. **Node.js**: Ensure Node.js (version 18+ or 20+) is installed on your computer.
   - Download from: [https://nodejs.org/](https://nodejs.org/)
2. **NPM**: Comes bundled with Node.js.
3. **Git** *(Optional)*: To clone or pull the codebase repository.

---

## ⚡ Quick Start: 1-Step EXE Build

We have configured convenient automation scripts in `package.json`. Open your terminal or Command Prompt in the project folder and run:

```bash
npm run dist
```

*Or alternatively:*

```bash
npm run build:exe
```

### What happens during `npm run dist`:
1. **Frontend & Server Build**: Runs `vite build` and compiles `server.ts` into `dist/`.
2. **Electron Packaging**: Triggers `electron-builder --win` using `electron-main.cjs`.
3. **Executable Generation**: Generates installers in the `dist-electron/` directory.

---

## 🛠️ Step-by-Step Manual Build Process

If you prefer to execute the build commands step by step:

### Step 1: Install Dependencies
Open terminal in the project root directory and run:
```bash
npm install
```

### Step 2: Build Web Assets & Server
Compile Vite assets and TypeScript files:
```bash
npm run build
```

### Step 3: Run Electron locally in Development Mode
Test the windowed desktop client locally before generating the installer:
```bash
npm run electron
```

### Step 4: Generate Windows .EXE Installer with electron-builder
Pack the application into a redistributable Windows setup file:
```bash
npx electron-builder --win
```

---

## 📂 Output Artifacts

Once the build finishes successfully, check the generated `dist-electron/` folder in your project root:

| Output File | Description | Usage |
| :--- | :--- | :--- |
| **`Jainam Packwell Business Software Setup 2.5.0.exe`** | NSIS Interactive Installer | Allows user to select install folder, creates Desktop & Start Menu shortcuts. |
| **`Jainam Packwell Business Software 2.5.0.exe`** | Portable Executable | Single standalone `.exe` that runs directly without installation. Ideal for USB drives. |

---

## 🔐 Local Data Persistence & Safety

- The desktop app uses Electron's isolated browser context with `contextIsolation: true` and `nodeIntegration: false` for security.
- Local ERP database snapshots, GST invoice logs, and inventory backups are saved directly in local storage & application state data directory on the client machine.
- Software updates are polled automatically via `VersionManager` and can be patched on-the-fly or updated via new `.exe` setup releases.

---

## ❓ Troubleshooting

- **Error: `electron-builder not found`**: Ensure you ran `npm install` first. You can also run `npx electron-builder --win`.
- **Icon Warning**: Ensure `public/favicon.ico` or icon asset exists in the root directory.
- **Port Conflict**: The internal server defaults to port `3000`. If port 3000 is occupied, free port 3000 or launch via standalone static loader built into `electron-main.js`.
