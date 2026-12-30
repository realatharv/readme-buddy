import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const tempDirs: string[] = [];
const cliPath = path.resolve('dist/cli.js');

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rb-cli-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('CLI', () => {
  it.each(['generate', 'preview'])('%s rejects an unknown template', (command) => {
    const dir = makeTempDir();
    const result = spawnSync('node', [cliPath, command, '--dir', dir, '--template', 'unknown'], {
      encoding: 'utf-8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Invalid template "unknown". Choose one of:');
    expect(fs.existsSync(path.join(dir, 'README.md'))).toBe(false);
  });

  it('displays help text', () => {
    const out = execFileSync('node', [cliPath, '--help'], { encoding: 'utf-8' });
    expect(out).toContain('readme-buddy');
    expect(out).toContain('generate');
    expect(out).toContain('preview');
  });

  it('generates README.md and protects existing README without --force', () => {
    const dir = makeTempDir();
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'cli-test-app', description: 'CLI test' })
    );

    execFileSync('node', [cliPath, 'generate', '--dir', dir], { encoding: 'utf-8' });
    const readmePath = path.join(dir, 'README.md');
    expect(fs.existsSync(readmePath)).toBe(true);
    expect(fs.readFileSync(readmePath, 'utf-8')).toContain('# cli-test-app');

    // Second run without --force should fail
    let failed = false;
    try {
      execFileSync('node', [cliPath, 'generate', '--dir', dir], { stdio: 'pipe' });
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);

    // Run with --force should succeed
    execFileSync('node', [cliPath, 'generate', '--dir', dir, '--force', '--template', 'minimal'], {
      encoding: 'utf-8',
    });
    expect(fs.readFileSync(readmePath, 'utf-8')).toContain('# cli-test-app');
  });

  it('creates missing parent directories for --output', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'nested-output-app' }));

    execFileSync('node', [cliPath, 'generate', '--dir', dir, '--output', 'docs/guides/README.md'], {
      encoding: 'utf-8',
    });

    const outputPath = path.join(dir, 'docs', 'guides', 'README.md');
    expect(fs.readFileSync(outputPath, 'utf-8')).toContain('# nested-output-app');
  });

  it('previews README without writing a file', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'go.mod'), 'module example.com/hello\n');

    const out = execFileSync('node', [cliPath, 'preview', '--dir', dir], { encoding: 'utf-8' });
    expect(out).toContain('# hello');
    expect(fs.existsSync(path.join(dir, 'README.md'))).toBe(false);
  });
});
