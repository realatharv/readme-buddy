import type { ProjectInfo, TemplateStyle } from '../types.js';
import { renderDirectoryTree } from '../utils/fs.js';

function renderBadges(info: ProjectInfo): string {
  const badges: string[] = [];
  if (info.license) {
    badges.push(
      `![License](https://img.shields.io/badge/license-${encodeURIComponent(info.license)}-blue.svg)`
    );
  }
  if (info.languages.length > 0) {
    badges.push(
      `![Language](https://img.shields.io/badge/language-${encodeURIComponent(info.languages[0])}-brightgreen.svg)`
    );
  }
  if (info.version) {
    badges.push(
      `![Version](https://img.shields.io/badge/version-${encodeURIComponent(info.version)}-orange.svg)`
    );
  }
  return badges.join(' ');
}

function renderTechStack(info: ProjectInfo): string {
  const lines: string[] = [];
  if (info.languages.length > 0) {
    lines.push(`- **Languages:** ${info.languages.join(', ')}`);
  }
  if (info.frameworks.length > 0) {
    lines.push(`- **Frameworks & Libraries:** ${info.frameworks.join(', ')}`);
  }
  if (info.packageManagers.length > 0) {
    lines.push(`- **Package Manager:** ${info.packageManagers.join(', ')}`);
  }
  return lines.join('\n');
}

function renderPrerequisites(info: ProjectInfo): string {
  if (info.prerequisites.length === 0) return '';
  return info.prerequisites.map((p) => `- ${p}`).join('\n');
}

function renderInstallation(info: ProjectInfo): string {
  const steps: string[] = [];
  if (info.repositoryUrl) {
    steps.push(`git clone ${info.repositoryUrl}.git`);
    steps.push(`cd ${info.name}`);
  }
  for (const cmd of info.installCommands) {
    steps.push(cmd);
  }
  if (steps.length === 0) return '';
  return `\`\`\`bash\n${steps.join('\n')}\n\`\`\``;
}

function renderUsage(info: ProjectInfo): string {
  if (info.usageCommands.length === 0) return '';
  return `\`\`\`bash\n${info.usageCommands.join('\n')}\n\`\`\``;
}

function renderScripts(info: ProjectInfo): string {
  if (info.scripts.length === 0) return '';
  const rows = info.scripts.map((s) => `| \`${s.name}\` | \`${s.command}\` |`);
  return ['| Script | Command |', '| --- | --- |', ...rows].join('\n');
}

function renderEnvVars(info: ProjectInfo): string {
  if (info.envVars.length === 0) return '';
  const rows = info.envVars.map((v) => {
    const desc = v.description ? v.description : 'Required environment variable';
    return `| \`${v.key}\` | ${desc} |`;
  });
  return [
    'Create a `.env` file based on `.env.example` (never commit real secrets):',
    '',
    '| Variable | Description |',
    '| --- | --- |',
    ...rows,
  ].join('\n');
}

function renderStructure(info: ProjectInfo): string {
  if (info.structure.length === 0) return '';
  const tree = renderDirectoryTree(info.structure);
  if (!tree) return '';
  return `\`\`\`text\n${info.name}/\n${tree}\n\`\`\``;
}

function renderConfiguration(info: ProjectInfo): string {
  if (info.configFiles.length === 0) return '';
  return info.configFiles.map((f) => `- \`${f}\``).join('\n');
}

/**
 * Generates a Markdown README string for the given ProjectInfo and TemplateStyle.
 */
export function generateReadme(info: ProjectInfo, style: TemplateStyle = 'professional'): string {
  const sections: string[] = [];

  // Title & Description
  sections.push(`# ${info.name}`);

  if (style !== 'minimal') {
    const badges = renderBadges(info);
    if (badges) sections.push(badges);
  }

  if (info.description) {
    sections.push(info.description);
  }

  // Tech Stack
  const techStack = renderTechStack(info);
  if (techStack && style !== 'minimal') {
    sections.push(`## Tech Stack\n\n${techStack}`);
  }

  // Prerequisites
  const prereqs = renderPrerequisites(info);
  if (prereqs && (style === 'professional' || style === 'open-source' || style === 'developer')) {
    sections.push(`## Prerequisites\n\n${prereqs}`);
  }

  // Installation
  const install = renderInstallation(info);
  if (install) {
    sections.push(`## Installation\n\n${install}`);
  }

  // Configuration & Environment Variables
  const envVars = renderEnvVars(info);
  if (envVars) {
    sections.push(`## Environment Variables\n\n${envVars}`);
  }

  const config = renderConfiguration(info);
  if (config && style === 'developer') {
    sections.push(`## Configuration Files\n\n${config}`);
  }

  // Usage
  const usage = renderUsage(info);
  if (usage) {
    sections.push(`## Usage\n\n${usage}`);
  }

  // Available Scripts
  const scripts = renderScripts(info);
  if (scripts && style !== 'minimal') {
    sections.push(`## Available Scripts\n\n${scripts}`);
  }

  // Project Structure
  const structure = renderStructure(info);
  if (structure && (style === 'developer' || style === 'open-source')) {
    sections.push(`## Project Structure\n\n${structure}`);
  }

  // Contributing (for open-source & professional)
  if (style === 'open-source' || style === 'professional') {
    const contribNote = info.existingDocs.includes('CONTRIBUTING.md')
      ? 'Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a pull request.'
      : 'Contributions, issues, and feature requests are welcome! Feel free to open an issue or submit a pull request.';
    sections.push(`## Contributing\n\n${contribNote}`);
  }

  // License
  if (info.license) {
    const licenseText = info.existingDocs.includes('LICENSE')
      ? `This project is licensed under the **${info.license}** License. See [LICENSE](LICENSE) for details.`
      : `This project is licensed under the **${info.license}** License.`;
    sections.push(`## License\n\n${licenseText}`);
  }

  return sections.join('\n\n') + '\n';
}
