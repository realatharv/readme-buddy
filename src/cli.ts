#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import pc from 'picocolors';
import { detectProject } from './detectors/index.js';
import { generateReadme } from './templates/index.js';
import type { TemplateStyle } from './types.js';
import { fileExists } from './utils/fs.js';

const VALID_TEMPLATES: TemplateStyle[] = ['minimal', 'professional', 'open-source', 'developer'];

function validateTemplate(value: string): TemplateStyle {
  if (!VALID_TEMPLATES.includes(value as TemplateStyle)) {
    throw new Error(
      `Invalid template "${value}". Choose one of: ${VALID_TEMPLATES.join(', ')}`
    );
  }
  return value as TemplateStyle;
}

function printProjectSummary(
  name: string,
  languages: string[],
  frameworks: string[],
  packageManagers: string[]
): void {
  console.log(pc.bold(pc.cyan('\nREADME Buddy')));
  console.log(pc.dim('Every project deserves a better README.\n'));
  console.log(`${pc.bold('Project:')}         ${name}`);
  console.log(
    `${pc.bold('Languages:')}       ${languages.length > 0 ? languages.join(', ') : pc.dim('None detected')}`
  );
  if (frameworks.length > 0) {
    console.log(`${pc.bold('Frameworks:')}      ${frameworks.join(', ')}`);
  }
  if (packageManagers.length > 0) {
    console.log(`${pc.bold('Package Manager:')} ${packageManagers.join(', ')}`);
  }
  console.log('');
}

export function runGenerate(opts: {
  dir: string;
  output: string;
  force: boolean;
  template: string;
}): void {
  const template = validateTemplate(opts.template);
  const targetDir = path.resolve(opts.dir);
  const outputPath = path.resolve(targetDir, opts.output);

  const info = detectProject(targetDir);
  printProjectSummary(info.name, info.languages, info.frameworks, info.packageManagers);

  if (fileExists(outputPath) && !opts.force) {
    console.error(
      pc.yellow(`Warning: ${opts.output} already exists at ${outputPath}.`) +
        '\n' +
        pc.dim('Use --force to overwrite the existing file, or --output <file> to write elsewhere.')
    );
    process.exitCode = 1;
    return;
  }

  const markdown = generateReadme(info, template);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, markdown, 'utf-8');
  console.log(pc.green(`✓ Generated ${opts.output} (${template} template) at ${outputPath}`));
}

export function runPreview(opts: { dir: string; template: string }): void {
  const template = validateTemplate(opts.template);
  const targetDir = path.resolve(opts.dir);
  const info = detectProject(targetDir);
  printProjectSummary(info.name, info.languages, info.frameworks, info.packageManagers);

  const markdown = generateReadme(info, template);
  console.log(pc.dim('--- Preview ---\n'));
  console.log(markdown);
}

const program = new Command();

program
  .name('readme-buddy')
  .description('A lightweight CLI that automatically generates beautiful, accurate README files.')
  .version('1.0.0');

program
  .command('generate', { isDefault: true })
  .description('Detect project metadata and generate a README.md file')
  .option('-d, --dir <path>', 'Target project directory', '.')
  .option('-o, --output <file>', 'Output file path', 'README.md')
  .option('-f, --force', 'Overwrite existing README file', false)
  .option(
    '-t, --template <style>',
    `Template style (${VALID_TEMPLATES.join(', ')})`,
    'professional'
  )
  .action((opts) => {
    try {
      runGenerate(opts);
    } catch (err) {
      console.error(pc.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 1;
    }
  });

program
  .command('preview')
  .description('Preview the generated README in the terminal without writing to disk')
  .option('-d, --dir <path>', 'Target project directory', '.')
  .option(
    '-t, --template <style>',
    `Template style (${VALID_TEMPLATES.join(', ')})`,
    'professional'
  )
  .action((opts) => {
    try {
      runPreview(opts);
    } catch (err) {
      console.error(pc.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 1;
    }
  });

program.parse(process.argv);
