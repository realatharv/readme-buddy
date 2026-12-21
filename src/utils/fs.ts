import fs from 'node:fs';
import path from 'node:path';
import type { DirectoryNode, EnvVarInfo } from '../types.js';

export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  'out',
  'target',
  '.next',
  '.nuxt',
  '.venv',
  'venv',
  'env',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  'coverage',
  '.idea',
  '.vscode',
  'vendor',
]);

const MAX_FILE_SIZE_BYTES = 512 * 1024; // 512 KB limit for safe reading
const MAX_TREE_DEPTH = 3;
const MAX_TREE_ENTRIES = 60;

/**
 * Safely reads a UTF-8 text file if it exists and is within the size limit.
 * Never throws on missing or unreadable files.
 */
export function safeReadFile(filePath: string): string | null {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_FILE_SIZE_BYTES) {
      return null;
    }
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

/**
 * Safely parses a JSON file, returning null if missing or malformed.
 */
export function safeReadJson<T = Record<string, unknown>>(filePath: string): T | null {
  const content = safeReadFile(filePath);
  if (!content) return null;
  try {
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

/**
 * Checks whether a file or directory exists.
 */
export function fileExists(filePath: string): boolean {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

/**
 * Builds a bounded directory tree for the project structure section.
 */
export function buildDirectoryTree(rootDir: string): DirectoryNode[] {
  let count = 0;

  function walk(currentDir: string, depth: number): DirectoryNode[] {
    if (depth > MAX_TREE_DEPTH || count >= MAX_TREE_ENTRIES) {
      return [];
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return [];
    }

    const sorted = entries
      .filter((entry) => !IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.DS_Store'))
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      });

    const nodes: DirectoryNode[] = [];
    for (const entry of sorted) {
      if (count >= MAX_TREE_ENTRIES) break;
      count++;

      if (entry.isDirectory()) {
        const children = walk(path.join(currentDir, entry.name), depth + 1);
        nodes.push({ name: entry.name, type: 'dir', children });
      } else {
        nodes.push({ name: entry.name, type: 'file' });
      }
    }
    return nodes;
  }

  return walk(rootDir, 1);
}

/**
 * Renders a DirectoryNode tree into an ASCII tree string.
 */
export function renderDirectoryTree(nodes: DirectoryNode[], prefix = ''): string {
  const lines: string[] = [];
  nodes.forEach((node, index) => {
    const isLast = index === nodes.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    const label = node.type === 'dir' ? `${node.name}/` : node.name;
    lines.push(`${prefix}${connector}${label}`);
    if (node.children && node.children.length > 0) {
      const childPrefix = prefix + (isLast ? '    ' : '│   ');
      lines.push(renderDirectoryTree(node.children, childPrefix));
    }
  });
  return lines.filter(Boolean).join('\n');
}

/**
 * Extracts environment variable names from .env.example or .env.sample without ever
 * exposing secret values. Never reads actual .env secret values.
 */
export function extractEnvVars(rootDir: string): EnvVarInfo[] {
  const candidates = ['.env.example', '.env.sample', '.env.template'];
  const vars: EnvVarInfo[] = [];
  const seen = new Set<string>();

  for (const filename of candidates) {
    const content = safeReadFile(path.join(rootDir, filename));
    if (!content) continue;

    let pendingComment: string | undefined;
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        pendingComment = undefined;
        continue;
      }
      if (line.startsWith('#')) {
        pendingComment = line.replace(/^#+\s*/, '').trim();
        continue;
      }
      const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
      if (match) {
        const key = match[1];
        if (!seen.has(key)) {
          seen.add(key);
          vars.push({ key, description: pendingComment });
        }
      }
      pendingComment = undefined;
    }
  }

  return vars;
}
