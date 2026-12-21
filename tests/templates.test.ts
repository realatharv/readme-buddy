import { describe, expect, it } from 'vitest';
import { generateReadme } from '../src/templates/index.js';
import type { ProjectInfo } from '../src/types.js';

const sampleInfo: ProjectInfo = {
  name: 'sample-app',
  description: 'A sample application.',
  version: '1.0.0',
  license: 'MIT',
  languages: ['TypeScript'],
  frameworks: ['Express'],
  packageManagers: ['npm'],
  dependencies: ['express'],
  devDependencies: ['typescript'],
  scripts: [{ name: 'test', command: 'vitest run' }],
  envVars: [{ key: 'PORT', description: 'Server port' }],
  configFiles: ['tsconfig.json'],
  existingDocs: ['LICENSE'],
  structure: [{ name: 'src', type: 'dir', children: [{ name: 'index.ts', type: 'file' }] }],
  entryPoints: [],
  prerequisites: ['Node.js (>= 18)'],
  installCommands: ['npm install'],
  usageCommands: ['npm start'],
};

describe('generateReadme', () => {
  it('generates minimal template without badges or scripts', () => {
    const md = generateReadme(sampleInfo, 'minimal');
    expect(md).toContain('# sample-app');
    expect(md).toContain('## Installation');
    expect(md).not.toContain('img.shields.io');
    expect(md).not.toContain('## Available Scripts');
  });

  it('generates professional template with badges, tech stack, and scripts', () => {
    const md = generateReadme(sampleInfo, 'professional');
    expect(md).toContain('img.shields.io');
    expect(md).toContain('## Tech Stack');
    expect(md).toContain('## Available Scripts');
    expect(md).toContain('## Environment Variables');
    expect(md).toContain('PORT');
  });

  it('generates developer template with configuration files and project structure', () => {
    const md = generateReadme(sampleInfo, 'developer');
    expect(md).toContain('## Configuration Files');
    expect(md).toContain('`tsconfig.json`');
    expect(md).toContain('## Project Structure');
    expect(md).toContain('└── src/');
  });

  it('generates open-source template with contributing and license sections', () => {
    const md = generateReadme(sampleInfo, 'open-source');
    expect(md).toContain('## Contributing');
    expect(md).toContain('## License');
    expect(md).toContain('MIT');
  });
});
