import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface PublicationVersionInfo {
  publicationId: string;
  desktopVersion: string;
  publishedAt: string;
  channel: 'stable';
}

export interface WindowsReleaseMetadata {
  platform: 'windows';
  version: string;
  publicationId: string;
  publishedAt: string;
  installerMode: 'exe-direct' | 'exe-remote' | 'unavailable';
  filename: string;
  sizeBytes: number | null;
  downloadUrl: string;
  updateFeedUrl: string;
  arch: 'x64';
  requirements: string;
}

export type ResolvedWindowsDownload =
  | { kind: 'file'; filePath: string; filename: string; contentType: string; sizeBytes: number }
  | { kind: 'redirect'; url: string }
  | { kind: 'unavailable' };

export type ResolvedUpdateArtifact =
  | { kind: 'file'; filePath: string; contentType: string }
  | { kind: 'redirect'; url: string }
  | { kind: 'not-found' };

const SAFE_ARTIFACT_FILENAME_REGEX = /^[a-zA-Z0-9._-]{1,128}\.(exe|yml|blockmap)$/;
const SERVER_BOOT_ISO = new Date().toISOString();

function readDesktopFile(filename: string): Buffer | null {
  const desktopDir = path.resolve(process.cwd(), 'desktop');
  const resolved = path.resolve(desktopDir, filename);
  if (!resolved.startsWith(desktopDir + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  return fs.readFileSync(resolved);
}

function readDesktopVersion(): string {
  try {
    const pkgBuf = readDesktopFile('package.json');
    if (pkgBuf) {
      const parsed = JSON.parse(pkgBuf.toString('utf8')) as { version?: string };
      if (typeof parsed.version === 'string' && /^\d+\.\d+\.\d+/.test(parsed.version.trim())) {
        return parsed.version.trim();
      }
    }
  } catch {
    // Fall back to default version
  }
  return '1.1.0';
}

function getReleaseDirectory(): string {
  const configured = (process.env.DESKTOP_RELEASE_DIR || '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'desktop', 'release');
}

function parseSafeHttpsUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    return null;
  }
  return null;
}

function findLocalWindowsExe(
  releaseDir: string
): { filePath: string; filename: string; version: string; sizeBytes: number } | null {
  if (!fs.existsSync(releaseDir)) {
    return null;
  }

  let versionFromYml: string | null = null;
  const ymlPath = path.resolve(releaseDir, 'latest.yml');
  if (ymlPath.startsWith(releaseDir + path.sep) && fs.existsSync(ymlPath)) {
    try {
      const ymlContent = fs.readFileSync(ymlPath, 'utf8');
      const versionMatch = ymlContent.match(/^version:\s*([0-9]+\.[0-9]+\.[0-9]+[^\s]*)/m);
      if (versionMatch) {
        versionFromYml = versionMatch[1].trim();
      }
      const pathMatch = ymlContent.match(/^path:\s*([^\r\n]+)/m);
      if (pathMatch) {
        const candidateName = pathMatch[1].trim().replace(/^['"]|['"]$/g, '');
        if (SAFE_ARTIFACT_FILENAME_REGEX.test(candidateName) && candidateName.endsWith('.exe')) {
          const resolvedExe = path.resolve(releaseDir, candidateName);
          if (resolvedExe.startsWith(releaseDir + path.sep) && fs.existsSync(resolvedExe)) {
            const stat = fs.statSync(resolvedExe);
            return {
              filePath: resolvedExe,
              filename: candidateName,
              version: versionFromYml || readDesktopVersion(),
              sizeBytes: stat.size,
            };
          }
        }
      }
    } catch {
      // Fall through to directory scan
    }
  }

  try {
    const entries = fs
      .readdirSync(releaseDir)
      .filter((name) => SAFE_ARTIFACT_FILENAME_REGEX.test(name) && name.endsWith('.exe'))
      .sort()
      .reverse();

    if (entries.length > 0) {
      const filename = entries[0];
      const resolvedExe = path.resolve(releaseDir, filename);
      if (resolvedExe.startsWith(releaseDir + path.sep) && fs.existsSync(resolvedExe)) {
        const stat = fs.statSync(resolvedExe);
        const verMatch = filename.match(/(\d+\.\d+\.\d+)/);
        return {
          filePath: resolvedExe,
          filename,
          version: versionFromYml || (verMatch ? verMatch[1] : readDesktopVersion()),
          sizeBytes: stat.size,
        };
      }
    }
  } catch {
    // Ignore read errors
  }

  return null;
}

/**
 * Computes a stable fingerprint for the currently active MindWeave publication so the native
 * Windows desktop app can detect new web releases in real time and offer seamless UI syncing.
 */
export function getPublicationVersionInfo(): PublicationVersionInfo {
  const desktopVersion = readDesktopVersion();
  const explicitId = (process.env.APP_PUBLICATION_ID || process.env.K_REVISION || '').trim();
  const distIndexPath = path.resolve(process.cwd(), 'dist', 'index.html');

  const hash = crypto.createHash('sha256');
  hash.update(desktopVersion);

  let publishedAt = SERVER_BOOT_ISO;
  if (explicitId) {
    hash.update(explicitId);
  }

  if (fs.existsSync(distIndexPath)) {
    try {
      const stat = fs.statSync(distIndexPath);
      const content = fs.readFileSync(distIndexPath);
      hash.update(content);
      publishedAt = stat.mtime.toISOString();
    } catch {
      hash.update(SERVER_BOOT_ISO);
    }
  } else {
    hash.update(SERVER_BOOT_ISO);
  }

  const shortHash = hash.digest('hex').slice(0, 12);
  const publicationId = `${desktopVersion}-${shortHash}`;

  return {
    publicationId,
    desktopVersion,
    publishedAt,
    channel: 'stable',
  };
}

/**
 * Strictly sanitize the resolved origin URL before embedding it in desktop config or release metadata.
 */
export function resolveSafeAppOrigin(protocol: string, host: string | undefined): string {
  const safeProto = protocol === 'http' ? 'http' : 'https';
  const candidate = (host || '').trim().split(',')[0].trim();
  if (/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(candidate)) {
    return `${safeProto}://${candidate}`;
  }
  const envUrl = (process.env.APP_URL || '').trim();
  try {
    const parsed = new URL(envUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to localhost
  }
  return 'http://localhost:3000';
}

export function getWindowsReleaseMetadata(appOrigin: string): WindowsReleaseMetadata {
  const pubInfo = getPublicationVersionInfo();
  const releaseDir = getReleaseDirectory();
  const localExe = findLocalWindowsExe(releaseDir);
  const updateFeedUrl = `${appOrigin}/api/desktop/updates/win`;
  const defaultExeName = `MindWeave-Setup-${pubInfo.desktopVersion}.exe`;

  if (localExe) {
    return {
      platform: 'windows',
      version: localExe.version,
      publicationId: pubInfo.publicationId,
      publishedAt: pubInfo.publishedAt,
      installerMode: 'exe-direct',
      filename: localExe.filename,
      sizeBytes: localExe.sizeBytes,
      downloadUrl: '/api/desktop/download/windows',
      updateFeedUrl,
      arch: 'x64',
      requirements: 'Windows 10 / 11 (64-bit)',
    };
  }

  const remoteDirectExe = parseSafeHttpsUrl(process.env.DESKTOP_WINDOWS_DOWNLOAD_URL);
  const remoteBaseUrl = parseSafeHttpsUrl(process.env.DESKTOP_RELEASE_BASE_URL);
  if (remoteDirectExe || remoteBaseUrl) {
    return {
      platform: 'windows',
      version: pubInfo.desktopVersion,
      publicationId: pubInfo.publicationId,
      publishedAt: pubInfo.publishedAt,
      installerMode: 'exe-remote',
      filename: defaultExeName,
      sizeBytes: null,
      downloadUrl: '/api/desktop/download/windows',
      updateFeedUrl,
      arch: 'x64',
      requirements: 'Windows 10 / 11 (64-bit)',
    };
  }

  return {
    platform: 'windows',
    version: pubInfo.desktopVersion,
    publicationId: pubInfo.publicationId,
    publishedAt: pubInfo.publishedAt,
    installerMode: 'unavailable',
    filename: defaultExeName,
    sizeBytes: null,
    downloadUrl: '/api/desktop/download/windows',
    updateFeedUrl,
    arch: 'x64',
    requirements: 'Windows 10 / 11 (64-bit)',
  };
}

/**
 * Resolves `electron-updater` feed artifacts (`latest.yml`, `.blockmap`, `.exe`) safely.
 */
export function resolveWindowsUpdateArtifact(rawFilename: string): ResolvedUpdateArtifact {
  const filename = (rawFilename || '').trim();
  if (!SAFE_ARTIFACT_FILENAME_REGEX.test(filename)) {
    return { kind: 'not-found' };
  }

  const releaseDir = getReleaseDirectory();
  const resolved = path.resolve(releaseDir, filename);
  if (resolved.startsWith(releaseDir + path.sep) && fs.existsSync(resolved)) {
    const contentType = filename.endsWith('.yml')
      ? 'text/yaml; charset=utf-8'
      : filename.endsWith('.exe')
      ? 'application/vnd.microsoft.portable-executable'
      : 'application/octet-stream';
    return { kind: 'file', filePath: resolved, contentType };
  }

  const remoteBaseUrl = parseSafeHttpsUrl(process.env.DESKTOP_RELEASE_BASE_URL);
  if (remoteBaseUrl) {
    return {
      kind: 'redirect',
      url: `${remoteBaseUrl}/${encodeURIComponent(filename)}`,
    };
  }

  return { kind: 'not-found' };
}

/**
 * Resolves the direct Windows NSIS executable installer (.exe). Never falls back to a .zip archive.
 */
export function resolveWindowsInstallerDownload(): ResolvedWindowsDownload {
  const releaseDir = getReleaseDirectory();
  const localExe = findLocalWindowsExe(releaseDir);

  if (localExe) {
    return {
      kind: 'file',
      filePath: localExe.filePath,
      filename: localExe.filename,
      contentType: 'application/vnd.microsoft.portable-executable',
      sizeBytes: localExe.sizeBytes,
    };
  }

  const remoteDirectExe = parseSafeHttpsUrl(process.env.DESKTOP_WINDOWS_DOWNLOAD_URL);
  if (remoteDirectExe) {
    return { kind: 'redirect', url: remoteDirectExe };
  }

  const remoteBaseUrl = parseSafeHttpsUrl(process.env.DESKTOP_RELEASE_BASE_URL);
  const version = readDesktopVersion();
  if (remoteBaseUrl) {
    return {
      kind: 'redirect',
      url: `${remoteBaseUrl}/${encodeURIComponent(`MindWeave-Setup-${version}.exe`)}`,
    };
  }

  return { kind: 'unavailable' };
}
