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

declare const __APP_VERSION__: string;

export const CURRENT_APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : '2.7.0';
export const DEFAULT_MANIFEST_URL = 'https://api.github.com/repos/pratikjain14119ultra/JCA-ERP/releases/latest';
export const GITHUB_RELEASES_PAGE_URL = 'https://github.com/pratikjain14119ultra/JCA-ERP/releases/latest';

/** Compare two semver strings (e.g., "2.5.3" vs "2.5.2"). Returns 1 if v1 > v2, -1 if v1 < v2, 0 if equal */
export function compareVersions(v1: string, v2: string): number {
  const clean = (v: string) => String(v || '0.0.0').replace(/^v/i, '').split('-')[0];
  const p1 = clean(v1).split('.').map((n) => parseInt(n, 10) || 0);
  const p2 = clean(v2).split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(p1.length, p2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = p1[i] || 0;
    const num2 = p2[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/** Fallback release info metadata synced with CURRENT_APP_VERSION */
export const MOCK_REMOTE_VERSION_INFO: VersionInfo = {
  version: CURRENT_APP_VERSION,
  releaseDate: '2026-12-25',
  releaseNotes: [
    'Verified GitHub Releases auto-update feed via softprops/action-gh-release',
    'Improved local storage encryption vault & offline backup JSON exporter',
    'Real Gemini Vision OCR with multi-row invoice extraction and vendor invoice preservation',
    'Strict 3-Series GST / Vault / Master routing & Go-Live historical backfill guardrails',
    'Generalized Cost & Margin Calculator, Unit Converter, and Design Files & Assets modules',
  ],
  detailedNotes: [
    {
      category: 'Features',
      items: [
        'GitHub Releases desktop .exe installer publishing pipeline',
        'Automatic startup schema validator and self-repair sentinel',
        'Direct CSV Activity Log Export for tamper-proof audit trails',
      ],
    },
    {
      category: 'Security & Core',
      items: [
        'Non-destructive database migration with zero-data-loss rollback',
        'Read-Only safety guard released cleanly on transfer failure or completion',
        'Granular 15-module RBAC with immediate session auto-lock',
      ],
    },
    {
      category: 'Bug Fixes',
      items: [
        'Fixed desktop auto-updater version comparison and IPC listener cleanup',
        'Fixed startup persistence hydration guard against empty disk overwrite',
        'Unified strict Series 1 / Series 2 Vault classifier across Dashboard and Reports',
      ],
    },
  ],
  downloadUrl: GITHUB_RELEASES_PAGE_URL,
  forceUpdate: false,
};

function parseRemoteManifest(payload: any): VersionInfo | null {
  if (!payload || typeof payload !== 'object') return null;

  // Standard GitHub Releases API shape
  if (typeof payload.tag_name === 'string') {
    const cleanVersion = payload.tag_name.replace(/^v/i, '').trim();
    const notes = typeof payload.body === 'string' && payload.body.trim()
      ? payload.body
          .split(/\r?\n/)
          .map((line: string) => line.replace(/^[-*#•>\s]+/, '').trim())
          .filter(Boolean)
          .slice(0, 12)
      : [`Release v${cleanVersion} published on GitHub Releases.`];
    const exeAsset = Array.isArray(payload.assets)
      ? payload.assets.find((a: any) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.exe'))
      : null;

    return {
      version: cleanVersion,
      releaseDate: typeof payload.published_at === 'string'
        ? payload.published_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      releaseNotes: notes,
      downloadUrl: exeAsset?.browser_download_url || payload.html_url || GITHUB_RELEASES_PAGE_URL,
      forceUpdate: false,
    };
  }

  // Generic JSON manifest shape
  if (typeof payload.version === 'string' && payload.version.trim()) {
    return {
      version: payload.version.replace(/^v/i, '').trim(),
      releaseDate: payload.releaseDate || new Date().toISOString().slice(0, 10),
      releaseNotes: Array.isArray(payload.releaseNotes)
        ? payload.releaseNotes
        : typeof payload.releaseNotes === 'string'
          ? [payload.releaseNotes]
          : ['Performance, reliability, and security improvements.'],
      detailedNotes: payload.detailedNotes,
      downloadUrl: payload.downloadUrl || GITHUB_RELEASES_PAGE_URL,
      patchUrl: payload.patchUrl,
      minRequiredVersion: payload.minRequiredVersion,
      forceUpdate: Boolean(payload.forceUpdate),
    };
  }

  return null;
}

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
    return CURRENT_APP_VERSION;
  },

  getManifestUrl(): string {
    const saved = localStorage.getItem('jainam_version_manifest_url');
    if (saved && !saved.includes('updates.jainamerp.com')) {
      return saved;
    }
    return DEFAULT_MANIFEST_URL;
  },

  setManifestUrl(url: string): void {
    localStorage.setItem('jainam_version_manifest_url', url);
  },

  /** Check remote release feed (GitHub Releases API or custom JSON manifest) */
  async checkForUpdates(customUrl?: string): Promise<{
    hasUpdate: boolean;
    latest: VersionInfo;
    current: string;
    isSimulated?: boolean;
    error?: string;
  }> {
    const current = this.getCurrentVersion();
    const manifestUrl = customUrl || this.getManifestUrl();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(manifestUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/vnd.github+json, application/json' },
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const rawPayload = await response.json();
        const remoteInfo = parseRemoteManifest(rawPayload);
        if (remoteInfo) {
          const hasUpdate = compareVersions(remoteInfo.version, current) > 0;
          return { hasUpdate, latest: remoteInfo, current };
        }
      } else if (response.status !== 404) {
        return {
          hasUpdate: false,
          latest: {
            version: current,
            releaseDate: new Date().toISOString().slice(0, 10),
            releaseNotes: ['Unable to verify latest release right now.'],
          },
          current,
          error: `Release server returned HTTP ${response.status}.`,
        };
      }
    } catch (err: any) {
      console.warn('VersionManager: Remote fetch failed or timed out.', err);
      const simulatedEnabled = localStorage.getItem('jainam_simulated_update_available') === 'true';
      if (!simulatedEnabled) {
        return {
          hasUpdate: false,
          latest: {
            version: current,
            releaseDate: new Date().toISOString().slice(0, 10),
            releaseNotes: ['Offline or unable to reach GitHub Releases. Current build remains active.'],
          },
          current,
          error: err?.name === 'AbortError' ? 'Update check timed out.' : 'Unable to reach update server.',
        };
      }
    }

    // Optional offline simulation flag for testing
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

    return {
      hasUpdate: false,
      latest: {
        version: current,
        releaseDate: new Date().toISOString().slice(0, 10),
        releaseNotes: ['Current app build is fully up to date.'],
        downloadUrl: GITHUB_RELEASES_PAGE_URL,
      },
      current,
    };
  },

  /** Apply web patch update (reloads latest deployed assets) */
  applyWebPatch(version: string): void {
    localStorage.setItem('jainam_app_version', version);
    localStorage.removeItem('jainam_simulated_update_available');
    window.location.reload();
  },
};
