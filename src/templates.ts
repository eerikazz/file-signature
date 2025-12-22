/**
 * Header templates for File Signature.
 *
 * Templates are defined as line arrays for clarity and maintainability.
 * This approach makes the structure explicit and avoids string manipulation hacks.
 *
 * Placeholder format: ${variableName}
 * Supported placeholders: project, fileName, filePath, author, date
 */

import { HeaderContext, UpdateEntry } from './types';
import { getCustomTemplate } from './config';

/**
 * Core header structure used for both new and updated headers.
 * The format follows Apple/Xcode style with project context.
 */
const HEADER_LINES = [
  '//',
  '//  ${project}',
  '//',
  '//  ${fileName}',
  '//  ${filePath}',
  '//',
  '//  Created by ${author} on ${date}.',
];

/**
 * Generates a complete header for a new file.
 * Handles language-specific wrapping (Vue SFCs need HTML comments).
 */
export function buildNewHeader(context: HeaderContext): string {
  const customTemplate = getCustomTemplate();

  if (customTemplate) {
    return renderCustomTemplate(customTemplate, context);
  }

  return buildDefaultHeader(context);
}

/**
 * Generates a header for an updated file (after move/rename).
 * Preserves original author and date, optionally adds "Updated by" entries.
 */
export function buildUpdatedHeader(
  languageId: string,
  project: string,
  fileName: string,
  filePath: string,
  author: string,
  createdDate: string,
  updatedBy: UpdateEntry[] = []
): string {
  const lines: string[] = [];

  // Vue SFCs require HTML comment wrapper for valid syntax
  if (languageId === 'vue') {
    lines.push('<!--');
  }

  lines.push('//', `//  ${project}`, '//');
  lines.push(`//  ${fileName}`, `//  ${filePath}`, '//');
  lines.push(`//  Created by ${author} on ${createdDate}.`);

  // Attribution entries for contributors who aren't the original author
  for (const entry of updatedBy) {
    lines.push(`//  Updated by ${entry.author} on ${entry.date}.`);
  }

  lines.push('//');

  if (languageId === 'vue') {
    lines.push('-->');
  }

  // Trailing newline for clean file structure
  lines.push('');

  return lines.join('\n');
}

/**
 * Builds the default header using the standard template.
 * Wraps in HTML comments for Vue SFCs to maintain valid syntax.
 */
function buildDefaultHeader(context: HeaderContext): string {
  const lines: string[] = [];

  if (context.languageId === 'vue') {
    lines.push('<!--');
  }

  // Interpolate placeholders in each template line
  for (const templateLine of HEADER_LINES) {
    lines.push(interpolate(templateLine, context));
  }

  lines.push('//');

  if (context.languageId === 'vue') {
    lines.push('-->');
  }

  // Double newline after header for visual separation from code
  lines.push('', '');

  return lines.join('\n');
}

/**
 * Renders a user-provided custom template.
 * Handles escape sequences (\n, \t) and placeholder substitution.
 */
function renderCustomTemplate(template: string, context: HeaderContext): string {
  // Convert escaped sequences to actual characters
  const processed = template
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t');

  return interpolate(processed, context);
}

/**
 * Replaces ${placeholder} tokens with actual values from context.
 */
function interpolate(text: string, context: HeaderContext): string {
  return text
    .replace(/\$\{fileName\}/g, context.fileName)
    .replace(/\$\{filePath\}/g, context.filePath)
    .replace(/\$\{author\}/g, context.author)
    .replace(/\$\{date\}/g, context.date)
    .replace(/\$\{project\}/g, context.project);
}

