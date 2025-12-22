/**
 * Command handlers for File Signature.
 *
 * These commands are registered in package.json and available
 * via the Command Palette (Cmd/Ctrl+Shift+P).
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { updateExistingHeader, insertOrUpdateHeader } from './headerService';

/**
 * Command: Initialize .signature File
 *
 * Creates a .signature configuration file in the workspace root
 * with the project name pre-filled from package.json.
 */
export function registerInitSignatureCommand(): vscode.Disposable {
  return vscode.commands.registerCommand(
    'fileHeaderStamp.initSignature',
    async () => {
      const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

      if (!workspaceFolder) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
      }

      const rootPath = workspaceFolder.uri.fsPath;
      const signaturePath = path.join(rootPath, '.signature');

      // Confirm before overwriting existing file
      if (fs.existsSync(signaturePath)) {
        const choice = await vscode.window.showWarningMessage(
          '.signature file already exists. Overwrite?',
          'Yes',
          'No'
        );

        if (choice !== 'Yes') {
          return;
        }
      }

      const projectName = readProjectName(rootPath, workspaceFolder.name);
      const content = buildSignatureFileContent(projectName);

      fs.writeFileSync(signaturePath, content, 'utf8');

      // Open the file for user to fill in their name
      const doc = await vscode.workspace.openTextDocument(signaturePath);
      await vscode.window.showTextDocument(doc);

      vscode.window.showInformationMessage(
        '.signature file created! Please fill in your author name.'
      );
    }
  );
}

/**
 * Command: Update Header in Current File
 *
 * Manually triggers a header update on the active file.
 * If no header exists, inserts a new one.
 * Useful for updating headers after moving files outside VS Code
 * or for refreshing metadata.
 */
export function registerUpdateHeaderCommand(): vscode.Disposable {
  return vscode.commands.registerCommand(
    'fileHeaderStamp.updateCurrentFile',
    async () => {
      const editor = vscode.window.activeTextEditor;

      if (!editor) {
        vscode.window.showErrorMessage('No active file');
        return;
      }

      try {
        const result = await insertOrUpdateHeader(editor.document.uri);
        if (result === 'inserted') {
          vscode.window.showInformationMessage('Header inserted!');
        } else if (result === 'updated') {
          vscode.window.showInformationMessage('Header updated!');
        } else {
          vscode.window.showWarningMessage('File type not supported for headers');
        }
      } catch (error) {
        console.error('file-header-stamp update error:', error);
        vscode.window.showErrorMessage('Failed to update header');
      }
    }
  );
}

/**
 * Attempts to read the project name from package.json.
 * Falls back to workspace folder name if unavailable.
 */
function readProjectName(rootPath: string, fallback: string): string {
  const packageJsonPath = path.join(rootPath, 'package.json');

  if (!fs.existsSync(packageJsonPath)) {
    return fallback;
  }

  try {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    return pkg.name || pkg.displayName || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Generates the content for a new .signature file.
 */
function buildSignatureFileContent(projectName: string): string {
  const lines = [
    '# File Signature Configuration',
    '# Used by the File Signature extension',
    '',
    `project=${projectName}`,
    'author=',
    '',
  ];

  return lines.join('\n');
}

