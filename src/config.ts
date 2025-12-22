/**
 * Configuration management for File Signature.
 *
 * Configuration sources (in priority order):
 * 1. .signature file in workspace root
 * 2. VS Code settings (fileHeaderStamp.*)
 * 3. package.json name field
 * 4. Workspace folder name
 * 5. Hardcoded defaults
 *
 * This priority chain ensures project-specific settings override global ones,
 * while still providing sensible defaults for quick setup.
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { Signature } from './types';

const CONFIG_NAMESPACE = 'fileHeaderStamp';
const DEFAULT_AUTHOR = 'Your Name';
const DEFAULT_PROJECT = 'MyApp';
const DEFAULT_LANGUAGES = ['vue', 'javascript', 'typescript'];

/**
 * Retrieves the current extension configuration from VS Code settings.
 */
export function getSettings(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(CONFIG_NAMESPACE);
}

/**
 * Returns the list of language IDs where headers will be managed.
 * Configurable via settings to support additional file types.
 */
export function getEnabledLanguages(): string[] {
  return getSettings().get<string[]>('enabledLanguages') ?? DEFAULT_LANGUAGES;
}

/**
 * Checks if the given language ID is enabled for header management.
 */
export function isLanguageEnabled(languageId: string): boolean {
  return getEnabledLanguages().includes(languageId);
}

/**
 * Returns the user's custom template if configured, otherwise undefined.
 * When undefined, the extension uses language-specific default templates.
 */
export function getCustomTemplate(): string | undefined {
  const template = getSettings().get<string>('template')?.trim();
  return template && template.length > 0 ? template : undefined;
}

/**
 * Resolves the author name using the priority chain.
 * Falls back gracefully when sources are unavailable.
 */
export function resolveAuthor(workspaceFolder?: vscode.WorkspaceFolder): string {
  const signature = readSignature(workspaceFolder);
  const settings = getSettings();

  return (
    signature.author?.trim() ||
    settings.get<string>('author')?.trim() ||
    DEFAULT_AUTHOR
  );
}

/**
 * Resolves project name, attempting to read from package.json
 * for accuracy in monorepo setups where folder name may differ.
 */
export function resolveProject(workspaceFolder?: vscode.WorkspaceFolder): string {
  const signature = readSignature(workspaceFolder);
  const settings = getSettings();

  if (signature.project?.trim()) {
    return signature.project.trim();
  }

  const configuredProject = settings.get<string>('projectName')?.trim();
  if (configuredProject) {
    return configuredProject;
  }

  if (workspaceFolder) {
    const packageName = readPackageJsonName(workspaceFolder);
    if (packageName) {
      return packageName;
    }
    return workspaceFolder.name;
  }

  return DEFAULT_PROJECT;
}

/**
 * Reads and parses the .signature file from the workspace root.
 * Returns an empty object if the file doesn't exist or can't be read.
 */
export function readSignature(workspaceFolder?: vscode.WorkspaceFolder): Signature {
  if (!workspaceFolder) {
    return {};
  }

  const signaturePath = path.join(workspaceFolder.uri.fsPath, '.signature');

  if (!fs.existsSync(signaturePath)) {
    return {};
  }

  try {
    const content = fs.readFileSync(signaturePath, 'utf8');
    return parseSignature(content);
  } catch {
    return {};
  }
}

/**
 * Parses .signature file format (key=value pairs).
 * Supports # and // comments for flexibility.
 *
 * Recognized keys (case-insensitive):
 * - author, name → author field
 * - project, app → project field
 */
function parseSignature(content: string): Signature {
  const result: Signature = {};

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim().toLowerCase();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (!value) {
      continue;
    }

    // Support common aliases for user convenience
    if (key === 'author' || key === 'name') {
      result.author = value;
    } else if (key === 'project' || key === 'app') {
      result.project = value;
    }
  }

  return result;
}

/**
 * Reads the project name from package.json if present.
 * Returns null if the file doesn't exist or can't be parsed.
 */
function readPackageJsonName(workspaceFolder: vscode.WorkspaceFolder): string | null {
  const packagePath = path.join(workspaceFolder.uri.fsPath, 'package.json');

  if (!fs.existsSync(packagePath)) {
    return null;
  }

  try {
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    return pkg.name || null;
  } catch {
    return null;
  }
}

