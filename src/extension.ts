import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
  const getConfig = () => vscode.workspace.getConfiguration('fileHeaderStamp');

  const createDisposable = vscode.workspace.onDidCreateFiles(async (event) => {
    for (const file of event.files) {
      try {
        await insertHeaderIfNeeded(file);
      } catch (err) {
        console.error('file-header-stamp error:', err);
      }
    }
  });

  context.subscriptions.push(createDisposable);

  async function insertHeaderIfNeeded(uri: vscode.Uri): Promise<void> {
    const doc = await vscode.workspace.openTextDocument(uri);
    const cfg = getConfig();

    const enabledLanguages =
      cfg.get<string[]>('enabledLanguages') || ['vue', 'javascript', 'typescript'];

    // Only act on configured languages
    if (!enabledLanguages.includes(doc.languageId)) {
      return;
    }

    // Don't touch files that already have content
    if (doc.getText().trim().length > 0) {
      return;
    }

    const userTemplate = cfg.get<string>('template');

    const signature = readSignatureForUri(uri);
    const author = resolveAuthor(cfg, signature);
    const project = resolveProjectName(uri, cfg, signature);
    const fileName = uri.path.split('/').pop() || '';
    const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

    let rawTemplate: string;

    if (userTemplate && userTemplate.trim().length > 0) {
      // Use user-provided template if set
      rawTemplate = userTemplate;
    } else {
      // Language-specific defaults, Apple/Xcode style
      if (doc.languageId === 'vue') {
        // Vue SFC: wrap Apple-style header in an HTML comment so the file remains valid
        rawTemplate =
          "<!--\\n" +
          "//  ${fileName}\\n" +
          "//  ${project}\\n" +
          "//\\n" +
          "//  Created by ${author} on ${date}.\\n" +
          "-->\\n\\n";
      } else {
        // JS/TS/etc.: plain Apple-style header with // comments
        rawTemplate =
          "//\\n" +
          "//  ${fileName}\\n" +
          "//  ${project}\\n" +
          "//\\n" +
          "//  Created by ${author} on ${date}.\\n" +
          "//\\n\\n";
      }
    }

    // Convert escaped sequences ("\n", "\t") into real ones
    const template = rawTemplate
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t');

    const header = template
      .replace(/\$\{fileName\}/g, fileName)
      .replace(/\$\{author\}/g, author)
      .replace(/\$\{date\}/g, date)
      .replace(/\$\{project\}/g, project);

    const edit = new vscode.WorkspaceEdit();
    edit.insert(uri, new vscode.Position(0, 0), header);
    await vscode.workspace.applyEdit(edit);

    await doc.save();
  }
}

export function deactivate(): void {
  // Nothing to clean up for now
}

type Signature = {
  author?: string;
  project?: string;
};

/**
 * Reads .signature from the workspace root (if any) for the given file.
 */
function readSignatureForUri(uri: vscode.Uri): Signature {
  const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
  if (!workspaceFolder) {
    return {};
  }

  const rootPath = workspaceFolder.uri.fsPath;
  const signaturePath = path.join(rootPath, '.signature');

  if (!fs.existsSync(signaturePath)) {
    return {};
  }

  try {
    const raw = fs.readFileSync(signaturePath, 'utf8');
    return parseSignature(raw);
  } catch {
    return {};
  }
}

/**
 * Parses a simple key=value signature file.
 * Recognized keys (case-insensitive):
 * - author, name  -> author
 * - project, app  -> project
 */
function parseSignature(content: string): Signature {
  const result: Signature = {};

  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim().toLowerCase();
    const value = line.slice(eqIndex + 1).trim();

    if (!value) continue;

    if (key === 'author' || key === 'name') {
      result.author = value;
    } else if (key === 'project' || key === 'app') {
      result.project = value;
    }
  }

  return result;
}

/**
 * Resolve author:
 * 1) .signature author/name
 * 2) fileHeaderStamp.author (if non-empty)
 * 3) "Your Name"
 */
function resolveAuthor(
  cfg: vscode.WorkspaceConfiguration,
  signature: Signature
): string {
  if (signature.author && signature.author.trim().length > 0) {
    return signature.author.trim();
  }

  const cfgAuthor = (cfg.get<string>('author') || '').trim();
  if (cfgAuthor.length > 0) {
    return cfgAuthor;
  }

  return 'Your Name';
}

/**
 * Resolve project name:
 * 1) .signature project/app
 * 2) fileHeaderStamp.projectName (if non-empty)
 * 3) workspace folder name
 * 4) "MyApp"
 */
function resolveProjectName(
  uri: vscode.Uri,
  cfg: vscode.WorkspaceConfiguration,
  signature: Signature
): string {
  if (signature.project && signature.project.trim().length > 0) {
    return signature.project.trim();
  }

  const cfgProject = (cfg.get<string>('projectName') || '').trim();
  if (cfgProject.length > 0) {
    return cfgProject;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
  if (workspaceFolder) {
    return workspaceFolder.name;
  }

  return 'MyApp';
}
