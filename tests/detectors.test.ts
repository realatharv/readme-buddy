import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { detectProject } from '../src/detectors/index.js';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `rb-${prefix}-`));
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

describe('detectProject', () => {
  it('detects SolidJS and Qwik', () => {
    const dir = makeTempDir('node-solid-qwik');
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'web',
        dependencies: { 'solid-js': '^1.8.0', '@builder.io/qwik': '^1.0.0' },
      })
    );
    const info = detectProject(dir);
    expect(info.frameworks).toContain('SolidJS');
    expect(info.frameworks).toContain('Qwik');
  });

  it('detects Node.js, TypeScript, pnpm, frameworks, and scripts', () => {
    const dir = makeTempDir('node-ts');
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'my-api',
        version: '1.2.3',
        description: 'A fast API',
        license: 'MIT',
        scripts: { dev: 'tsx watch src/index.ts', test: 'vitest run' },
        dependencies: { express: '^4.18.0' },
        devDependencies: { typescript: '^5.0.0', vitest: '^2.0.0' },
      })
    );
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{}');
    fs.writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '');

    const info = detectProject(dir);
    expect(info.name).toBe('my-api');
    expect(info.version).toBe('1.2.3');
    expect(info.description).toBe('A fast API');
    expect(info.license).toBe('MIT');
    expect(info.languages).toContain('TypeScript');
    expect(info.languages).toContain('JavaScript');
    expect(info.packageManagers).toEqual(['pnpm']);
    expect(info.frameworks).toContain('Express');
    expect(info.frameworks).toContain('Vitest');
    expect(info.scripts).toHaveLength(2);
    expect(info.installCommands).toContain('pnpm install');
  });

  it('detects Python projects from pyproject.toml and requirements.txt', () => {
    const dir = makeTempDir('python');
    fs.writeFileSync(
      path.join(dir, 'pyproject.toml'),
      'name = "py-service"\nversion = "0.1.0"\ndescription = "Python service"\n'
    );
    fs.writeFileSync(path.join(dir, 'requirements.txt'), 'fastapi==0.110.0\nuvicorn>=0.27.0\n');
    fs.writeFileSync(path.join(dir, 'main.py'), 'print("hello")');

    const info = detectProject(dir);
    expect(info.name).toBe('py-service');
    expect(info.languages).toContain('Python');
    expect(info.packageManagers).toContain('pip');
    expect(info.frameworks).toContain('FastAPI');
    expect(info.usageCommands).toContain('python main.py');
  });

  it('detects Rust projects from Cargo.toml', () => {
    const dir = makeTempDir('rust');
    fs.writeFileSync(
      path.join(dir, 'Cargo.toml'),
      '[package]\nname = "rust-cli"\nversion = "0.2.0"\ndescription = "Fast CLI"\n\n[dependencies]\naxum = "0.7"\n'
    );

    const info = detectProject(dir);
    expect(info.name).toBe('rust-cli');
    expect(info.languages).toContain('Rust');
    expect(info.packageManagers).toContain('Cargo');
    expect(info.frameworks).toContain('Axum');
  });

  it('detects Go projects from go.mod', () => {
    const dir = makeTempDir('go');
    fs.writeFileSync(
      path.join(dir, 'go.mod'),
      'module github.com/example/go-web\n\ngo 1.22\n\nrequire github.com/gin-gonic/gin v1.9.1\n'
    );

    const info = detectProject(dir);
    expect(info.name).toBe('go-web');
    expect(info.languages).toContain('Go');
    expect(info.packageManagers).toContain('Go Modules');
    expect(info.frameworks).toContain('Gin');
  });

  it('detects Java Maven Spring Boot projects from pom.xml', () => {
    const dir = makeTempDir('java');
    fs.writeFileSync(
      path.join(dir, 'pom.xml'),
      '<project><artifactId>demo-app</artifactId><dependencies><dependency>spring-boot-starter-web</dependency></dependencies></project>'
    );

    const info = detectProject(dir);
    expect(info.name).toBe('demo-app');
    expect(info.languages).toContain('Java');
    expect(info.packageManagers).toContain('Maven');
    expect(info.frameworks).toContain('Spring Boot');
  });

  it('extracts env var keys from .env.example without exposing .env secrets', () => {
    const dir = makeTempDir('env');
    fs.writeFileSync(
      path.join(dir, '.env.example'),
      '# Database connection\nDATABASE_URL=postgres://localhost/db\nPORT=3000\n'
    );
    fs.writeFileSync(path.join(dir, '.env'), 'DATABASE_URL=super_secret_password\nAPI_KEY=sk-12345\n');

    const info = detectProject(dir);
    expect(info.envVars).toEqual([
      { key: 'DATABASE_URL', description: 'Database connection' },
      { key: 'PORT', description: undefined },
    ]);
    const serialized = JSON.stringify(info);
    expect(serialized).not.toContain('super_secret_password');
    expect(serialized).not.toContain('sk-12345');
  });

  it('handles malformed package.json and empty directories gracefully', () => {
    const dir = makeTempDir('malformed');
    fs.writeFileSync(path.join(dir, 'package.json'), '{ invalid json');

    const info = detectProject(dir);
    expect(info.languages).toContain('JavaScript');
    expect(info.packageManagers).toContain('npm');

    const emptyDir = makeTempDir('empty');
    const emptyInfo = detectProject(emptyDir);
    expect(emptyInfo.languages).toEqual([]);
    expect(emptyInfo.frameworks).toEqual([]);
  });
});
