/**
 * Utility functions for File Signature.
 *
 * Contains path manipulation and other helper functions
 * used across the extension.
 */

import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Resolves a file path to Vue.js @ alias format.
 *
 * In Vue.js projects, the @ alias typically points to the src/ directory.
 * This converts absolute paths to the conventional @/... format for
 * better readability in headers.
 *
 * @example
 * // Given: /project/src/components/Button.vue
 * // Returns: @/components/Button.vue
 */
export function resolveVuePath(
  uri: vscode.Uri,
  workspaceFolder?: vscode.WorkspaceFolder
): string {
  if (!workspaceFolder) {
    // No workspace context, return just the filename
    return path.basename(uri.fsPath);
  }

  const rootPath = workspaceFolder.uri.fsPath;
  let relativePath = path.relative(rootPath, uri.fsPath);

  // Convert src/ prefix to @/ for Vue.js convention
  if (relativePath.startsWith('src/') || relativePath.startsWith('src\\')) {
    relativePath = '@' + relativePath.slice(3);
  }

  // Normalize to forward slashes for cross-platform consistency
  return relativePath.replace(/\\/g, '/');
}

/**
 * Returns today's date in ISO format (YYYY-MM-DD).
 * Used for consistent date formatting in headers.
 */
export function getFormattedDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Normalizes an author name for comparison.
 * Case-insensitive to handle variations like "John Smith" vs "john smith"
 * that might occur across different .signature files.
 */
export function normalizeAuthor(author: string): string {
  return author.toLowerCase().trim();
}

