/**
 * Core header management service for File Signature.
 *
 * Handles the main operations:
 * - Inserting headers in newly created files
 * - Updating headers when files are moved or renamed
 *
 * Author attribution logic:
 * - Original author: header path is updated directly
 * - Other contributors: "Updated by" entry is added to preserve attribution
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { HeaderContext } from './types';
import { isLanguageEnabled, resolveAuthor, resolveProject } from './config';
import { buildNewHeader, buildUpdatedHeader } from './templates';
import { parseExistingHeader } from './headerParser';
import { resolveVuePath, getFormattedDate, normalizeAuthor } from './utils';

/**
 * Inserts a header into a newly created file if appropriate.
 *
 * Conditions for insertion:
 * - File language is in the enabled list
 * - File is empty (no existing content)
 *
 * Also creates .signature file automatically on first use if it doesn't exist.
 */
export async function insertHeaderIfNeeded(uri: vscode.Uri): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(uri);

  if (!isLanguageEnabled(doc.languageId)) {
    return;
  }

  // Only insert into empty files to avoid corrupting existing content
  // This also prevents double-headers if file was created externally
  if (doc.getText().trim().length > 0) {
    return;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);

  // Auto-create .signature file on first use
  ensureSignatureFileExists(workspaceFolder);

  const context = buildContext(uri, doc.languageId, workspaceFolder);
  const header = buildNewHeader(context);

  await applyEdit(uri, header, 'insert');
}

/**
 * Updates the header when a file is moved or renamed.
 * Only processes files with existing headers in enabled languages.
 */
export async function updateHeaderOnMove(uri: vscode.Uri): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(uri);

  if (!isLanguageEnabled(doc.languageId)) {
    return;
  }

  await updateExistingHeader(uri);
}

/**
 * Inserts a header if none exists, or updates an existing one.
 * Returns the action taken: 'inserted', 'updated', or 'skipped'.
 */
export async function insertOrUpdateHeader(
  uri: vscode.Uri
): Promise<'inserted' | 'updated' | 'skipped'> {
  const doc = await vscode.workspace.openTextDocument(uri);

  if (!isLanguageEnabled(doc.languageId)) {
    return 'skipped';
  }

  const content = doc.getText();
  const headerInfo = parseExistingHeader(content, doc.languageId);

  if (!headerInfo) {
    // No header found, insert a new one
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
    ensureSignatureFileExists(workspaceFolder);

    const context = buildContext(uri, doc.languageId, workspaceFolder);
    const header = buildNewHeader(context);

    await applyEdit(uri, header, 'insert');
    return 'inserted';
  }

  // Header exists, update it
  await updateExistingHeader(uri);
  return 'updated';
}

/**
 * Updates an existing header with new path information.
 *
 * Author attribution rules:
 * - If current user is the original author: update path directly
 * - If current user is different: add "Updated by" entry
 *
 * This preserves the original author's credit while acknowledging
 * contributions from other team members.
 */
export async function updateExistingHeader(uri: vscode.Uri): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(uri);
  const content = doc.getText();

  const headerInfo = parseExistingHeader(content, doc.languageId);
  if (!headerInfo) {
    // No recognizable header found, nothing to update
    return;
  }

  const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
  const currentAuthor = resolveAuthor(workspaceFolder);
  const newFileName = path.basename(uri.fsPath);
  const newFilePath = resolveVuePath(uri, workspaceFolder);
  const today = getFormattedDate();

  // Determine if the current user is the original author
  // Comparison is case-insensitive for flexibility
  const isOriginalAuthor =
    normalizeAuthor(headerInfo.author) === normalizeAuthor(currentAuthor);

  let newHeader: string;

  if (isOriginalAuthor) {
    // Original author: update path directly, preserve existing "Updated by" entries
    newHeader = buildUpdatedHeader(
      doc.languageId,
      headerInfo.project,
      newFileName,
      newFilePath,
      headerInfo.author,
      headerInfo.createdDate,
      headerInfo.updatedBy
    );
  } else {
    // Different author: add or update "Updated by" entry
    const updatedBy = [...headerInfo.updatedBy];
    const existingIndex = updatedBy.findIndex(
      (entry) => normalizeAuthor(entry.author) === normalizeAuthor(currentAuthor)
    );

    if (existingIndex >= 0) {
      // Update existing entry with new date
      updatedBy[existingIndex] = { author: currentAuthor, date: today };
    } else {
      // Add new entry
      updatedBy.push({ author: currentAuthor, date: today });
    }

    newHeader = buildUpdatedHeader(
      doc.languageId,
      headerInfo.project,
      newFileName,
      newFilePath,
      headerInfo.author,
      headerInfo.createdDate,
      updatedBy
    );
  }

  // Replace the old header with the updated one
  const range = new vscode.Range(
    new vscode.Position(0, 0),
    new vscode.Position(headerInfo.endLine, 0)
  );

  await applyEdit(uri, newHeader, 'replace', range);
}

/**
 * Builds the context object needed for header generation.
 */
function buildContext(
  uri: vscode.Uri,
  languageId: string,
  workspaceFolder?: vscode.WorkspaceFolder
): HeaderContext {
  return {
    fileName: path.basename(uri.fsPath),
    filePath: resolveVuePath(uri, workspaceFolder),
    author: resolveAuthor(workspaceFolder),
    project: resolveProject(workspaceFolder),
    date: getFormattedDate(),
    languageId,
  };
}

/**
 * Applies a text edit to a file and saves it.
 */
async function applyEdit(
  uri: vscode.Uri,
  text: string,
  operation: 'insert' | 'replace',
  range?: vscode.Range
): Promise<void> {
  const edit = new vscode.WorkspaceEdit();

  if (operation === 'insert') {
    edit.insert(uri, new vscode.Position(0, 0), text);
  } else if (range) {
    edit.replace(uri, range, text);
  }

  await vscode.workspace.applyEdit(edit);

  // Save the file to persist changes
  const doc = await vscode.workspace.openTextDocument(uri);
  await doc.save();
}

/**
 * Creates .signature file automatically if it doesn't exist.
 * Pre-fills project name from package.json for convenience.
 */
function ensureSignatureFileExists(workspaceFolder?: vscode.WorkspaceFolder): void {
  if (!workspaceFolder) {
    return;
  }

  const rootPath = workspaceFolder.uri.fsPath;
  const signaturePath = path.join(rootPath, '.signature');

  if (fs.existsSync(signaturePath)) {
    return;
  }

  // Read project name from package.json if available
  let projectName = workspaceFolder.name;
  const packageJsonPath = path.join(rootPath, 'package.json');

  if (fs.existsSync(packageJsonPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      projectName = pkg.name || pkg.displayName || projectName;
    } catch {
      // Use folder name as fallback
    }
  }

  const content = [
    '# File Signature Configuration',
    '',
    `project=${projectName}`,
    'author=',
    '',
  ].join('\n');

  fs.writeFileSync(signaturePath, content, 'utf8');
}

