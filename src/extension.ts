/**
 * File Signature Extension
 *
 * Automatically manages file header comments with author attribution.
 * Headers are inserted when files are created and updated when files move.
 *
 * Features:
 * - Auto-insert headers on file creation
 * - Auto-update paths when files are moved/renamed
 * - Author attribution with "Updated by" tracking
 * - Vue.js @ alias path format support
 * - Configurable via .signature file or VS Code settings
 *
 * @see https://github.com/eerikazz/file-signature
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { insertHeaderIfNeeded, updateHeaderOnMove } from './headerService';
import { registerInitSignatureCommand, registerUpdateHeaderCommand } from './commands';

export function activate(context: vscode.ExtensionContext): void {
  /**
   * Insert headers when new files are created.
   * Only acts on empty files in configured languages (Vue, JS, TS by default).
   * Also inserts template content when .signature file is created.
   */
  const onFileCreate = vscode.workspace.onDidCreateFiles(async (event) => {
    for (const file of event.files) {
      try {
        // Handle .signature file creation
        if (path.basename(file.fsPath) === '.signature') {
          await insertSignatureTemplate(file);
          continue;
        }

        await insertHeaderIfNeeded(file);
      } catch (error) {
        console.error('file-header-stamp create error:', error);
      }
    }
  });

  /**
   * Update file paths in headers when files are moved or renamed.
   * Respects authorship: original author's path is updated directly,
   * while other contributors get an "Updated by" attribution.
   */
  const onFileRename = vscode.workspace.onDidRenameFiles(async (event) => {
    for (const { newUri } of event.files) {
      try {
        await updateHeaderOnMove(newUri);
      } catch (error) {
        console.error('file-header-stamp rename error:', error);
      }
    }
  });

  // Register all disposables
  context.subscriptions.push(
    onFileCreate,
    onFileRename,
    registerInitSignatureCommand(),
    registerUpdateHeaderCommand()
  );
}

export function deactivate(): void {
  // No cleanup required
}

/**
 * Inserts the signature template into a newly created .signature file.
 */
async function insertSignatureTemplate(uri: vscode.Uri): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(uri);

  // Only insert if the file is empty
  if (doc.getText().trim().length > 0) {
    return;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
  const rootPath = workspaceFolder?.uri.fsPath;

  // Determine project name
  let projectName = workspaceFolder?.name || 'my-project';

  if (rootPath) {
    const packageJsonPath = path.join(rootPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        projectName = pkg.name || pkg.displayName || projectName;
      } catch {
        // Use default project name
      }
    }
  }

  const content = [
    '# File Signature Configuration',
    '# Used by the File Signature extension',
    '',
    `project=${projectName}`,
    'author=',
    '',
  ].join('\n');

  const edit = new vscode.WorkspaceEdit();
  edit.insert(uri, new vscode.Position(0, 0), content);
  await vscode.workspace.applyEdit(edit);

  // Open the file for user to fill in their name
  await vscode.window.showTextDocument(doc);
}
