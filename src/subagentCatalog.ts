import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export interface SubagentCatalogEntry {
  name: string;
  category: string;
  trigger: string;
  summary: string;
  frequency: string;
}

/** Default path matches the build-catalog.py output Carl maintains at ~/.claude/agents-catalog/. */
const DEFAULT_CATALOG_PATH = path.join(os.homedir(), '.claude', 'agents-catalog', 'agents.json');

interface RawEntry {
  name?: string;
  category?: string;
  primary_trigger?: string;
  summary?: string;
  frequency?: string;
  triggers?: string[];
}

interface RawCatalog {
  agents?: RawEntry[];
}

/** Load the agent catalog from disk. Returns empty array on any I/O or parse failure. */
export function loadSubagentCatalog(
  catalogPath: string = DEFAULT_CATALOG_PATH,
): SubagentCatalogEntry[] {
  try {
    const raw = fs.readFileSync(catalogPath, 'utf-8');
    const parsed = JSON.parse(raw) as RawCatalog;
    if (!parsed || !Array.isArray(parsed.agents)) return [];
    const entries: SubagentCatalogEntry[] = [];
    for (const a of parsed.agents) {
      if (!a || typeof a.name !== 'string' || !a.name) continue;
      const trigger =
        (typeof a.primary_trigger === 'string' && a.primary_trigger) ||
        (Array.isArray(a.triggers) && a.triggers[0]) ||
        a.name;
      entries.push({
        name: a.name,
        category: typeof a.category === 'string' ? a.category : 'Other',
        trigger,
        summary: typeof a.summary === 'string' ? a.summary : '',
        frequency: typeof a.frequency === 'string' ? a.frequency : 'on-demand',
      });
    }
    return entries;
  } catch {
    return [];
  }
}
