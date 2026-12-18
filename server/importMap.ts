import dns from 'dns/promises';
import net from 'net';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import type { ImportedMindMapPayload, ImportedTopicNode } from '../src/types/mindmap.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_WEB_BYTES = 4 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 5;

const ALLOWED_ICON_IDS = new Set([
  'star',
  'check',
  'idea',
  'flag',
  'alert',
  'rocket',
  'target',
  'zap',
  'sparkles',
  'trending-up',
  'bar-chart',
  'activity',
  'users',
  'message',
  'mail',
  'bell',
  'calendar',
  'clock',
  'briefcase',
  'credit-card',
  'award',
  'thumbs-up',
  'heart',
  'code',
  'database',
  'cloud',
  'cpu',
  'bug',
  'wrench',
  'settings',
  'lock',
  'key',
  'shield',
  'globe',
  'compass',
  'map-pin',
  'layers',
  'folder',
  'file-text',
  'book-open',
  'search',
  'tag',
  'help',
  'home',
]);

export class ImportError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ImportError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'GEMINI_API_KEY is not configured in server environment secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrBlockedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    const v4Match = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Match) {
      return isPrivateOrBlockedIpv4(v4Match[1]);
    }
    return false;
  }
  return true;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ImportError(400, 'INVALID_URL', 'Please enter a valid http:// or https:// URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ImportError(400, 'INVALID_URL', 'Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new ImportError(400, 'INVALID_URL', 'URLs with embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new ImportError(400, 'BLOCKED_URL', 'Internal or local network URLs cannot be imported.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new ImportError(400, 'BLOCKED_URL', 'Private or loopback IP addresses cannot be imported.');
    }
    return parsed;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch {
    throw new ImportError(422, 'DNS_FAILED', `Could not resolve host "${hostname}".`);
  }

  if (!addresses.length || addresses.some((entry) => isPrivateOrBlockedIp(entry.address))) {
    throw new ImportError(400, 'BLOCKED_URL', 'Target host resolves to a restricted network address.');
  }

  return parsed;
}

async function readResponseBufferLimited(response: Response, maxBytes: number): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new ImportError(413, 'FILE_TOO_LARGE', 'Remote file exceeds maximum allowed size.');
    }
    return Buffer.from(ab);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new ImportError(413, 'FILE_TOO_LARGE', 'Remote file exceeds maximum allowed size.');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks, total);
}

interface SafeFetchResult {
  finalUrl: URL;
  status: number;
  contentType: string;
  body: Buffer;
  cookies: string;
}

export async function safeFetchExternal(
  rawUrl: string,
  extraHeaders: Record<string, string> = {},
  maxBytes = MAX_WEB_BYTES
): Promise<SafeFetchResult> {
  let currentUrl = await assertSafeExternalUrl(rawUrl);
  const collectedCookies = new Map<string, string>();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const cookieHeader = Array.from(collectedCookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      ...extraHeaders,
    };
    if (cookieHeader) {
      headers['Cookie'] = cookieHeader;
    }

    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const setCookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
    for (const rawCookie of setCookies) {
      const pair = rawCookie.split(';')[0];
      const eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        collectedCookies.set(pair.slice(0, eqIdx).trim(), pair.slice(eqIdx + 1).trim());
      }
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        break;
      }
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await assertSafeExternalUrl(nextUrl.toString());
      continue;
    }

    const body = await readResponseBufferLimited(response, maxBytes);
    const cookieOut = Array.from(collectedCookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    return {
      finalUrl: currentUrl,
      status: response.status,
      contentType: (response.headers.get('content-type') || '').toLowerCase(),
      body,
      cookies: cookieOut,
    };
  }

  throw new ImportError(422, 'TOO_MANY_REDIRECTS', 'Too many redirects while fetching the URL.');
}

function sanitizeSafeLink(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeTopicNodes(rawList: unknown, depth = 1): ImportedTopicNode[] {
  if (!Array.isArray(rawList) || depth > 6) return [];
  const result: ImportedTopicNode[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const rawText =
      typeof record.text === 'string'
        ? record.text
        : typeof record.title === 'string'
        ? record.title
        : typeof record.name === 'string'
        ? record.name
        : '';
    const cleanText = stripHtmlTags(rawText).slice(0, 300);
    if (!cleanText) continue;

    const note =
      typeof record.note === 'string' && record.note.trim()
        ? stripHtmlTags(record.note).slice(0, 2000)
        : undefined;
    const link = sanitizeSafeLink(record.link ?? record.url);
    const icon =
      typeof record.icon === 'string' && ALLOWED_ICON_IDS.has(record.icon)
        ? record.icon
        : null;
    const color =
      typeof record.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(record.color)
        ? record.color
        : null;
    const children = sanitizeTopicNodes(record.children, depth + 1);

    result.push({
      text: cleanText,
      ...(note ? { note } : {}),
      ...(link ? { link } : {}),
      ...(icon ? { icon } : {}),
      ...(color ? { color } : {}),
      ...(children.length > 0 ? { children } : {}),
    });
  }

  return result;
}

function buildTopicSchema(depth: number): Schema {
  const properties: Record<string, Schema> = {
    text: {
      type: Type.STRING,
      description: 'Concise topic label (2 to 8 words).',
    },
    note: {
      type: Type.STRING,
      description: 'Optional short supporting note or summary (1 sentence max).',
    },
    icon: {
      type: Type.STRING,
      description:
        'Optional icon ID from: star, check, idea, flag, alert, rocket, target, zap, sparkles, trending-up, bar-chart, activity, users, message, mail, bell, calendar, clock, briefcase, credit-card, award, thumbs-up, heart, code, database, cloud, cpu, bug, wrench, settings, lock, key, shield, globe, compass, map-pin, layers, folder, file-text, book-open, search, tag, help, home.',
    },
  };

  if (depth < 4) {
    properties.children = {
      type: Type.ARRAY,
      description: 'Subtopics under this topic.',
      items: buildTopicSchema(depth + 1),
    };
  }

  return {
    type: Type.OBJECT,
    properties,
    required: ['text'],
  };
}

const MINDMAP_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short central title of the mind map (2 to 8 words).',
    },
    branches: {
      type: Type.ARRAY,
      description: 'Top-level main branches radiating from the central title (3 to 8 branches).',
      items: buildTopicSchema(1),
    },
  },
  required: ['title', 'branches'],
};

function parseGeminiMindMapResponse(
  rawText: string | undefined,
  fallbackTitle: string,
  sourceType: ImportedMindMapPayload['sourceType'],
  sourceUrl?: string
): ImportedMindMapPayload {
  if (!rawText) {
    throw new ImportError(502, 'EMPTY_AI_RESPONSE', 'Could not extract any mind map structure.');
  }
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new ImportError(502, 'INVALID_AI_RESPONSE', 'Failed to parse generated mind map JSON.');
  }

  const title =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim().slice(0, 120)
      : fallbackTitle.slice(0, 120);
  const branches = sanitizeTopicNodes(parsed.branches);

  if (branches.length === 0) {
    throw new ImportError(422, 'NO_TOPICS_FOUND', 'No structured topics could be extracted from the source.');
  }

  return {
    title,
    sourceType,
    ...(sourceUrl ? { sourceUrl } : {}),
    branches,
  };
}

function isMindMeisterHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'mindmeister.com' ||
    lower.endsWith('.mindmeister.com') ||
    lower === 'mm.tt' ||
    lower.endsWith('.mm.tt')
  );
}

function extractMindMeisterIdAndToken(url: URL): { mapId: string | null; shareToken: string | null } {
  const shareToken = url.searchParams.get('t') || url.searchParams.get('share_token');
  const pathPatterns = [
    /^\/app\/map\/(\d+)/,
    /^\/map\/(\d+)/,
    /^\/maps\/show\/(\d+)/,
    /^\/maps\/public_map_shell\/(\d+)/,
    /^\/(\d+)(?:\/|$)/,
  ];

  for (const pattern of pathPatterns) {
    const m = url.pathname.match(pattern);
    if (m?.[1]) {
      return { mapId: m[1], shareToken };
    }
  }
  return { mapId: null, shareToken };
}

function extractHexColor(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  return null;
}

function parseMindMeisterNodeColor(node: Record<string, unknown>): string | null {
  const direct = extractHexColor(node.color) || extractHexColor(node.backgroundColor);
  if (direct) return direct;
  if (node.style && typeof node.style === 'object') {
    const style = node.style as Record<string, unknown>;
    return (
      extractHexColor(style.backgroundColor) ||
      extractHexColor(style.background) ||
      extractHexColor(style.borderColor) ||
      extractHexColor(style.color)
    );
  }
  return null;
}

function parseMindMeisterTreePayload(
  rawData: unknown,
  sourceUrl: string
): ImportedMindMapPayload | null {
  if (!rawData || typeof rawData !== 'object') return null;
  const data = rawData as Record<string, unknown>;

  // Case 1: Recursive `root` node with nested `children`
  const rootObj =
    (data.root && typeof data.root === 'object' ? (data.root as Record<string, unknown>) : null) ||
    (data.map && typeof data.map === 'object' && (data.map as Record<string, unknown>).root
      ? ((data.map as Record<string, unknown>).root as Record<string, unknown>)
      : null);

  if (rootObj && Array.isArray(rootObj.children)) {
    const convertNode = (n: Record<string, unknown>): ImportedTopicNode | null => {
      const rawTitle =
        typeof n.title === 'string'
          ? n.title
          : typeof n.text === 'string'
          ? n.text
          : typeof n.name === 'string'
          ? n.name
          : '';
      const text = stripHtmlTags(rawTitle).slice(0, 300);
      if (!text) return null;
      const children = Array.isArray(n.children)
        ? n.children
            .map((c) => (c && typeof c === 'object' ? convertNode(c as Record<string, unknown>) : null))
            .filter((c): c is ImportedTopicNode => Boolean(c))
        : [];
      const note =
        typeof n.note === 'string' && n.note.trim()
          ? stripHtmlTags(n.note).slice(0, 2000)
          : undefined;
      const link = sanitizeSafeLink(n.link ?? n.url);
      const color = parseMindMeisterNodeColor(n);

      return {
        text,
        ...(note ? { note } : {}),
        ...(link ? { link } : {}),
        ...(color ? { color } : {}),
        ...(children.length > 0 ? { children } : {}),
      };
    };

    const rootTitle = stripHtmlTags(
      String(rootObj.title || rootObj.text || data.title || 'MindMeister Map')
    ).slice(0, 120);
    const branches = rootObj.children
      .map((c) => (c && typeof c === 'object' ? convertNode(c as Record<string, unknown>) : null))
      .filter((c): c is ImportedTopicNode => Boolean(c));

    if (branches.length > 0) {
      return {
        title: rootTitle || 'MindMeister Map',
        sourceType: 'mindmeister',
        sourceUrl,
        branches,
      };
    }
  }

  // Case 2: Flat `ideas` / `nodes` array or dictionary (classic MindMeister schema)
  const rawIdeas = data.ideas ?? data.nodes;
  const ideaList: Record<string, unknown>[] = Array.isArray(rawIdeas)
    ? rawIdeas.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    : rawIdeas && typeof rawIdeas === 'object'
    ? Object.values(rawIdeas as Record<string, unknown>).filter(
        (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')
      )
    : [];

  if (ideaList.length > 1) {
    const byId = new Map<string, Record<string, unknown>>();
    const childrenByParent = new Map<string, Record<string, unknown>[]>();
    let rootItem: Record<string, unknown> | null = null;

    for (const idea of ideaList) {
      const id = idea.id !== undefined && idea.id !== null ? String(idea.id) : '';
      if (!id) continue;
      byId.set(id, idea);
      const parentVal = idea.parent ?? idea.parent_id ?? idea.parentId;
      if (parentVal === null || parentVal === undefined || parentVal === '' || idea.isroot === true) {
        if (!rootItem) rootItem = idea;
      } else {
        const pid = String(parentVal);
        const bucket = childrenByParent.get(pid) || [];
        bucket.push(idea);
        childrenByParent.set(pid, bucket);
      }
    }

    if (!rootItem && data.rootId !== undefined && data.rootId !== null) {
      rootItem = byId.get(String(data.rootId)) || null;
    }
    if (!rootItem) {
      rootItem = ideaList[0] || null;
    }

    if (rootItem && rootItem.id !== undefined) {
      const visited = new Set<string>();
      const buildBranch = (item: Record<string, unknown>): ImportedTopicNode | null => {
        const id = String(item.id);
        if (visited.has(id)) return null;
        visited.add(id);

        const rawTitle =
          typeof item.title === 'string'
            ? item.title
            : typeof item.text === 'string'
            ? item.text
            : typeof item.name === 'string'
            ? item.name
            : '';
        const text = stripHtmlTags(rawTitle).slice(0, 300);
        if (!text) return null;

        const rawKids = (childrenByParent.get(id) || []).slice().sort((a, b) => {
          const ra = Number(a.rank ?? a.order ?? 0);
          const rb = Number(b.rank ?? b.order ?? 0);
          return ra - rb;
        });

        const children = rawKids
          .map(buildBranch)
          .filter((c): c is ImportedTopicNode => Boolean(c));

        const note =
          typeof item.note === 'string' && item.note.trim()
            ? stripHtmlTags(item.note).slice(0, 2000)
            : undefined;
        const link = sanitizeSafeLink(item.link ?? item.url);
        const color = parseMindMeisterNodeColor(item);

        return {
          text,
          ...(note ? { note } : {}),
          ...(link ? { link } : {}),
          ...(color ? { color } : {}),
          ...(children.length > 0 ? { children } : {}),
        };
      };

      const rootId = String(rootItem.id);
      visited.add(rootId);
      const topChildren = (childrenByParent.get(rootId) || []).slice().sort((a, b) => {
        const ra = Number(a.rank ?? a.order ?? 0);
        const rb = Number(b.rank ?? b.order ?? 0);
        return ra - rb;
      });
      const branches = topChildren
        .map(buildBranch)
        .filter((c): c is ImportedTopicNode => Boolean(c));

      if (branches.length > 0) {
        const rootTitle = stripHtmlTags(
          String(rootItem.title || rootItem.text || data.title || 'MindMeister Map')
        ).slice(0, 120);
        return {
          title: rootTitle || 'MindMeister Map',
          sourceType: 'mindmeister',
          sourceUrl,
          branches,
        };
      }
    }
  }

  return null;
}

async function tryImportMindMeister(url: URL): Promise<ImportedMindMapPayload> {
  const { mapId, shareToken } = extractMindMeisterIdAndToken(url);
  if (!mapId) {
    throw new ImportError(
      422,
      'MINDMEISTER_INVALID_LINK',
      'Could not find a MindMeister map ID in this URL. Try copying the full map link, publishing the map, or exporting it as a PDF.'
    );
  }

  // Obtain MindMeister session + XSRF token if issued
  const initResp = await safeFetchExternal(
    `https://www.mindmeister.com/maps/show/${mapId}${shareToken ? `?t=${encodeURIComponent(shareToken)}` : ''}`,
    { Accept: 'text/html,application/xhtml+xml' }
  ).catch(() => null);

  const cookies = initResp?.cookies || '';
  const xsrfMatch = cookies.match(/XSRF-TOKEN=([^;]+)/);
  const xsrfToken = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';

  const candidateJsonUrls: string[] = [];
  if (shareToken) {
    candidateJsonUrls.push(
      `https://www.mindmeister.com/maps/content.json?idea_id=${mapId}&isPublicView=false&isEmbeddedMapEditor=false&isPrintView=false&share_token=${encodeURIComponent(shareToken)}`,
      `https://www.mindmeister.com/app/api/maps/content.json?idea_id=${mapId}&isPublicView=false&isEmbeddedMapEditor=false&isPrintView=false&share_token=${encodeURIComponent(shareToken)}`
    );
  }
  candidateJsonUrls.push(
    `https://www.mindmeister.com/maps/content.json?idea_id=${mapId}&isPublicView=true&isEmbeddedMapEditor=false&isPrintView=false`,
    `https://www.mindmeister.com/app/api/maps/content.json?idea_id=${mapId}&isPublicView=true&isEmbeddedMapEditor=false&isPrintView=false`
  );

  let sawPermissionDenied = false;
  let sawNotPublished = false;

  for (const endpoint of candidateJsonUrls) {
    const res = await safeFetchExternal(endpoint, {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(xsrfToken ? { 'X-CSRF-Token': xsrfToken } : {}),
      ...(cookies ? { Cookie: cookies } : {}),
    }).catch(() => null);

    if (!res) continue;
    const bodyText = res.body.toString('utf8');

    if (res.status === 401 || res.status === 403 || bodyText.includes('do not have permissions')) {
      sawPermissionDenied = true;
      continue;
    }
    if (res.status === 404 || bodyText.includes('not published')) {
      sawNotPublished = true;
      continue;
    }

    if (res.status >= 200 && res.status < 300) {
      try {
        const json = JSON.parse(bodyText) as unknown;
        const parsed = parseMindMeisterTreePayload(json, url.toString());
        if (parsed) return parsed;
      } catch {
        // Ignore non-JSON response
      }
    }
  }

  // Try public_map_shell HTML for publicly published MindMeister maps
  const publicShell = await safeFetchExternal(
    `https://www.mindmeister.com/maps/public_map_shell/${mapId}${shareToken ? `?t=${encodeURIComponent(shareToken)}` : ''}`,
    {
      Accept: 'text/html,application/xhtml+xml',
      ...(cookies ? { Cookie: cookies } : {}),
    }
  ).catch(() => null);

  if (publicShell) {
    const shellText = publicShell.body.toString('utf8');
    if (shellText.includes('This map is not published')) {
      sawNotPublished = true;
    } else if (publicShell.status >= 200 && publicShell.status < 300) {
      const jsonMatches = [
        ...shellText.matchAll(/<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi),
        ...shellText.matchAll(/mapBetaData\s*=\s*(\{[\s\S]*?\});/g),
      ];
      for (const m of jsonMatches) {
        try {
          const parsed = parseMindMeisterTreePayload(JSON.parse(m[1]), url.toString());
          if (parsed) return parsed;
        } catch {
          // Continue scanning script blocks
        }
      }
    }
  }

  if (sawPermissionDenied || sawNotPublished) {
    throw new ImportError(
      422,
      'MINDMEISTER_AUTH_REQUIRED',
      'MindMeister blocked external access to this map because it is private or not publicly published (HTTP 401/404). To import it into MindWeave: either set the map to "Publish Map" (public) in MindMeister, or export it from MindMeister as a PDF and upload it in the PDF tab.'
    );
  }

  throw new ImportError(
    422,
    'MINDMEISTER_UNAVAILABLE',
    'Could not read the MindMeister map structure from this link. Please export the map as a PDF in MindMeister and import it via the PDF tab.'
  );
}

function parseMarkdownOutline(
  markdown: string,
  fallbackTitle: string,
  sourceUrl?: string
): ImportedMindMapPayload | null {
  const lines = markdown.split(/\r?\n/);
  let title = fallbackTitle;
  const rootChildren: ImportedTopicNode[] = [];
  const stack: Array<{ level: number; node: ImportedTopicNode }> = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = stripHtmlTags(headingMatch[2]).slice(0, 300);
      if (!text) continue;

      if (level === 1 && title === fallbackTitle && rootChildren.length === 0) {
        title = text.slice(0, 120);
        continue;
      }

      const node: ImportedTopicNode = { text, children: [] };
      while (stack.length > 0 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }
      if (stack.length === 0) {
        rootChildren.push(node);
      } else {
        stack[stack.length - 1].node.children = stack[stack.length - 1].node.children || [];
        stack[stack.length - 1].node.children!.push(node);
      }
      stack.push({ level, node });
      continue;
    }

    const bulletMatch = rawLine.match(/^(\s*)[-*+]\s+(.+)$/);
    if (bulletMatch) {
      const indentSpaces = bulletMatch[1].replace(/\t/g, '  ').length;
      const bulletLevel = 10 + Math.floor(indentSpaces / 2);
      const text = stripHtmlTags(bulletMatch[2]).slice(0, 300);
      if (!text) continue;

      const node: ImportedTopicNode = { text, children: [] };
      while (stack.length > 0 && stack[stack.length - 1].level >= bulletLevel) {
        stack.pop();
      }
      if (stack.length === 0) {
        rootChildren.push(node);
      } else {
        stack[stack.length - 1].node.children = stack[stack.length - 1].node.children || [];
        stack[stack.length - 1].node.children!.push(node);
      }
      stack.push({ level: bulletLevel, node });
    }
  }

  if (rootChildren.length === 0) return null;
  return {
    title,
    sourceType: 'markdown',
    ...(sourceUrl ? { sourceUrl } : {}),
    branches: rootChildren,
  };
}

function parseOpmlOutline(xml: string, sourceUrl?: string): ImportedMindMapPayload | null {
  const titleMatch = xml.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]).slice(0, 120) : 'Imported OPML Map';

  const tokenRegex = /<(\/?)outline\b([^>]*?)(\/?)>/gi;
  const rootChildren: ImportedTopicNode[] = [];
  const stack: ImportedTopicNode[] = [];

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(xml)) !== null) {
    const isClosing = match[1] === '/';
    const attrs = match[2] || '';
    const isSelfClosing = match[3] === '/';

    if (isClosing) {
      stack.pop();
      continue;
    }

    const textAttr = attrs.match(/\btext=["']([^"']*)["']/i)?.[1] || '';
    const noteAttr = attrs.match(/\b_?note=["']([^"']*)["']/i)?.[1];
    const cleanText = stripHtmlTags(textAttr).slice(0, 300);
    if (!cleanText) continue;

    const node: ImportedTopicNode = {
      text: cleanText,
      ...(noteAttr ? { note: stripHtmlTags(noteAttr).slice(0, 2000) } : {}),
      children: [],
    };

    if (stack.length === 0) {
      rootChildren.push(node);
    } else {
      stack[stack.length - 1].children!.push(node);
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  if (rootChildren.length === 0) return null;
  if (rootChildren.length === 1 && (rootChildren[0].children?.length || 0) > 0) {
    return {
      title: rootChildren[0].text.slice(0, 120),
      sourceType: 'opml',
      ...(sourceUrl ? { sourceUrl } : {}),
      branches: rootChildren[0].children!,
    };
  }

  return {
    title,
    sourceType: 'opml',
    ...(sourceUrl ? { sourceUrl } : {}),
    branches: rootChildren,
  };
}

function extractReadableWebText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]).slice(0, 120) : 'Web Page Mind Map';

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<\/(h[1-6]|p|li|div|section|article|tr|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title,
    text: cleaned.slice(0, 24000),
  };
}

async function structureTextWithGemini(
  contentText: string,
  fallbackTitle: string,
  sourceType: ImportedMindMapPayload['sourceType'],
  sourceUrl?: string
): Promise<ImportedMindMapPayload> {
  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          text: `Convert the following source content into a well-organized, hierarchical mind map.
Rules:
- Preserve all key concepts, sections, and logical hierarchy accurately without inventing unrelated facts.
- Create 3 to 8 clear top-level branches, with 2 to 4 levels of subtopics where appropriate.
- Keep topic labels concise and scannable (2 to 8 words each).
- Add a brief 1-sentence note only where extra detail adds real value.
- Pick a matching icon ID only when clearly relevant.
- Write topics in the same language as the source content.

Source title hint: ${fallbackTitle}

Content:
${contentText}`,
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: MINDMAP_RESPONSE_SCHEMA,
      },
    });

    return parseGeminiMindMapResponse(response.text, fallbackTitle, sourceType, sourceUrl);
  } catch (err) {
    if (err instanceof ImportError) throw err;
    const message = err instanceof Error ? err.message : 'AI extraction failed';
    throw new ImportError(502, 'AI_EXTRACTION_FAILED', `Failed to generate mind map from content: ${message}`);
  }
}

export async function importMindMapFromPdfBuffer(
  pdfBuffer: Buffer,
  filename: string,
  customTitle?: string,
  sourceUrl?: string
): Promise<ImportedMindMapPayload> {
  if (!pdfBuffer || pdfBuffer.byteLength < 8) {
    throw new ImportError(400, 'INVALID_PDF', 'Uploaded file is empty or invalid.');
  }
  if (pdfBuffer.byteLength > MAX_PDF_BYTES) {
    throw new ImportError(413, 'FILE_TOO_LARGE', 'PDF file exceeds the 10 MB limit.');
  }
  if (pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new ImportError(400, 'INVALID_PDF', 'The uploaded file is not a valid PDF document.');
  }

  const fallbackTitle =
    customTitle?.trim().slice(0, 120) ||
    filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) ||
    'PDF Mind Map';

  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBuffer.toString('base64'),
          },
        },
        {
          text: `Analyze this PDF document carefully and convert it into a comprehensive, well-structured hierarchical mind map.
Rules:
- If the PDF is an exported mind map or visual diagram, faithfully preserve its central topic, branches, subtopics, and hierarchy.
- If the PDF is an article, report, book chapter, or slide deck, organize its main themes, key arguments, and supporting details into clear hierarchical branches (up to 4 levels deep).
- Keep topic labels concise and readable (2 to 8 words each).
- Use short 1-sentence notes sparingly for important definitions, metrics, or details.
- Write all topics in the primary language of the PDF document.${
            customTitle?.trim() ? `\n- Use "${customTitle.trim()}" as the mind map title.` : ''
          }`,
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: MINDMAP_RESPONSE_SCHEMA,
      },
    });

    return parseGeminiMindMapResponse(response.text, fallbackTitle, 'pdf', sourceUrl);
  } catch (err) {
    if (err instanceof ImportError) throw err;
    const message = err instanceof Error ? err.message : 'PDF processing failed';
    throw new ImportError(502, 'PDF_EXTRACTION_FAILED', `Failed to extract mind map from PDF: ${message}`);
  }
}

export async function importMindMapFromUrl(rawUrl: string): Promise<ImportedMindMapPayload> {
  const initialUrl = await assertSafeExternalUrl(rawUrl);

  if (isMindMeisterHost(initialUrl.hostname)) {
    // Resolve short mm.tt URLs first if needed
    let resolvedUrl = initialUrl;
    if (initialUrl.hostname.toLowerCase().endsWith('mm.tt')) {
      const hopped = await safeFetchExternal(initialUrl.toString()).catch(() => null);
      if (hopped && isMindMeisterHost(hopped.finalUrl.hostname)) {
        resolvedUrl = hopped.finalUrl;
      }
    }
    return tryImportMindMeister(resolvedUrl);
  }

  const fetched = await safeFetchExternal(initialUrl.toString(), {
    Accept: 'text/html,application/xhtml+xml,application/json,text/markdown,text/plain,application/pdf,*/*;q=0.8',
  });

  // After redirects, check again if it landed on MindMeister
  if (isMindMeisterHost(fetched.finalUrl.hostname)) {
    return tryImportMindMeister(fetched.finalUrl);
  }

  if (fetched.status >= 400) {
    throw new ImportError(
      422,
      'REMOTE_FETCH_ERROR',
      `Could not access the URL (remote server returned HTTP ${fetched.status}).`
    );
  }

  // Handle direct PDF URLs seamlessly
  if (
    fetched.contentType.includes('application/pdf') ||
    fetched.body.subarray(0, 5).toString('ascii') === '%PDF-'
  ) {
    const urlFilename = pathBasenameFromUrl(fetched.finalUrl) || 'document.pdf';
    return importMindMapFromPdfBuffer(fetched.body, urlFilename, undefined, fetched.finalUrl.toString());
  }

  const text = fetched.body.toString('utf8');

  // Check JSON mind map formats
  if (fetched.contentType.includes('application/json') || text.trimStart().startsWith('{')) {
    try {
      const json = JSON.parse(text) as unknown;
      const mindMeisterParsed = parseMindMeisterTreePayload(json, fetched.finalUrl.toString());
      if (mindMeisterParsed) return mindMeisterParsed;

      if (json && typeof json === 'object') {
        const obj = json as Record<string, unknown>;
        if (Array.isArray(obj.branches)) {
          const branches = sanitizeTopicNodes(obj.branches);
          if (branches.length > 0) {
            return {
              title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 120) : 'Imported JSON Map',
              sourceType: 'json',
              sourceUrl: fetched.finalUrl.toString(),
              branches,
            };
          }
        }
      }
    } catch {
      // Fall through to text/markdown handling
    }
  }

  // Check OPML XML
  if (text.includes('<opml') && text.includes('<outline')) {
    const opml = parseOpmlOutline(text, fetched.finalUrl.toString());
    if (opml) return opml;
  }

  // Check Markdown outlines
  if (
    fetched.contentType.includes('text/markdown') ||
    fetched.finalUrl.pathname.toLowerCase().endsWith('.md') ||
    (!fetched.contentType.includes('text/html') && /^(#{1,3}\s+|[-*+]\s+)/m.test(text))
  ) {
    const fallbackTitle = pathBasenameFromUrl(fetched.finalUrl) || 'Imported Outline';
    const md = parseMarkdownOutline(text, fallbackTitle, fetched.finalUrl.toString());
    if (md) return md;
  }

  // General HTML / webpage -> extract readable text and structure with Gemini
  const { title, text: readableText } = extractReadableWebText(text);
  if (readableText.length < 40) {
    throw new ImportError(
      422,
      'EMPTY_PAGE',
      'This page has no readable text (it may require sign-in or JavaScript rendering). Try exporting the content as a PDF and importing it in the PDF tab.'
    );
  }

  return structureTextWithGemini(readableText, title, 'webpage', fetched.finalUrl.toString());
}

function pathBasenameFromUrl(url: URL): string {
  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1] || '';
  return decodeURIComponent(last).replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
}
