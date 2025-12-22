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
import { insertHeaderIfNeeded, updateHeaderOnMove } from './headerService';
import { registerInitSignatureCommand, registerUpdateHeaderCommand } from './commands';

export function activate(context: vscode.ExtensionContext): void {
  /**
   * Insert headers when new files are created.
   * Only acts on empty files in configured languages (Vue, JS, TS by default).
   */
  const onFileCreate = vscode.workspace.onDidCreateFiles(async (event) => {
    for (const file of event.files) {
      try {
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
