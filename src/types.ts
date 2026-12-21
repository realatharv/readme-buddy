export type TemplateStyle = 'minimal' | 'professional' | 'open-source' | 'developer';

export interface ScriptInfo {
  name: string;
  command: string;
}

export interface EnvVarInfo {
  key: string;
  description?: string;
}

export interface DirectoryNode {
  name: string;
  type: 'file' | 'dir';
  children?: DirectoryNode[];
}

export interface ProjectInfo {
  name: string;
  description: string;
  version?: string;
  license?: string;
  repositoryUrl?: string;
  homepage?: string;
  languages: string[];
  frameworks: string[];
  packageManagers: string[];
  dependencies: string[];
  devDependencies: string[];
  scripts: ScriptInfo[];
  envVars: EnvVarInfo[];
  configFiles: string[];
  existingDocs: string[];
  structure: DirectoryNode[];
  entryPoints: string[];
  prerequisites: string[];
  installCommands: string[];
  usageCommands: string[];
}

export interface GenerateOptions {
  dir: string;
  output: string;
  force: boolean;
  template: TemplateStyle;
  preview: boolean;
}
