/**
 * Type definitions for File Signature extension.
 *
 * These types define the core data structures used throughout the extension
 * for managing file headers and configuration.
 */

/**
 * Configuration from a .signature file in the workspace root.
 * All fields are optional as the file may be partial or missing.
 */
export interface Signature {
  author?: string;
  project?: string;
}

/**
 * Represents a single "Updated by" attribution entry.
 * Used to track contributors who have modified someone else's file.
 */
export interface UpdateEntry {
  author: string;
  date: string;
}

/**
 * Parsed information from an existing file header.
 * Used when updating headers on file move/rename operations.
 */
export interface HeaderInfo {
  project: string;
  fileName: string;
  filePath: string;
  author: string;
  createdDate: string;
  updatedBy: UpdateEntry[];
  /** Line number where the header ends (exclusive, for range replacement) */
  endLine: number;
}

/**
 * Context required to generate a new header.
 * Collected from file info, config, and current date.
 */
export interface HeaderContext {
  fileName: string;
  filePath: string;
  author: string;
  project: string;
  date: string;
  languageId: string;
}

