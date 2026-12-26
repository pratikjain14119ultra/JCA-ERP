/**
 * DesktopInstallManager.ts
 * Utility for generating, packaging, and downloading desktop executable (.exe) installer
 * configurations, build shell scripts, Electron manifests, and InnoSetup/NSIS packaging manifests.
 */

import { CURRENT_APP_VERSION, VersionInfo } from './VersionManager';
import { recordAuditLog } from './auditLogger';

export interface DesktopBuildConfig {
  appName: string;
  appId: string;
  version: string;
  publisher: string;
  description: string;
  targetPlatform: 'win32-x64' | 'win32-ia32' | 'win32-arm64' | 'all';
  installerType: 'nsis' | 'inno_setup' | 'portable';
  autoUpdateUrl: string;
  buildTimestamp: string;
  outputFileName: string;
  includedAssets: string[];
}

export const DEFAULT_DESKTOP_BUILD_CONFIG: DesktopBuildConfig = {
  appName: 'Jainam ERP',
  appId: 'com.jainam.erp',
  version: CURRENT_APP_VERSION,
  publisher: 'JCA Services (Jainam Corp & Allied Services)',
  description: 'Enterprise Flexible Packaging Billing, Inventory, GST & AI Workflow Management System',
  targetPlatform: 'win32-x64',
  installerType: 'nsis',
  autoUpdateUrl: 'https://github.com/pratikjain14119ultra/JCA-ERP/releases',
  buildTimestamp: new Date().toISOString(),
  outputFileName: `JainamERP_Setup_v${CURRENT_APP_VERSION}.exe`,
  includedAssets: [
    'dist/**',
    'public/favicon.ico',
    'package.json',
    'electron-main.cjs',
    'electron/preload.js',
  ],
};

/** Generates the electron-builder package manifest */
export function generateElectronPackageManifest(config: DesktopBuildConfig = DEFAULT_DESKTOP_BUILD_CONFIG): string {
  const manifest = {
    name: 'jainam-erp',
    productName: config.appName,
    version: config.version,
    description: config.description,
    main: 'electron.js',
    author: config.publisher,
    scripts: {
      'electron:start': 'electron .',
      'electron:build:win': 'electron-builder --win nsis --x64',
      'electron:build:all': 'electron-builder -mwl',
    },
    build: {
      appId: config.appId,
      productName: config.appName,
      copyright: `Copyright © ${new Date().getFullYear()} ${config.publisher}`,
      directories: {
        output: 'dist-electron',
        buildResources: 'public',
      },
      win: {
        target: [
          {
            target: 'nsis',
            arch: ['x64'],
          },
        ],
        icon: 'public/favicon.ico',
        publisherName: config.publisher,
        verifyUpdateCodeSignature: false,
      },
      nsis: {
        oneClick: false,
        perMachine: false,
        allowToChangeInstallationDirectory: true,
        shortcutName: config.appName,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        uninstallDisplayName: `${config.appName} Uninstaller`,
      },
      publish: [
        {
          provider: 'generic',
          url: config.autoUpdateUrl,
        },
      ],
    },
  };

  return JSON.stringify(manifest, null, 2);
}

/** Generates an automated Windows PowerShell / CMD build script */
export function generateWindowsBuildScript(config: DesktopBuildConfig = DEFAULT_DESKTOP_BUILD_CONFIG): string {
  return `@echo off
REM ==============================================================================
REM   JAINAM ERP - STANDALONE WINDOWS .EXE INSTALLER BUILD SCRIPT
REM   Version: ${config.version} | Target: ${config.targetPlatform}
REM ==============================================================================

echo [1/5] Initializing build environment for ${config.appName} v${config.version}...
set NODE_ENV=production

echo [2/5] Building optimized web client assets...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Web client build failed. Aborting.
    pause
    exit /b %errorlevel%
)

echo [3/5] Compiling Electron Desktop Wrapper...
if not exist "dist-electron" mkdir dist-electron

echo [4/5] Packaging Executable via electron-builder (NSIS Installer Engine)...
npx electron-builder --win nsis --x64 --config.extraMetadata.version=${config.version}
if %errorlevel% neq 0 (
    echo [ERROR] Desktop installer compilation encountered an issue.
    pause
    exit /b %errorlevel%
)

echo [5/5] SUCCESS! Standalone installer compiled at:
echo       dist-electron\\${config.outputFileName}
echo ==============================================================================
echo Installation package is ready for enterprise distribution.
pause
`;
}

/** Generates InnoSetup compiler (.iss) script for legacy Windows compatibility */
export function generateInnoSetupScript(config: DesktopBuildConfig = DEFAULT_DESKTOP_BUILD_CONFIG): string {
  return `; ==============================================================================
; Inno Setup Script for ${config.appName}
; Generated: ${config.buildTimestamp}
; ==============================================================================

#define MyAppName "${config.appName}"
#define MyAppVersion "${config.version}"
#define MyAppPublisher "${config.publisher}"
#define MyAppExeName "JainamERP.exe"

[Setup]
AppId={{${config.appId}}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\\{#MyAppName}
DisableProgramGroupPage=yes
OutputDir=dist-installer
OutputBaseFilename=${config.outputFileName.replace('.exe', '')}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "dist\\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\\{#MyAppName}"; Filename: "{app}\\{#MyAppExeName}"
Name: "{autodesktop}\\{#MyAppName}"; Filename: "{app}\\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
`;
}

/**
 * Downloads a complete desktop installer build kit (.bat script + package manifest + instructions)
 */
export function triggerDesktopBuildKitDownload(config: DesktopBuildConfig = DEFAULT_DESKTOP_BUILD_CONFIG): {
  success: boolean;
  fileName: string;
} {
  try {
    const buildScript = generateWindowsBuildScript(config);
    const electronManifest = generateElectronPackageManifest(config);
    const innoSetupScript = generateInnoSetupScript(config);

    const bundleContent = `==============================================================================
JAINAM ERP - DESKTOP (.EXE) COMPILATION KIT (v${config.version})
==============================================================================

To build the standalone Windows .exe installer for your office PC:

1. Extract this build kit into your project root directory.
2. Ensure Node.js (v18+) is installed on your Windows machine.
3. Double-click "build_installer.bat" (or run it from CMD).
4. The compiled installer will be saved to:
   /dist-electron/${config.outputFileName}

------------------------------------------------------------------------------
FILE 1: build_installer.bat
------------------------------------------------------------------------------
${buildScript}

------------------------------------------------------------------------------
FILE 2: electron-builder-config.json
------------------------------------------------------------------------------
${electronManifest}

------------------------------------------------------------------------------
FILE 3: installer.iss (InnoSetup Script)
------------------------------------------------------------------------------
${innoSetupScript}
`;

    const blob = new Blob([bundleContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const downloadName = `JainamERP_Desktop_Installer_Kit_v${config.version}.txt`;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Also download the direct .bat file for direct 1-click execution
    const batBlob = new Blob([buildScript], { type: 'application/x-bat;charset=utf-8' });
    const batUrl = URL.createObjectURL(batBlob);
    const batLink = document.createElement('a');
    batLink.href = batUrl;
    batLink.download = `build_setup_v${config.version}.bat`;
    document.body.appendChild(batLink);
    batLink.click();
    document.body.removeChild(batLink);
    URL.revokeObjectURL(batUrl);

    recordAuditLog(
      'SYSTEM_CONFIG',
      'System',
      `Triggered compile setup kit for Desktop .exe installer v${config.version}`,
      undefined,
      { version: config.version, target: config.targetPlatform, installerType: config.installerType },
      'Super Admin',
      'info'
    );

    return { success: true, fileName: downloadName };
  } catch (err: any) {
    console.error('Desktop build kit download error:', err);
    return { success: false, fileName: '' };
  }
}
