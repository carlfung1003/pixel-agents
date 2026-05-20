import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export interface RecentSessionEntry {
  sessionId: string;
  projectDir: string;
  jsonlFile: string;
  folderName: string;
  sessionName?: string;
  lastUserPreview?: string;
  sizeKb: number;
  mtimeMs: number;
  isAttached?: boolean; // true if an active Claude process is likely still writing
}

interface RawRecord {
  type?: string;
  subtype?: string;
  content?: unknown;
  message?: { content?: unknown };
}

/** Extract the most recent /rename `<command-args>` AND the most recent user-message preview
 *  from a JSONL file. Reads the file end-to-end (Claude session JSONLs are typically <5MB). */
function summarizeJsonl(filePath: string): { sessionName?: string; lastUserPreview?: string } {
  let sessionName: string | undefined;
  let lastUserPreview: string | undefined;
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    for (const line of content.split('\n')) {
      if (!line) continue;
      try {
        const rec = JSON.parse(line) as RawRecord;
        if (
          rec.type === 'system' &&
          rec.subtype === 'local_command' &&
          typeof rec.content === 'string' &&
          rec.content.includes('<command-name>/rename</command-name>')
        ) {
          const m = rec.content.match(/<command-args>([\s\S]*?)<\/command-args>/);
          if (m && m[1].trim()) sessionName = m[1].trim();
        } else if (rec.type === 'user') {
          // user messages can be string or array; we just want the first textual snippet
          const msg = rec.message?.content;
          let text = '';
          if (typeof msg === 'string') {
            text = msg;
          } else if (Array.isArray(msg)) {
            for (const part of msg) {
              if (
                part &&
                typeof part === 'object' &&
                'text' in part &&
                typeof part.text === 'string'
              ) {
                text = part.text;
                break;
              }
            }
          }
          // Skip empty or system-injected user messages (tool_results, command stdout, etc.)
          if (text && !text.startsWith('<') && !text.startsWith('Caveat:')) {
            lastUserPreview = text.replace(/\s+/g, ' ').trim().slice(0, 120);
          }
        }
      } catch {
        /* skip malformed lines */
      }
    }
  } catch {
    /* file unreadable */
  }
  return { sessionName, lastUserPreview };
}

/** Decode a Claude project-dir basename back to a human folder name. */
function folderNameFromDir(dirName: string): string {
  const parts = dirName.replace(/^-+/, '').split('-');
  return parts[parts.length - 1] || dirName;
}

/** List the N most recently-modified Claude sessions across all project dirs. */
export function listRecentSessions(limit: number = 50): RecentSessionEntry[] {
  const projectsRoot = path.join(os.homedir(), '.claude', 'projects');
  const candidates: RecentSessionEntry[] = [];
  let dirs: fs.Dirent[];
  try {
    dirs = fs.readdirSync(projectsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return [];
  }
  const now = Date.now();
  for (const dir of dirs) {
    const dirPath = path.join(projectsRoot, dir.name);
    let files: string[];
    try {
      files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.jsonl'));
    } catch {
      continue;
    }
    for (const f of files) {
      const fp = path.join(dirPath, f);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(fp);
      } catch {
        continue;
      }
      // Skip very small / stub files (sessions abandoned before any meaningful exchange)
      if (stat.size < 2_000) continue;
      candidates.push({
        sessionId: path.basename(f, '.jsonl'),
        projectDir: dirPath,
        jsonlFile: fp,
        folderName: folderNameFromDir(dir.name),
        sizeKb: Math.round(stat.size / 1024),
        mtimeMs: stat.mtimeMs,
        // Heuristic: file modified in the last 60s likely has an active writer
        isAttached: now - stat.mtimeMs < 60_000,
      });
    }
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const topN = candidates.slice(0, limit);
  for (const c of topN) {
    const summary = summarizeJsonl(c.jsonlFile);
    c.sessionName = summary.sessionName;
    c.lastUserPreview = summary.lastUserPreview;
  }
  return topN;
}
