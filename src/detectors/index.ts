import fs from 'node:fs';
import path from 'node:path';
import type { ProjectInfo, ScriptInfo } from '../types.js';
import {
  buildDirectoryTree,
  extractEnvVars,
  fileExists,
  safeReadFile,
  safeReadJson,
} from '../utils/fs.js';

interface PackageJson {
  name?: string;
  version?: string;
  description?: string;
  license?: string;
  homepage?: string;
  repository?: string | { url?: string };
  main?: string;
  bin?: string | Record<string, string>;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  engines?: Record<string, string>;
}

const NODE_FRAMEWORK_MAP: Record<string, string> = {
  next: 'Next.js',
  react: 'React',
  vue: 'Vue.js',
  svelte: 'Svelte',
  '@angular/core': 'Angular',
  express: 'Express',
  fastify: 'Fastify',
  '@nestjs/core': 'NestJS',
  hono: 'Hono',
  koa: 'Koa',
  vite: 'Vite',
  astro: 'Astro',
  commander: 'Commander.js',
  vitest: 'Vitest',
  jest: 'Jest',
  tailwindcss: 'Tailwind CSS',
  prisma: 'Prisma',
  '@remix-run/node': 'Remix',
  '@remix-run/react': 'Remix',
  nuxt: 'Nuxt',
};

const PYTHON_FRAMEWORK_MAP: Record<string, string> = {
  django: 'Django',
  flask: 'Flask',
  fastapi: 'FastAPI',
  starlette: 'Starlette',
  tornado: 'Tornado',
  streamlit: 'Streamlit',
  pytorch: 'PyTorch',
  torch: 'PyTorch',
  tensorflow: 'TensorFlow',
  pandas: 'pandas',
  pytest: 'pytest',
};

const RUST_FRAMEWORK_MAP: Record<string, string> = {
  'actix-web': 'Actix Web',
  axum: 'Axum',
  rocket: 'Rocket',
  tokio: 'Tokio',
  serde: 'Serde',
  clap: 'Clap',
};

const GO_FRAMEWORK_MAP: Record<string, string> = {
  'github.com/gin-gonic/gin': 'Gin',
  'github.com/gofiber/fiber': 'Fiber',
  'github.com/labstack/echo': 'Echo',
  'github.com/gorilla/mux': 'Gorilla Mux',
  'github.com/spf13/cobra': 'Cobra',
};

function addUnique(list: string[], value: string | undefined): void {
  if (value && !list.includes(value)) {
    list.push(value);
  }
}

function detectNodeProject(rootDir: string, info: ProjectInfo): boolean {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fileExists(pkgPath)) return false;

  const pkg = safeReadJson<PackageJson>(pkgPath);
  if (!pkg) {
    // Malformed package.json: still record Node.js presence gracefully
    addUnique(info.languages, 'JavaScript');
    addUnique(info.packageManagers, 'npm');
    return true;
  }

  if (pkg.name) info.name = pkg.name;
  if (pkg.version) info.version = pkg.version;
  if (pkg.description) info.description = pkg.description;
  if (pkg.license) info.license = pkg.license;
  if (pkg.homepage) info.homepage = pkg.homepage;

  if (typeof pkg.repository === 'string') {
    info.repositoryUrl = pkg.repository;
  } else if (pkg.repository?.url) {
    info.repositoryUrl = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
  }

  const hasTsConfig = fileExists(path.join(rootDir, 'tsconfig.json'));
  const hasTsDep = Boolean(
    pkg.dependencies?.typescript || pkg.devDependencies?.typescript
  );

  if (hasTsConfig || hasTsDep) {
    addUnique(info.languages, 'TypeScript');
  }
  addUnique(info.languages, 'JavaScript');

  if (fileExists(path.join(rootDir, 'pnpm-lock.yaml'))) {
    addUnique(info.packageManagers, 'pnpm');
  } else if (fileExists(path.join(rootDir, 'yarn.lock'))) {
    addUnique(info.packageManagers, 'yarn');
  } else if (fileExists(path.join(rootDir, 'bun.lockb'))) {
    addUnique(info.packageManagers, 'bun');
  } else {
    addUnique(info.packageManagers, 'npm');
  }

  const pm = info.packageManagers[0] ?? 'npm';
  const nodeReq = pkg.engines?.node ? `Node.js ${pkg.engines.node}` : 'Node.js (>= 18)';
  addUnique(info.prerequisites, nodeReq);

  if (pm === 'pnpm') {
    addUnique(info.installCommands, 'pnpm install');
  } else if (pm === 'yarn') {
    addUnique(info.installCommands, 'yarn install');
  } else if (pm === 'bun') {
    addUnique(info.installCommands, 'bun install');
  } else {
    addUnique(info.installCommands, 'npm install');
  }

  if (pkg.dependencies) {
    for (const dep of Object.keys(pkg.dependencies)) {
      addUnique(info.dependencies, dep);
      if (NODE_FRAMEWORK_MAP[dep]) {
        addUnique(info.frameworks, NODE_FRAMEWORK_MAP[dep]);
      }
    }
  }

  if (pkg.devDependencies) {
    for (const dep of Object.keys(pkg.devDependencies)) {
      addUnique(info.devDependencies, dep);
      if (NODE_FRAMEWORK_MAP[dep]) {
        addUnique(info.frameworks, NODE_FRAMEWORK_MAP[dep]);
      }
    }
  }

  if (pkg.scripts) {
    for (const [name, command] of Object.entries(pkg.scripts)) {
      info.scripts.push({ name, command });
    }
    if (pkg.scripts.dev) {
      addUnique(info.usageCommands, `${pm} run dev`);
    } else if (pkg.scripts.start) {
      addUnique(info.usageCommands, `${pm} start`);
    }
  }

  if (pkg.bin) {
    const binName = typeof pkg.bin === 'string' ? info.name : Object.keys(pkg.bin)[0];
    if (binName) {
      addUnique(info.usageCommands, `npx ${binName} --help`);
    }
  }

  return true;
}

function detectPythonProject(rootDir: string, info: ProjectInfo): boolean {
  const pyprojectPath = path.join(rootDir, 'pyproject.toml');
  const reqPath = path.join(rootDir, 'requirements.txt');
  const setupPath = path.join(rootDir, 'setup.py');
  const pipfilePath = path.join(rootDir, 'Pipfile');

  if (
    !fileExists(pyprojectPath) &&
    !fileExists(reqPath) &&
    !fileExists(setupPath) &&
    !fileExists(pipfilePath)
  ) {
    return false;
  }

  addUnique(info.languages, 'Python');
  addUnique(info.prerequisites, 'Python (>= 3.9)');

  if (fileExists(path.join(rootDir, 'poetry.lock'))) {
    addUnique(info.packageManagers, 'Poetry');
    addUnique(info.installCommands, 'poetry install');
  } else if (fileExists(path.join(rootDir, 'uv.lock'))) {
    addUnique(info.packageManagers, 'uv');
    addUnique(info.installCommands, 'uv sync');
  } else if (fileExists(pipfilePath)) {
    addUnique(info.packageManagers, 'Pipenv');
    addUnique(info.installCommands, 'pipenv install');
  } else {
    addUnique(info.packageManagers, 'pip');
    if (fileExists(reqPath)) {
      addUnique(info.installCommands, 'pip install -r requirements.txt');
    } else {
      addUnique(info.installCommands, 'pip install -e .');
    }
  }

  const pyproject = safeReadFile(pyprojectPath);
  if (pyproject) {
    const nameMatch = /^name\s*=\s*["']([^"']+)["']/m.exec(pyproject);
    if (nameMatch && info.name === path.basename(rootDir)) {
      info.name = nameMatch[1];
    }
    const descMatch = /^description\s*=\s*["']([^"']+)["']/m.exec(pyproject);
    if (descMatch && !info.description) {
      info.description = descMatch[1];
    }
    const verMatch = /^version\s*=\s*["']([^"']+)["']/m.exec(pyproject);
    if (verMatch && !info.version) {
      info.version = verMatch[1];
    }
    for (const [pkg, fw] of Object.entries(PYTHON_FRAMEWORK_MAP)) {
      if (new RegExp(`["']${pkg}(?:[><=!~\\s"']|$)`, 'i').test(pyproject)) {
        addUnique(info.dependencies, pkg);
        addUnique(info.frameworks, fw);
      }
    }
  }

  const reqs = safeReadFile(reqPath);
  if (reqs) {
    for (const rawLine of reqs.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('-')) continue;
      const pkg = line.split(/[><=!~[;\s]/)[0]?.trim();
      if (pkg) {
        addUnique(info.dependencies, pkg);
        const lower = pkg.toLowerCase();
        if (PYTHON_FRAMEWORK_MAP[lower]) {
          addUnique(info.frameworks, PYTHON_FRAMEWORK_MAP[lower]);
        }
      }
    }
  }

  if (fileExists(path.join(rootDir, 'manage.py'))) {
    addUnique(info.usageCommands, 'python manage.py runserver');
  } else if (fileExists(path.join(rootDir, 'main.py'))) {
    addUnique(info.usageCommands, 'python main.py');
  } else if (fileExists(path.join(rootDir, 'app.py'))) {
    addUnique(info.usageCommands, 'python app.py');
  }

  return true;
}

function detectRustProject(rootDir: string, info: ProjectInfo): boolean {
  const cargoPath = path.join(rootDir, 'Cargo.toml');
  if (!fileExists(cargoPath)) return false;

  addUnique(info.languages, 'Rust');
  addUnique(info.packageManagers, 'Cargo');
  addUnique(info.prerequisites, 'Rust & Cargo (https://rustup.rs/)');
  addUnique(info.installCommands, 'cargo build');
  addUnique(info.usageCommands, 'cargo run');

  const cargo = safeReadFile(cargoPath);
  if (cargo) {
    const nameMatch = /^name\s*=\s*["']([^"']+)["']/m.exec(cargo);
    if (nameMatch && info.name === path.basename(rootDir)) {
      info.name = nameMatch[1];
    }
    const verMatch = /^version\s*=\s*["']([^"']+)["']/m.exec(cargo);
    if (verMatch && !info.version) {
      info.version = verMatch[1];
    }
    const descMatch = /^description\s*=\s*["']([^"']+)["']/m.exec(cargo);
    if (descMatch && !info.description) {
      info.description = descMatch[1];
    }

    const depsSection = cargo.split(/\[dependencies\]/)[1]?.split(/\n\[/)[0] ?? '';
    for (const rawLine of depsSection.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const dep = line.split(/[=\s]/)[0]?.trim();
      if (dep) {
        addUnique(info.dependencies, dep);
        if (RUST_FRAMEWORK_MAP[dep]) {
          addUnique(info.frameworks, RUST_FRAMEWORK_MAP[dep]);
        }
      }
    }
  }

  info.scripts.push(
    { name: 'build', command: 'cargo build' },
    { name: 'test', command: 'cargo test' },
    { name: 'run', command: 'cargo run' }
  );

  return true;
}

function detectGoProject(rootDir: string, info: ProjectInfo): boolean {
  const goModPath = path.join(rootDir, 'go.mod');
  if (!fileExists(goModPath)) return false;

  addUnique(info.languages, 'Go');
  addUnique(info.packageManagers, 'Go Modules');
  addUnique(info.prerequisites, 'Go (>= 1.21)');
  addUnique(info.installCommands, 'go mod download');
  addUnique(info.usageCommands, 'go run .');

  const goMod = safeReadFile(goModPath);
  if (goMod) {
    const modMatch = /^module\s+(\S+)/m.exec(goMod);
    if (modMatch && info.name === path.basename(rootDir)) {
      const parts = modMatch[1].split('/');
      info.name = parts[parts.length - 1] || info.name;
    }
    for (const [pkg, fw] of Object.entries(GO_FRAMEWORK_MAP)) {
      if (goMod.includes(pkg)) {
        addUnique(info.dependencies, pkg);
        addUnique(info.frameworks, fw);
      }
    }
  }

  info.scripts.push(
    { name: 'build', command: 'go build ./...' },
    { name: 'test', command: 'go test ./...' },
    { name: 'run', command: 'go run .' }
  );

  return true;
}

function detectJavaProject(rootDir: string, info: ProjectInfo): boolean {
  const pomPath = path.join(rootDir, 'pom.xml');
  const gradlePath = path.join(rootDir, 'build.gradle');
  const gradleKtsPath = path.join(rootDir, 'build.gradle.kts');

  const hasPom = fileExists(pomPath);
  const hasGradle = fileExists(gradlePath) || fileExists(gradleKtsPath);
  if (!hasPom && !hasGradle) return false;

  addUnique(info.languages, 'Java');
  addUnique(info.prerequisites, 'JDK (>= 17)');

  if (hasPom) {
    addUnique(info.packageManagers, 'Maven');
    addUnique(info.installCommands, 'mvn clean install');
    const pom = safeReadFile(pomPath);
    if (pom) {
      const artifactMatch = /<artifactId>([^<]+)<\/artifactId>/.exec(pom);
      if (artifactMatch && info.name === path.basename(rootDir)) {
        info.name = artifactMatch[1].trim();
      }
      if (pom.includes('spring-boot')) {
        addUnique(info.frameworks, 'Spring Boot');
        addUnique(info.usageCommands, 'mvn spring-boot:run');
      }
    }
    info.scripts.push(
      { name: 'build', command: 'mvn package' },
      { name: 'test', command: 'mvn test' }
    );
  } else {
    addUnique(info.packageManagers, 'Gradle');
    addUnique(info.installCommands, './gradlew build');
    const gradle = safeReadFile(gradlePath) ?? safeReadFile(gradleKtsPath);
    if (gradle && gradle.includes('spring-boot')) {
      addUnique(info.frameworks, 'Spring Boot');
      addUnique(info.usageCommands, './gradlew bootRun');
    }
    info.scripts.push(
      { name: 'build', command: './gradlew build' },
      { name: 'test', command: './gradlew test' }
    );
  }

  return true;
}

function detectConfigAndDocs(rootDir: string, info: ProjectInfo): void {
  const configCandidates = [
    'tsconfig.json',
    'eslint.config.js',
    'eslint.config.mjs',
    '.eslintrc.json',
    '.prettierrc',
    '.editorconfig',
    'Dockerfile',
    'docker-compose.yml',
    'docker-compose.yaml',
    'Makefile',
    '.env.example',
  ];

  for (const file of configCandidates) {
    if (fileExists(path.join(rootDir, file))) {
      addUnique(info.configFiles, file);
    }
  }

  const docCandidates = [
    'README.md',
    'CONTRIBUTING.md',
    'CODE_OF_CONDUCT.md',
    'SECURITY.md',
    'CHANGELOG.md',
    'LICENSE',
    'LICENSE.md',
    'ROADMAP.md',
  ];

  for (const doc of docCandidates) {
    if (fileExists(path.join(rootDir, doc))) {
      addUnique(info.existingDocs, doc);
    }
  }

  if (!info.license && (fileExists(path.join(rootDir, 'LICENSE')) || fileExists(path.join(rootDir, 'LICENSE.md')))) {
    const licText =
      safeReadFile(path.join(rootDir, 'LICENSE')) ??
      safeReadFile(path.join(rootDir, 'LICENSE.md')) ??
      '';
    if (licText.includes('MIT License')) {
      info.license = 'MIT';
    } else if (licText.includes('Apache License')) {
      info.license = 'Apache-2.0';
    } else if (licText.includes('GNU GENERAL PUBLIC LICENSE')) {
      info.license = 'GPL-3.0';
    }
  }
}

/**
 * Inspects a project directory and returns structured ProjectInfo.
 * Never executes project scripts or modifies files.
 */
export function detectProject(rootDir: string): ProjectInfo {
  const resolvedDir = path.resolve(rootDir);
  const folderName = path.basename(resolvedDir);

  const info: ProjectInfo = {
    name: folderName,
    description: '',
    languages: [],
    frameworks: [],
    packageManagers: [],
    dependencies: [],
    devDependencies: [],
    scripts: [],
    envVars: extractEnvVars(resolvedDir),
    configFiles: [],
    existingDocs: [],
    structure: buildDirectoryTree(resolvedDir),
    entryPoints: [],
    prerequisites: [],
    installCommands: [],
    usageCommands: [],
  };

  if (!fileExists(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    throw new Error(`Target path is not a valid directory: ${resolvedDir}`);
  }

  detectNodeProject(resolvedDir, info);
  detectPythonProject(resolvedDir, info);
  detectRustProject(resolvedDir, info);
  detectGoProject(resolvedDir, info);
  detectJavaProject(resolvedDir, info);
  detectConfigAndDocs(resolvedDir, info);

  // Deduplicate scripts by name
  const seenScripts = new Set<string>();
  const uniqueScripts: ScriptInfo[] = [];
  for (const s of info.scripts) {
    if (!seenScripts.has(s.name)) {
      seenScripts.add(s.name);
      uniqueScripts.push(s);
    }
  }
  info.scripts = uniqueScripts;

  return info;
}
