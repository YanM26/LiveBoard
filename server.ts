import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { parsePixelAvatar } from './src/lib/pixelAvatar.ts';
import {
  ImportError,
  importMindMapFromPdfBuffer,
  importMindMapFromUrl,
} from './server/importMap.ts';
import {
  getPublicationVersionInfo,
  getWindowsReleaseMetadata,
  resolveSafeAppOrigin,
  resolveWindowsInstallerDownload,
  resolveWindowsUpdateArtifact,
} from './server/desktopInstallers.ts';
import { fetchLinkPreview } from './server/linkPreview.ts';
import type {
  CollaboratorPresence,
  MindNodeRecord,
  ProcessFlowEdgeRecord,
  ProcessFlowLaneRecord,
  ProcessFlowNodeRecord,
  WhiteboardItemRecord,
  WsClientMessage,
  WsServerMessage,
} from './src/types/mindmap.ts';

const PORT = 3000;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const COLLAB_COLORS = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#E11D48',
  '#7C3AED',
  '#059669',
  '#0284C7',
  '#DB2777',
];

interface FirebaseAppletConfig {
  projectId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(configPath)) {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
  firebaseProjectId = raw.projectId || '';
}

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

async function verifyFirebaseIdToken(token: string): Promise<{ uid: string; name?: string; picture?: string } | null> {
  if (!token || typeof token !== 'string' || !firebaseProjectId) {
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid || !VALID_ID_REGEX.test(uid)) {
      return null;
    }
    if (payload.email_verified !== true) {
      return null;
    }
    return {
      uid,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  } catch {
    return null;
  }
}

interface ConnectedClient {
  clientId: string;
  ws: WebSocket;
  mapId: string;
  presence: CollaboratorPresence;
}

const rooms = new Map<string, Map<string, ConnectedClient>>();

function sendMessage(ws: WebSocket, msg: WsServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastToRoom(
  mapId: string,
  msg: WsServerMessage,
  excludeClientId?: string
): void {
  const room = rooms.get(mapId);
  if (!room) return;
  const serialized = JSON.stringify(msg);
  for (const [cid, client] of room.entries()) {
    if (cid !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function removeClientFromRoom(client: ConnectedClient | null): void {
  if (!client) return;
  const room = rooms.get(client.mapId);
  if (!room) return;
  room.delete(client.clientId);
  broadcastToRoom(client.mapId, {
    type: 'user:left',
    clientId: client.clientId,
  });
  if (room.size === 0) {
    rooms.delete(client.mapId);
  }
}

function sanitizeSafeUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeNodeRecord(raw: unknown, uid: string): MindNodeRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !VALID_ID_REGEX.test(r.id)) return null;
  const parentId =
    r.parentId === null
      ? null
      : typeof r.parentId === 'string' && VALID_ID_REGEX.test(r.parentId)
      ? r.parentId
      : null;
  const text = typeof r.text === 'string' ? r.text.slice(0, 300) : 'Topic';
  const color =
    typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#2563EB';
  const fillColor =
    r.fillColor === 'tint' ||
    (typeof r.fillColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.fillColor))
      ? r.fillColor
      : null;
  const side = r.side === 'left' || r.side === 'right' || r.side === 'center' ? r.side : 'right';
  const order = typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : 0;
  const x = typeof r.x === 'number' && Number.isFinite(r.x) ? r.x : 0;
  const y = typeof r.y === 'number' && Number.isFinite(r.y) ? r.y : 0;
  const collapsed = Boolean(r.collapsed);
  const note = typeof r.note === 'string' ? r.note.slice(0, 2000) : undefined;
  const link = sanitizeSafeUrl(r.link);
  const icon =
    typeof r.icon === 'string' && /^[a-z0-9-]{1,32}$/.test(r.icon)
      ? r.icon
      : null;
  const shape =
    r.shape === 'rounded' || r.shape === 'card' || r.shape === 'underline'
      ? r.shape
      : 'rounded';

  return {
    id: r.id,
    parentId,
    text,
    color,
    fillColor,
    side,
    order,
    x,
    y,
    collapsed,
    note,
    link,
    icon,
    shape,
    updatedBy: uid,
    updatedAtMs: Date.now(),
  };
}

function sanitizeImageOrHttpUrl(url: unknown, allowDataImage: boolean): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  const trimmed = url.trim();
  if (allowDataImage && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 250_000 ? trimmed : undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeWidgetData(
  widgetType:
    | 'timer'
    | 'poll'
    | 'spinner'
    | 'dice'
    | 'memory'
    | 'checklist'
    | 'flashcards'
    | 'cloze'
    | 'matching'
    | 'roleplay'
    | 'quiz'
    | 'listening'
    | 'grammar'
    | 'reading',
  raw: unknown
): WhiteboardItemRecord['widgetData'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const d = raw as Record<string, unknown>;
  if (widgetType === 'timer') {
    const durationSec =
      typeof d.durationSec === 'number' && Number.isFinite(d.durationSec)
        ? Math.max(10, Math.min(7200, Math.round(d.durationSec)))
        : 300;
    const remainingSec =
      typeof d.remainingSec === 'number' && Number.isFinite(d.remainingSec)
        ? Math.max(0, Math.min(7200, Math.round(d.remainingSec)))
        : durationSec;
    return {
      durationSec,
      remainingSec,
      running: Boolean(d.running),
      startedAtMs:
        typeof d.startedAtMs === 'number' && Number.isFinite(d.startedAtMs)
          ? d.startedAtMs
          : null,
      soundEnabled: d.soundEnabled !== false,
    };
  }
  if (widgetType === 'poll') {
    const question =
      typeof d.question === 'string' && d.question.trim()
        ? d.question.trim().slice(0, 160)
        : 'Quick Poll';
    const rawOptions = Array.isArray(d.options) ? d.options.slice(0, 10) : [];
    const options = rawOptions
      .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
      .map((o, idx) => ({
        id:
          typeof o.id === 'string' && VALID_ID_REGEX.test(o.id)
            ? o.id
            : `opt_${idx}`,
        label:
          typeof o.label === 'string' && o.label.trim()
            ? o.label.trim().slice(0, 80)
            : `Option ${idx + 1}`,
        votes:
          typeof o.votes === 'number' && Number.isFinite(o.votes)
            ? Math.max(0, Math.min(9999, Math.round(o.votes)))
            : 0,
      }));
    return { question, options };
  }
  if (widgetType === 'spinner') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Random Picker';
    const entries = Array.isArray(d.entries)
      ? d.entries
          .filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim()))
          .map((entry) => entry.trim().slice(0, 48))
          .slice(0, 16)
      : [];
    const selectedIndex =
      typeof d.selectedIndex === 'number' && Number.isFinite(d.selectedIndex)
        ? Math.max(0, Math.min(Math.max(0, entries.length - 1), Math.round(d.selectedIndex)))
        : null;
    const spinNonce =
      typeof d.spinNonce === 'number' && Number.isFinite(d.spinNonce)
        ? Math.max(0, Math.round(d.spinNonce))
        : 0;
    return { title, entries, selectedIndex, spinNonce };
  }
  if (widgetType === 'dice') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 80)
        : 'Dice';
    const value =
      typeof d.value === 'number' && Number.isFinite(d.value)
        ? Math.max(1, Math.min(6, Math.round(d.value)))
        : 1;
    const rollNonce =
      typeof d.rollNonce === 'number' && Number.isFinite(d.rollNonce)
        ? Math.max(0, Math.round(d.rollNonce))
        : 0;
    const facePrompts = Array.isArray(d.facePrompts)
      ? d.facePrompts
          .slice(0, 6)
          .map((p) => (typeof p === 'string' ? p.trim().slice(0, 80) : ''))
      : undefined;
    return {
      title,
      value,
      rollNonce,
      soundEnabled: d.soundEnabled !== false,
      ...(facePrompts ? { facePrompts } : {}),
    };
  }
  if (widgetType === 'memory') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 80)
        : 'Memory Game';
    const rawPairs = Array.isArray(d.pairs) ? d.pairs.slice(0, 12) : [];
    const pairs = rawPairs
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx) => {
        const safeImgA = sanitizeImageOrHttpUrl(p.imageA, true);
        const safeImgB = sanitizeImageOrHttpUrl(p.imageB, true);
        return {
          id: typeof p.id === 'string' && VALID_ID_REGEX.test(p.id) ? p.id : `mpair_${idx}`,
          textA: typeof p.textA === 'string' ? p.textA.trim().slice(0, 48) : '',
          ...(safeImgA ? { imageA: safeImgA } : {}),
          textB: typeof p.textB === 'string' ? p.textB.trim().slice(0, 48) : '',
          ...(safeImgB ? { imageB: safeImgB } : {}),
        };
      });
    const playerCount =
      typeof d.playerCount === 'number' && Number.isFinite(d.playerCount)
        ? Math.max(1, Math.min(4, Math.round(d.playerCount)))
        : 2;
    const players = Array.isArray(d.players)
      ? d.players
          .slice(0, 4)
          .map((n) => (typeof n === 'string' ? n.trim().slice(0, 24) : ''))
      : [];
    const previewEnabled = d.previewEnabled !== false;
    const previewMs =
      typeof d.previewMs === 'number' && Number.isFinite(d.previewMs)
        ? Math.max(0, Math.min(5000, Math.round(d.previewMs)))
        : 2000;
    const themeMode =
      d.themeMode === 'light' || d.themeMode === 'dark' || d.themeMode === 'inherit'
        ? d.themeMode
        : 'inherit';
    const restartNonce =
      typeof d.restartNonce === 'number' && Number.isFinite(d.restartNonce)
        ? Math.max(0, Math.round(d.restartNonce))
        : 0;
    return {
      title,
      configured: Boolean(d.configured),
      pairs,
      playerCount,
      players,
      previewEnabled,
      previewMs,
      themeMode,
      restartNonce,
    };
  }
  if (widgetType === 'flashcards') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Vocabulary Flashcards';
    const rawCards = Array.isArray(d.cards) ? d.cards.slice(0, 30) : [];
    const cards = rawCards
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c, idx) => ({
        id:
          typeof c.id === 'string' && VALID_ID_REGEX.test(c.id)
            ? c.id
            : `card_${idx}`,
        term:
          typeof c.term === 'string' && c.term.trim()
            ? c.term.trim().slice(0, 80)
            : `Word ${idx + 1}`,
        ...(typeof c.phonetic === 'string' && c.phonetic.trim()
          ? { phonetic: c.phonetic.trim().slice(0, 60) }
          : {}),
        ...(typeof c.partOfSpeech === 'string' && c.partOfSpeech.trim()
          ? { partOfSpeech: c.partOfSpeech.trim().slice(0, 30) }
          : {}),
        definition:
          typeof c.definition === 'string' && c.definition.trim()
            ? c.definition.trim().slice(0, 240)
            : 'Add definition',
        example:
          typeof c.example === 'string' && c.example.trim()
            ? c.example.trim().slice(0, 240)
            : '',
      }));
    const currentIndex =
      typeof d.currentIndex === 'number' && Number.isFinite(d.currentIndex)
        ? Math.max(0, Math.min(Math.max(0, cards.length - 1), Math.round(d.currentIndex)))
        : 0;
    const masteredIds = Array.isArray(d.masteredIds)
      ? d.masteredIds
          .filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
          .slice(0, 30)
      : [];
    const accent = d.accent === 'en-GB' ? 'en-GB' : 'en-US';
    return {
      title,
      cards,
      currentIndex,
      flipped: Boolean(d.flipped),
      masteredIds,
      accent,
    };
  }
  if (widgetType === 'cloze') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Fill in the Blanks';
    const instruction =
      typeof d.instruction === 'string' && d.instruction.trim()
        ? d.instruction.trim().slice(0, 180)
        : undefined;
    const template =
      typeof d.template === 'string' ? d.template.slice(0, 1200) : '';
    const rawBlanks = Array.isArray(d.blanks) ? d.blanks.slice(0, 12) : [];
    const blanks = rawBlanks
      .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .map((b, idx) => ({
        id:
          typeof b.id === 'string' && VALID_ID_REGEX.test(b.id)
            ? b.id
            : `blk_${idx}`,
        answer:
          typeof b.answer === 'string' ? b.answer.trim().slice(0, 80) : '',
        ...(Array.isArray(b.acceptedAnswers)
          ? {
              acceptedAnswers: b.acceptedAnswers
                .filter((a): a is string => typeof a === 'string' && Boolean(a.trim()))
                .map((a) => a.trim().slice(0, 80))
                .slice(0, 6),
            }
          : {}),
        ...(typeof b.hint === 'string' && b.hint.trim()
          ? { hint: b.hint.trim().slice(0, 80) }
          : {}),
      }));
    const wordBank = Array.isArray(d.wordBank)
      ? d.wordBank
          .filter((w): w is string => typeof w === 'string' && Boolean(w.trim()))
          .map((w) => w.trim().slice(0, 60))
          .slice(0, 16)
      : [];
    const responses: Record<string, string> = {};
    if (d.responses && typeof d.responses === 'object') {
      for (const [k, v] of Object.entries(d.responses as Record<string, unknown>).slice(0, 16)) {
        if (VALID_ID_REGEX.test(k) && typeof v === 'string') {
          responses[k] = v.slice(0, 80);
        }
      }
    }
    return {
      title,
      ...(instruction ? { instruction } : {}),
      template,
      blanks,
      wordBank,
      responses,
      checked: Boolean(d.checked),
      showAnswers: Boolean(d.showAnswers),
    };
  }
  if (widgetType === 'matching') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Vocabulary Matching';
    const instruction =
      typeof d.instruction === 'string' && d.instruction.trim()
        ? d.instruction.trim().slice(0, 180)
        : undefined;
    const rawPairs = Array.isArray(d.pairs) ? d.pairs.slice(0, 12) : [];
    const pairs = rawPairs
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx) => ({
        id:
          typeof p.id === 'string' && VALID_ID_REGEX.test(p.id)
            ? p.id
            : `pair_${idx}`,
        left:
          typeof p.left === 'string' && p.left.trim()
            ? p.left.trim().slice(0, 80)
            : `Term ${idx + 1}`,
        right:
          typeof p.right === 'string' && p.right.trim()
            ? p.right.trim().slice(0, 120)
            : `Definition ${idx + 1}`,
      }));
    const matchedIds = Array.isArray(d.matchedIds)
      ? d.matchedIds
          .filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
          .slice(0, 12)
      : [];
    return {
      title,
      ...(instruction ? { instruction } : {}),
      pairs,
      matchedIds,
    };
  }
  if (widgetType === 'roleplay') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Speaking Roleplay';
    const cefrLevel =
      typeof d.cefrLevel === 'string' && d.cefrLevel.trim()
        ? d.cefrLevel.trim().slice(0, 16)
        : 'B1';
    const scenario =
      typeof d.scenario === 'string' ? d.scenario.slice(0, 400) : '';
    const roleALabel =
      typeof d.roleALabel === 'string' && d.roleALabel.trim()
        ? d.roleALabel.trim().slice(0, 60)
        : 'Student A';
    const roleAPrompt =
      typeof d.roleAPrompt === 'string' ? d.roleAPrompt.slice(0, 320) : '';
    const roleBLabel =
      typeof d.roleBLabel === 'string' && d.roleBLabel.trim()
        ? d.roleBLabel.trim().slice(0, 60)
        : 'Student B';
    const roleBPrompt =
      typeof d.roleBPrompt === 'string' ? d.roleBPrompt.slice(0, 320) : '';
    const rawPhrases = Array.isArray(d.targetPhrases) ? d.targetPhrases.slice(0, 16) : [];
    const targetPhrases = rawPhrases
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx) => ({
        id:
          typeof p.id === 'string' && VALID_ID_REGEX.test(p.id)
            ? p.id
            : `phr_${idx}`,
        phrase:
          typeof p.phrase === 'string' && p.phrase.trim()
            ? p.phrase.trim().slice(0, 120)
            : `Phrase ${idx + 1}`,
        used: Boolean(p.used),
      }));
    return {
      title,
      cefrLevel,
      scenario,
      roleALabel,
      roleAPrompt,
      roleBLabel,
      roleBPrompt,
      targetPhrases,
    };
  }
  if (widgetType === 'quiz') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'English Quiz';
    const rawQuestions = Array.isArray(d.questions) ? d.questions.slice(0, 20) : [];
    const questions = rawQuestions
      .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
      .map((q, idx) => {
        const rawOpts = Array.isArray(q.options) ? q.options.slice(0, 6) : [];
        const options = rawOpts
          .filter((o): o is string => typeof o === 'string')
          .map((o) => o.trim().slice(0, 140))
          .filter(Boolean);
        const safeOptions = options.length >= 2 ? options : ['Option A', 'Option B'];
        const correctIndex =
          typeof q.correctIndex === 'number' && Number.isFinite(q.correctIndex)
            ? Math.max(0, Math.min(safeOptions.length - 1, Math.round(q.correctIndex)))
            : 0;
        return {
          id: typeof q.id === 'string' && VALID_ID_REGEX.test(q.id) ? q.id : `q_${idx}`,
          prompt:
            typeof q.prompt === 'string' && q.prompt.trim()
              ? q.prompt.trim().slice(0, 240)
              : `Question ${idx + 1}`,
          options: safeOptions,
          correctIndex,
          ...(typeof q.explanation === 'string' && q.explanation.trim()
            ? { explanation: q.explanation.trim().slice(0, 240) }
            : {}),
        };
      });
    const rawSelected =
      d.selectedIndices && typeof d.selectedIndices === 'object'
        ? (d.selectedIndices as Record<string, unknown>)
        : {};
    const selectedIndices: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSelected).slice(0, 20)) {
      if (VALID_ID_REGEX.test(k) && typeof v === 'number' && Number.isFinite(v)) {
        selectedIndices[k] = Math.max(0, Math.min(5, Math.round(v)));
      }
    }
    const revealedIds = Array.isArray(d.revealedIds)
      ? d.revealedIds.filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id)).slice(0, 20)
      : [];
    const currentIndex =
      typeof d.currentIndex === 'number' && Number.isFinite(d.currentIndex)
        ? Math.max(0, Math.min(Math.max(0, questions.length - 1), Math.round(d.currentIndex)))
        : 0;
    return { title, questions, currentIndex, selectedIndices, revealedIds };
  }
  if (widgetType === 'listening') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Listening Practice';
    const accent = d.accent === 'en-GB' ? 'en-GB' : 'en-US';
    const rate =
      typeof d.rate === 'number' && Number.isFinite(d.rate)
        ? Math.max(0.6, Math.min(1.4, Number(d.rate.toFixed(2))))
        : 1;
    const rawLines = Array.isArray(d.lines) ? d.lines.slice(0, 20) : [];
    const lines = rawLines
      .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
      .map((l, idx) => ({
        id: typeof l.id === 'string' && VALID_ID_REGEX.test(l.id) ? l.id : `ln_${idx}`,
        speaker:
          typeof l.speaker === 'string' && l.speaker.trim()
            ? l.speaker.trim().slice(0, 40)
            : `Speaker ${idx + 1}`,
        text: typeof l.text === 'string' ? l.text.slice(0, 320) : '',
      }));
    return {
      title,
      accent,
      rate,
      lines,
      showTranscript: Boolean(d.showTranscript),
      ...(typeof d.comprehensionQuestion === 'string'
        ? { comprehensionQuestion: d.comprehensionQuestion.slice(0, 220) }
        : {}),
      ...(typeof d.comprehensionAnswer === 'string'
        ? { comprehensionAnswer: d.comprehensionAnswer.slice(0, 220) }
        : {}),
      showAnswer: Boolean(d.showAnswer),
    };
  }
  if (widgetType === 'grammar') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Grammar Table';
    const subtitle =
      typeof d.subtitle === 'string' ? d.subtitle.slice(0, 160) : undefined;
    const rawHeaders = Array.isArray(d.headers) ? d.headers.slice(0, 5) : [];
    const headers = rawHeaders
      .filter((h): h is string => typeof h === 'string')
      .map((h) => h.trim().slice(0, 50));
    const safeHeaders = headers.length >= 2 ? headers : ['Structure', 'Usage', 'Example'];
    const rawRows = Array.isArray(d.rows) ? d.rows.slice(0, 12) : [];
    const rows = rawRows
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r, idx) => {
        const rawCells = Array.isArray(r.cells) ? r.cells.slice(0, safeHeaders.length) : [];
        const cells = safeHeaders.map((_, cIdx) =>
          typeof rawCells[cIdx] === 'string' ? rawCells[cIdx].slice(0, 180) : ''
        );
        return {
          id: typeof r.id === 'string' && VALID_ID_REGEX.test(r.id) ? r.id : `row_${idx}`,
          cells,
        };
      });
    const tip = typeof d.tip === 'string' ? d.tip.slice(0, 240) : undefined;
    return {
      title,
      ...(subtitle ? { subtitle } : {}),
      headers: safeHeaders,
      rows,
      ...(tip ? { tip } : {}),
    };
  }
  if (widgetType === 'reading') {
    const title =
      typeof d.title === 'string' && d.title.trim()
        ? d.title.trim().slice(0, 100)
        : 'Reading Passage';
    const cefrLevel =
      typeof d.cefrLevel === 'string' && d.cefrLevel.trim()
        ? d.cefrLevel.trim().slice(0, 16)
        : 'B1';
    const paragraphs = Array.isArray(d.paragraphs)
      ? d.paragraphs
          .filter((p): p is string => typeof p === 'string')
          .map((p) => p.slice(0, 800))
          .slice(0, 8)
      : [];
    const highlights = Array.isArray(d.highlights)
      ? d.highlights
          .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
          .slice(0, 12)
          .map((h, idx) => ({
            id: typeof h.id === 'string' && VALID_ID_REGEX.test(h.id) ? h.id : `hl_${idx}`,
            term: typeof h.term === 'string' ? h.term.trim().slice(0, 60) : '',
            definition: typeof h.definition === 'string' ? h.definition.trim().slice(0, 200) : '',
          }))
          .filter((h) => Boolean(h.term))
      : [];
    const questions = Array.isArray(d.questions)
      ? d.questions
          .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
          .slice(0, 8)
          .map((q, idx) => ({
            id: typeof q.id === 'string' && VALID_ID_REGEX.test(q.id) ? q.id : `rq_${idx}`,
            question: typeof q.question === 'string' ? q.question.slice(0, 220) : '',
            answer: typeof q.answer === 'string' ? q.answer.slice(0, 220) : '',
            revealed: Boolean(q.revealed),
          }))
      : [];
    return { title, cefrLevel, paragraphs, highlights, questions };
  }
  const title =
    typeof d.title === 'string' && d.title.trim()
      ? d.title.trim().slice(0, 100)
      : 'Session Checklist';
  const rawItems = Array.isArray(d.items) ? d.items.slice(0, 24) : [];
  const items = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it, idx) => ({
      id:
        typeof it.id === 'string' && VALID_ID_REGEX.test(it.id)
          ? it.id
          : `chk_${idx}`,
      text:
        typeof it.text === 'string' && it.text.trim()
          ? it.text.trim().slice(0, 140)
          : `Task ${idx + 1}`,
      done: Boolean(it.done),
    }));
  return { title, items };
}

function sanitizeWhiteboardItem(raw: unknown, uid: string): WhiteboardItemRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !VALID_ID_REGEX.test(r.id)) return null;
  const kind =
    r.kind === 'text' ||
    r.kind === 'sticky' ||
    r.kind === 'image' ||
    r.kind === 'browser' ||
    r.kind === 'youtube' ||
    r.kind === 'sticker' ||
    r.kind === 'shape' ||
    r.kind === 'drawing' ||
    r.kind === 'widget' ||
    r.kind === 'page'
      ? r.kind
      : null;
  if (!kind) return null;

  const x = typeof r.x === 'number' && Number.isFinite(r.x) ? r.x : 0;
  const y = typeof r.y === 'number' && Number.isFinite(r.y) ? r.y : 0;
  const width =
    typeof r.width === 'number' && Number.isFinite(r.width)
      ? Math.max(24, Math.min(2400, r.width))
      : 260;
  const height =
    typeof r.height === 'number' && Number.isFinite(r.height)
      ? Math.max(24, Math.min(2000, r.height))
      : 180;
  const zIndex =
    typeof r.zIndex === 'number' && Number.isFinite(r.zIndex)
      ? Math.max(0, Math.min(100000, Math.round(r.zIndex)))
      : 1;

  const clean: WhiteboardItemRecord = {
    id: r.id,
    kind,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width: Math.round(width),
    height: Math.round(height),
    zIndex,
    updatedBy: uid,
    updatedAtMs: Date.now(),
  };

  if (typeof r.pageId === 'string' && VALID_ID_REGEX.test(r.pageId)) {
    clean.pageId = r.pageId;
  }
  if (typeof r.pageOrder === 'number' && Number.isFinite(r.pageOrder)) {
    clean.pageOrder = Math.max(0, Math.min(500, Math.round(r.pageOrder)));
  }
  if (typeof r.hidden === 'boolean') {
    clean.hidden = r.hidden;
  }
  if (typeof r.rotation === 'number' && Number.isFinite(r.rotation)) {
    clean.rotation = Math.max(-45, Math.min(45, Math.round(r.rotation)));
  }
  if (typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color)) {
    clean.color = r.color;
  }
  if (
    typeof r.fillColor === 'string' &&
    (r.fillColor === 'transparent' || /^#[0-9a-fA-F]{6}$/.test(r.fillColor))
  ) {
    clean.fillColor = r.fillColor;
  }
  if (typeof r.strokeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.strokeColor)) {
    clean.strokeColor = r.strokeColor;
  }
  if (typeof r.strokeWidth === 'number' && Number.isFinite(r.strokeWidth)) {
    clean.strokeWidth = Math.max(1, Math.min(24, Math.round(r.strokeWidth * 10) / 10));
  }
  if (
    r.shapeType === 'rectangle' ||
    r.shapeType === 'rounded' ||
    r.shapeType === 'circle' ||
    r.shapeType === 'diamond' ||
    r.shapeType === 'triangle' ||
    r.shapeType === 'arrow-right'
  ) {
    clean.shapeType = r.shapeType;
  }
  if (typeof r.svgPath === 'string' && /^[MQCLZ0-9.,\s-]+$/i.test(r.svgPath)) {
    clean.svgPath = r.svgPath.slice(0, 24_000);
  }
  if (typeof r.viewBoxWidth === 'number' && Number.isFinite(r.viewBoxWidth)) {
    clean.viewBoxWidth = Math.max(1, Math.min(4000, Math.round(r.viewBoxWidth)));
  }
  if (typeof r.viewBoxHeight === 'number' && Number.isFinite(r.viewBoxHeight)) {
    clean.viewBoxHeight = Math.max(1, Math.min(4000, Math.round(r.viewBoxHeight)));
  }
  if (
    r.widgetType === 'timer' ||
    r.widgetType === 'poll' ||
    r.widgetType === 'spinner' ||
    r.widgetType === 'dice' ||
    r.widgetType === 'memory' ||
    r.widgetType === 'checklist' ||
    r.widgetType === 'flashcards' ||
    r.widgetType === 'cloze' ||
    r.widgetType === 'matching' ||
    r.widgetType === 'roleplay' ||
    r.widgetType === 'quiz' ||
    r.widgetType === 'listening' ||
    r.widgetType === 'grammar' ||
    r.widgetType === 'reading'
  ) {
    clean.widgetType = r.widgetType;
    const safeWidgetData = sanitizeWidgetData(r.widgetType, r.widgetData);
    if (safeWidgetData) {
      clean.widgetData = safeWidgetData;
    }
  }
  if (typeof r.text === 'string') {
    clean.text = r.text.slice(0, 4000);
  }
  if (r.fontSize === 'sm' || r.fontSize === 'md' || r.fontSize === 'lg' || r.fontSize === 'xl') {
    clean.fontSize = r.fontSize;
  }
  if (r.fontWeight === 'normal' || r.fontWeight === 'semibold' || r.fontWeight === 'bold') {
    clean.fontWeight = r.fontWeight;
  }
  if (r.textAlign === 'left' || r.textAlign === 'center' || r.textAlign === 'right') {
    clean.textAlign = r.textAlign;
  }
  const safeUrl = sanitizeImageOrHttpUrl(r.url, kind === 'image');
  if (safeUrl) {
    clean.url = safeUrl;
  }
  const safeThumb = sanitizeImageOrHttpUrl(r.thumbnailUrl, false);
  if (safeThumb) {
    clean.thumbnailUrl = safeThumb;
  }
  const safeFavicon = sanitizeImageOrHttpUrl(r.faviconUrl, false);
  if (safeFavicon) {
    clean.faviconUrl = safeFavicon;
  }
  if (typeof r.siteName === 'string' && r.siteName.trim()) {
    clean.siteName = r.siteName.trim().slice(0, 80);
  }
  if (typeof r.compact === 'boolean') {
    clean.compact = r.compact;
  }
  if (typeof r.videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(r.videoId)) {
    clean.videoId = r.videoId;
  }
  if (typeof r.title === 'string' && r.title.trim()) {
    clean.title = r.title.trim().slice(0, 160);
  }
  if (typeof r.stickerId === 'string' && /^[a-z0-9-]{1,40}$/.test(r.stickerId)) {
    clean.stickerId = r.stickerId;
  }

  return clean;
}

function sanitizeProcessFlowNode(raw: unknown, uid: string): ProcessFlowNodeRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !VALID_ID_REGEX.test(r.id)) return null;
  const kind =
    r.kind === 'event' || r.kind === 'task' || r.kind === 'gateway' || r.kind === 'annotation'
      ? r.kind
      : null;
  if (!kind) return null;

  const validVariants = new Set([
    'start',
    'intermediate',
    'end',
    'default',
    'user',
    'service',
    'subprocess',
    'exclusive',
    'parallel',
    'inclusive',
    'note',
  ]);
  const variant =
    typeof r.variant === 'string' && validVariants.has(r.variant)
      ? (r.variant as ProcessFlowNodeRecord['variant'])
      : kind === 'event'
      ? 'start'
      : kind === 'gateway'
      ? 'exclusive'
      : kind === 'annotation'
      ? 'note'
      : 'default';

  const x = typeof r.x === 'number' && Number.isFinite(r.x) ? r.x : 0;
  const y = typeof r.y === 'number' && Number.isFinite(r.y) ? r.y : 0;
  const width =
    typeof r.width === 'number' && Number.isFinite(r.width)
      ? Math.max(48, Math.min(800, Math.round(r.width)))
      : 196;
  const height =
    typeof r.height === 'number' && Number.isFinite(r.height)
      ? Math.max(48, Math.min(600, Math.round(r.height)))
      : 78;

  const clean: ProcessFlowNodeRecord = {
    id: r.id,
    kind,
    variant,
    label: typeof r.label === 'string' ? r.label.slice(0, 200) : '',
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width,
    height,
    updatedBy: uid,
    updatedAtMs: Date.now(),
  };
  if (typeof r.description === 'string' && r.description.trim()) {
    clean.description = r.description.slice(0, 1000);
  }
  if (typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color)) {
    clean.color = r.color;
  }
  return clean;
}

function sanitizeProcessFlowEdge(raw: unknown, uid: string): ProcessFlowEdgeRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !VALID_ID_REGEX.test(r.id)) return null;
  if (typeof r.sourceId !== 'string' || !VALID_ID_REGEX.test(r.sourceId)) return null;
  if (typeof r.targetId !== 'string' || !VALID_ID_REGEX.test(r.targetId)) return null;
  const validPorts = new Set(['top', 'right', 'bottom', 'left']);
  const sourcePort =
    typeof r.sourcePort === 'string' && validPorts.has(r.sourcePort)
      ? (r.sourcePort as ProcessFlowEdgeRecord['sourcePort'])
      : 'right';
  const targetPort =
    typeof r.targetPort === 'string' && validPorts.has(r.targetPort)
      ? (r.targetPort as ProcessFlowEdgeRecord['targetPort'])
      : 'left';
  const kind =
    r.kind === 'sequence' || r.kind === 'conditional' || r.kind === 'association'
      ? r.kind
      : 'sequence';

  const clean: ProcessFlowEdgeRecord = {
    id: r.id,
    sourceId: r.sourceId,
    sourcePort,
    targetId: r.targetId,
    targetPort,
    kind,
    updatedBy: uid,
    updatedAtMs: Date.now(),
  };
  if (typeof r.label === 'string' && r.label.trim()) {
    clean.label = r.label.trim().slice(0, 80);
  }
  if (typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color)) {
    clean.color = r.color;
  }
  return clean;
}

function sanitizeProcessFlowLane(raw: unknown, uid: string): ProcessFlowLaneRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !VALID_ID_REGEX.test(r.id)) return null;
  const x = typeof r.x === 'number' && Number.isFinite(r.x) ? r.x : 0;
  const y = typeof r.y === 'number' && Number.isFinite(r.y) ? r.y : 0;
  const width =
    typeof r.width === 'number' && Number.isFinite(r.width)
      ? Math.max(320, Math.min(4000, Math.round(r.width)))
      : 960;
  const height =
    typeof r.height === 'number' && Number.isFinite(r.height)
      ? Math.max(120, Math.min(2000, Math.round(r.height)))
      : 210;
  const color =
    typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#4F46E5';
  const order =
    typeof r.order === 'number' && Number.isFinite(r.order)
      ? Math.max(0, Math.min(200, Math.round(r.order)))
      : 0;

  return {
    id: r.id,
    title: typeof r.title === 'string' && r.title.trim() ? r.title.trim().slice(0, 80) : 'Lane',
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width,
    height,
    color,
    order,
    updatedBy: uid,
    updatedAtMs: Date.now(),
  };
}

async function requireAuthenticatedUser(
  req: express.Request,
  res: express.Response
): Promise<{ uid: string; name?: string; picture?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.', code: 'UNAUTHORIZED' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session token.', code: 'UNAUTHORIZED' });
    return null;
  }
  return verified;
}

async function startServer(): Promise<void> {
  const app = express();

  app.post('/api/import/pdf', express.json({ limit: '16mb' }), async (req, res) => {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64.trim() : '';
      const filename = typeof body.filename === 'string' ? body.filename.trim().slice(0, 180) : 'document.pdf';
      const customTitle = typeof body.customTitle === 'string' ? body.customTitle.trim().slice(0, 120) : undefined;

      if (!rawBase64) {
        res.status(400).json({ error: 'Missing PDF file payload.', code: 'MISSING_PDF' });
        return;
      }

      const cleanedBase64 = rawBase64.replace(/^data:application\/pdf;base64,/i, '');
      if (cleanedBase64.length > 14_500_000) {
        res.status(413).json({ error: 'PDF file exceeds the 10 MB limit.', code: 'FILE_TOO_LARGE' });
        return;
      }

      const pdfBuffer = Buffer.from(cleanedBase64, 'base64');
      const result = await importMindMapFromPdfBuffer(pdfBuffer, filename, customTitle);
      res.json(result);
    } catch (err) {
      if (err instanceof ImportError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to import PDF.';
      res.status(500).json({ error: message, code: 'IMPORT_FAILED' });
    }
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/desktop/publication-version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPublicationVersionInfo());
  });

  app.get('/api/desktop/release', (req, res) => {
    const forwardedProto =
      typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : req.protocol;
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : req.get('host');
    const appOrigin = resolveSafeAppOrigin(forwardedProto, forwardedHost);

    res.setHeader('Cache-Control', 'no-store');
    res.json(getWindowsReleaseMetadata(appOrigin));
  });

  app.get('/api/desktop/updates/win/:filename', (req, res) => {
    const artifact = resolveWindowsUpdateArtifact(req.params.filename);
    if (artifact.kind === 'not-found') {
      res.status(404).json({ error: 'Desktop update artifact not available yet.' });
      return;
    }
    if (artifact.kind === 'redirect') {
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(302, artifact.url);
      return;
    }
    res.setHeader('Content-Type', artifact.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(artifact.filePath);
  });

  app.get('/api/desktop/download/:platform', (req, res) => {
    const target = req.params.platform;
    if (target !== 'windows') {
      res.status(404).json({ error: 'Native desktop installer is currently available for Windows.' });
      return;
    }

    const download = resolveWindowsInstallerDownload();
    res.setHeader('Cache-Control', 'no-store');

    if (download.kind === 'unavailable') {
      res.status(503).json({
        error: 'The Windows .exe installer is being prepared. Please try again shortly.',
      });
      return;
    }

    if (download.kind === 'redirect') {
      res.redirect(302, download.url);
      return;
    }

    res.setHeader('Content-Type', download.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${download.filename}"`);
    res.setHeader('Content-Length', String(download.sizeBytes));
    res.sendFile(download.filePath);
  });

  app.post('/api/import/link', async (req, res) => {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
      if (!rawUrl || rawUrl.length > 2048) {
        res.status(400).json({ error: 'Please provide a valid URL.', code: 'INVALID_URL' });
        return;
      }

      const result = await importMindMapFromUrl(rawUrl);
      res.json(result);
    } catch (err) {
      if (err instanceof ImportError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to import link.';
      res.status(500).json({ error: message, code: 'IMPORT_FAILED' });
    }
  });

  app.post('/api/link-preview', async (req, res) => {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
      if (!rawUrl || rawUrl.length > 1000) {
        res.status(400).json({ error: 'Please provide a valid URL.', code: 'INVALID_URL' });
        return;
      }

      const preview = await fetchLinkPreview(rawUrl);
      res.json({ ok: true, preview });
    } catch (err) {
      if (err instanceof ImportError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      res.status(422).json({ error: 'Could not preview this URL.', code: 'PREVIEW_FAILED' });
    }
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath !== '/ws') {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws) => {
    let activeClient: ConnectedClient | null = null;

    ws.on('message', async (rawData) => {
      let parsed: WsClientMessage;
      try {
        parsed = JSON.parse(rawData.toString()) as WsClientMessage;
      } catch {
        sendMessage(ws, { type: 'error', message: 'Invalid JSON payload' });
        return;
      }

      if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
        return;
      }

      if (parsed.type === 'ping') {
        sendMessage(ws, { type: 'pong' });
        return;
      }

      if (parsed.type === 'room:join') {
        if (!VALID_ID_REGEX.test(parsed.mapId || '')) {
          sendMessage(ws, { type: 'error', message: 'Invalid mapId' });
          return;
        }
        const verified = await verifyFirebaseIdToken(parsed.token);
        if (!verified) {
          sendMessage(ws, { type: 'error', message: 'Authentication failed' });
          return;
        }

        if (activeClient) {
          removeClientFromRoom(activeClient);
          activeClient = null;
        }

        const clientId = crypto.randomUUID();
        let room = rooms.get(parsed.mapId);
        if (!room) {
          room = new Map<string, ConnectedClient>();
          rooms.set(parsed.mapId, room);
        }

        const color = COLLAB_COLORS[room.size % COLLAB_COLORS.length];
        const safeName =
          (typeof parsed.displayName === 'string' && parsed.displayName.trim()) ||
          verified.name ||
          'Collaborator';
        const safePhoto = sanitizeSafeUrl(parsed.photoURL) || sanitizeSafeUrl(verified.picture);

        const presence: CollaboratorPresence = {
          clientId,
          uid: verified.uid,
          displayName: safeName.slice(0, 80),
          photoURL: safePhoto,
          avatar: parsePixelAvatar(parsed.avatar),
          color,
          cursor: null,
          selectedNodeId: null,
          editingNodeId: null,
        };

        activeClient = {
          clientId,
          ws,
          mapId: parsed.mapId,
          presence,
        };
        room.set(clientId, activeClient);

        const existingUsers = Array.from(room.values()).map((c) => c.presence);
        sendMessage(ws, {
          type: 'room:joined',
          clientId,
          users: existingUsers,
        });

        broadcastToRoom(
          parsed.mapId,
          {
            type: 'user:joined',
            user: presence,
          },
          clientId
        );
        return;
      }

      if (!activeClient) {
        sendMessage(ws, { type: 'error', message: 'Join a room first' });
        return;
      }

      if (parsed.type === 'avatar:update') {
        const avatar = parsePixelAvatar(parsed.avatar);
        if (!avatar) return;
        activeClient.presence.avatar = avatar;
        broadcastToRoom(activeClient.mapId, {
          type: 'presence:updated',
          clientId: activeClient.clientId,
          avatar,
        }, activeClient.clientId);
        return;
      }

      if (parsed.type === 'cursor:move' || parsed.type === 'cursor:leave') {
        const cursor = parsed.type === 'cursor:leave' ? null : (
          typeof parsed.x === 'number' &&
          Number.isFinite(parsed.x) &&
          typeof parsed.y === 'number' &&
          Number.isFinite(parsed.y)
            ? { x: parsed.x, y: parsed.y }
            : undefined
        );
        if (cursor === undefined) return;
        activeClient.presence.cursor = cursor;
        broadcastToRoom(activeClient.mapId, {
          type: 'presence:updated',
          clientId: activeClient.clientId,
          cursor,
        }, activeClient.clientId);
        return;
      }

      if (parsed.type === 'node:focus') {
        const sel =
          parsed.selectedNodeId === null
            ? null
            : typeof parsed.selectedNodeId === 'string' && VALID_ID_REGEX.test(parsed.selectedNodeId)
            ? parsed.selectedNodeId
            : null;
        const ed =
          parsed.editingNodeId === null
            ? null
            : typeof parsed.editingNodeId === 'string' && VALID_ID_REGEX.test(parsed.editingNodeId)
            ? parsed.editingNodeId
            : null;
        activeClient.presence.selectedNodeId = sel;
        activeClient.presence.editingNodeId = ed;
        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'presence:updated',
            clientId: activeClient.clientId,
            selectedNodeId: sel,
            editingNodeId: ed,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'node:upsert') {
        if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0 || parsed.nodes.length > 500) {
          return;
        }
        const sanitized: MindNodeRecord[] = [];
        for (const item of parsed.nodes) {
          const clean = sanitizeNodeRecord(item, activeClient.presence.uid);
          if (clean) sanitized.push(clean);
        }
        if (sanitized.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'node:upserted',
            nodes: sanitized,
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'node:delete') {
        if (!Array.isArray(parsed.nodeIds) || parsed.nodeIds.length === 0 || parsed.nodeIds.length > 500) {
          return;
        }
        const cleanIds = parsed.nodeIds.filter(
          (id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id) && id !== 'root'
        );
        if (cleanIds.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'node:deleted',
            nodeIds: cleanIds,
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'board:upsert') {
        if (!Array.isArray(parsed.items) || parsed.items.length === 0 || parsed.items.length > 300) {
          return;
        }
        const sanitized: WhiteboardItemRecord[] = [];
        for (const item of parsed.items) {
          const clean = sanitizeWhiteboardItem(item, activeClient.presence.uid);
          if (clean) sanitized.push(clean);
        }
        if (sanitized.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'board:upserted',
            items: sanitized,
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'board:delete') {
        if (!Array.isArray(parsed.itemIds) || parsed.itemIds.length === 0 || parsed.itemIds.length > 300) {
          return;
        }
        const cleanIds = parsed.itemIds.filter(
          (id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id)
        );
        if (cleanIds.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'board:deleted',
            itemIds: cleanIds,
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'lesson:slide_sync') {
        const pageId =
          typeof parsed.pageId === 'string' && VALID_ID_REGEX.test(parsed.pageId)
            ? parsed.pageId
            : null;
        if (!pageId) return;
        const laser =
          parsed.laser &&
          typeof parsed.laser === 'object' &&
          typeof parsed.laser.x === 'number' &&
          typeof parsed.laser.y === 'number' &&
          Number.isFinite(parsed.laser.x) &&
          Number.isFinite(parsed.laser.y)
            ? {
                x: Math.round(parsed.laser.x * 10) / 10,
                y: Math.round(parsed.laser.y * 10) / 10,
              }
            : parsed.laser === null
            ? null
            : undefined;
        const stars =
          typeof parsed.stars === 'number' && Number.isFinite(parsed.stars)
            ? Math.max(0, Math.min(999, Math.round(parsed.stars)))
            : undefined;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'lesson:slide_synced',
            pageId,
            paceLocked: Boolean(parsed.paceLocked),
            ...(laser !== undefined ? { laser } : {}),
            ...(stars !== undefined ? { stars } : {}),
            fromClientId: activeClient.clientId,
            fromName: activeClient.presence.displayName,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'flow:upsert') {
        const nodes: ProcessFlowNodeRecord[] = [];
        if (Array.isArray(parsed.nodes)) {
          for (const item of parsed.nodes.slice(0, 300)) {
            const clean = sanitizeProcessFlowNode(item, activeClient.presence.uid);
            if (clean) nodes.push(clean);
          }
        }
        const edges: ProcessFlowEdgeRecord[] = [];
        if (Array.isArray(parsed.edges)) {
          for (const item of parsed.edges.slice(0, 500)) {
            const clean = sanitizeProcessFlowEdge(item, activeClient.presence.uid);
            if (clean) edges.push(clean);
          }
        }
        const lanes: ProcessFlowLaneRecord[] = [];
        if (Array.isArray(parsed.lanes)) {
          for (const item of parsed.lanes.slice(0, 50)) {
            const clean = sanitizeProcessFlowLane(item, activeClient.presence.uid);
            if (clean) lanes.push(clean);
          }
        }
        if (nodes.length === 0 && edges.length === 0 && lanes.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'flow:upserted',
            ...(nodes.length > 0 ? { nodes } : {}),
            ...(edges.length > 0 ? { edges } : {}),
            ...(lanes.length > 0 ? { lanes } : {}),
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'flow:delete') {
        const nodeIds = Array.isArray(parsed.nodeIds)
          ? parsed.nodeIds
              .slice(0, 300)
              .filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
          : [];
        const edgeIds = Array.isArray(parsed.edgeIds)
          ? parsed.edgeIds
              .slice(0, 500)
              .filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
          : [];
        const laneIds = Array.isArray(parsed.laneIds)
          ? parsed.laneIds
              .slice(0, 50)
              .filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
          : [];
        if (nodeIds.length === 0 && edgeIds.length === 0 && laneIds.length === 0) return;

        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'flow:deleted',
            ...(nodeIds.length > 0 ? { nodeIds } : {}),
            ...(edgeIds.length > 0 ? { edgeIds } : {}),
            ...(laneIds.length > 0 ? { laneIds } : {}),
            fromClientId: activeClient.clientId,
            fromUid: activeClient.presence.uid,
          },
          activeClient.clientId
        );
        return;
      }

      if (parsed.type === 'map:meta') {
        if (!parsed.patch || typeof parsed.patch !== 'object') return;
        const cleanPatch: {
          title?: string;
          theme?: 'paper' | 'sand' | 'ice' | 'slate' | 'midnight' | 'charcoal';
          layoutMode?: 'balanced' | 'right' | 'free';
        } = {};
        if (typeof parsed.patch.title === 'string' && parsed.patch.title.trim()) {
          cleanPatch.title = parsed.patch.title.trim().slice(0, 120);
        }
        if (
          parsed.patch.theme === 'paper' ||
          parsed.patch.theme === 'sand' ||
          parsed.patch.theme === 'ice' ||
          parsed.patch.theme === 'slate' ||
          parsed.patch.theme === 'midnight' ||
          parsed.patch.theme === 'charcoal'
        ) {
          cleanPatch.theme = parsed.patch.theme;
        }
        if (parsed.patch.layoutMode === 'balanced' || parsed.patch.layoutMode === 'right' || parsed.patch.layoutMode === 'free') {
          cleanPatch.layoutMode = parsed.patch.layoutMode;
        }
        broadcastToRoom(
          activeClient.mapId,
          {
            type: 'map:meta_updated',
            patch: cleanPatch,
            fromClientId: activeClient.clientId,
          },
          activeClient.clientId
        );
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(activeClient);
      activeClient = null;
    });

    ws.on('error', () => {
      removeClientFromRoom(activeClient);
      activeClient = null;
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          res
            .type('application/javascript')
            .send(
              result.code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR disabled */'
              )
            );
          return;
        }
      } catch {
        // Fallback to Vite middleware
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MindWeave server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MindWeave server:', err);
  process.exit(1);
});
