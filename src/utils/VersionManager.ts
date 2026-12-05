export interface DetailedReleaseSection {
  category: 'Features' | 'Security & Core' | 'AI Employees' | 'Bug Fixes';
  items: string[];
}

export interface VersionInfo {
  version: string;
  releaseDate: string;
  releaseNotes: string[];
  detailedNotes?: DetailedReleaseSection[];
  downloadUrl?: string;
  patchUrl?: string;
  minRequiredVersion?: string;
  forceUpdate?: boolean;
}

export const CURRENT_APP_VERSION = '2.5.0';
export const DEFAULT_MANIFEST_URL = 'https://updates.jainamerp.com/releases/version.json';

/** Compare two semver strings (e.g., "2.5.1" vs "2.5.0"). Returns 1 if v1 > v2, -1 if v1 < v2, 0 if equal */
export function compareVersions(v1: string, v2: string): number {
  const p1 = v1.split('.').map((n) => parseInt(n, 10) || 0);
  const p2 = v2.split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(p1.length, p2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = p1[i] || 0;
    const num2 = p2[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/** Simulated mock remote version info for offline testing / demonstration */
export const MOCK_REMOTE_VERSION_INFO: VersionInfo = {
  version: '2.5.1',
  releaseDate: '2026-08-04',
  releaseNotes: [
    '⚡ Enhanced Low Stock Alert Widget with customizable threshold limiters',
    '🛡️ Improved local storage encryption vault & offline backup JSON exporter',
    '📊 Instant GST HSN auto-calculation for HM-HDPE & Laminated Poly Pouches',
    '📱 Updated Desktop .exe installer manifest & standalone packaging kit',
    '🤖 AI Employee Agent Hub with observable background execution stream',
  ],
  detailedNotes: [
    {
      category: 'Features',
      items: [
        'Desktop .exe Installer Kit compilation in Admin Control Hub',
        'Automatic startup schema validator and self-repair sentinel',
        'Direct CSV Activity Log Export for tamper-proof audit trails',
      ],
    },
    {
      category: 'AI Employees',
      items: [
        'Dedicated AI Agent Dashboard with live status monitoring',
        'Observable execution metrics for Smart Suggestions & Auto-Backup',
        'Autonomous WhatsApp watermarking and CorelDRAW vector queue',
      ],
    },
    {
      category: 'Security & Core',
      items: [
        'Non-destructive database migration with zero-data-loss rollback',
        'Read-Only app freeze guard during live patch installation',
        'Granular 15-module RBAC with immediate session auto-lock',
      ],
    },
    {
      category: 'Bug Fixes',
      items: [
        'Fixed decimal rounding discrepancies in transport bilty GST invoices',
        'Resolved duplicate party name group detection in Storage Diagnostics',
      ],
    },
  ],
  downloadUrl: 'https://updates.jainamerp.com/releases/JainamERP_Setup_v2.5.1.exe',
  patchUrl: 'https://updates.jainamerp.com/releases/patch-v2.5.1.json',
  forceUpdate: false,
};

export function isAppInReadOnlyMode(): boolean {
  return sessionStorage.getItem('jainam_readonly_mode') === 'true';
}

export function setAppReadOnlyMode(enabled: boolean): void {
  if (enabled) {
    sessionStorage.setItem('jainam_readonly_mode', 'true');
  } else {
    sessionStorage.removeItem('jainam_readonly_mode');
  }
  window.dispatchEvent(new CustomEvent('app_readonly_state_changed', { detail: { enabled } }));
}

export const VersionManager = {
  getCurrentVersion(): string {
    return localStorage.getItem('jainam_app_version') || CURRENT_APP_VERSION;
  },

  getManifestUrl(): string {
    return localStorage.getItem('jainam_version_manifest_url') || DEFAULT_MANIFEST_URL;
  },

  setManifestUrl(url: string): void {
    localStorage.setItem('jainam_version_manifest_url', url);
  },

  /** Check remote JSON manifest for updates */
  async checkForUpdates(customUrl?: string): Promise<{
    hasUpdate: boolean;
    latest: VersionInfo;
    current: string;
    isSimulated?: boolean;
  }> {
    const current = this.getCurrentVersion();
    const manifestUrl = customUrl || this.getManifestUrl();

    try {
      // Attempt real network fetch with a 4-second timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(manifestUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const remoteInfo: VersionInfo = await response.json();
        const hasUpdate = compareVersions(remoteInfo.version, current) > 0;
        return { hasUpdate, latest: remoteInfo, current };
      }
    } catch (err) {
      console.warn('VersionManager: Remote fetch failed or timed out. Checking simulated demo update state.', err);
    }

    // Fallback: Check if user toggled simulated update in local storage for testing
    const simulatedEnabled = localStorage.getItem('jainam_simulated_update_available') === 'true';
    if (simulatedEnabled) {
      const hasUpdate = compareVersions(MOCK_REMOTE_VERSION_INFO.version, current) > 0;
      return {
        hasUpdate,
        latest: MOCK_REMOTE_VERSION_INFO,
        current,
        isSimulated: true,
      };
    }

    // Default return when no update is found
    return {
      hasUpdate: false,
      latest: {
        version: current,
        releaseDate: new Date().toISOString().slice(0, 10),
        releaseNotes: ['Current app build is fully up to date.'],
      },
      current,
    };
  },

  /** Apply web patch update */
  applyWebPatch(version: string): void {
    localStorage.setItem('jainam_app_version', version);
    localStorage.removeItem('jainam_simulated_update_available');
    // Trigger window location reload to clear cache and boot latest assets
    window.location.reload();
  },
};
