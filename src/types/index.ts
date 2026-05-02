export type FileType = "doc" | "sheet" | "slide" | "folder";

export type RetentionUnit = "days" | "weeks" | "months" | "years" | "forever";

export type RetentionAction = "delete" | "review" | "archive" | "keep";

export interface RetentionRule {
  level: number;
  label: string;
  value: number | null;
  unit: RetentionUnit;
  action: RetentionAction;
}

export interface ManagedFile {
  id: string;
  name: string;
  type: FileType;
  description?: string;
  importanceLevel: number;
  createdAt: string;
  retentionUntil: string | null;
  retentionRule: RetentionRule;
  status: "active" | "reviewed" | "expired" | "archived";
  driveFileId: string | null;
}

export interface CreateManagedFileInput {
  name: string;
  type: FileType;
  description?: string;
  importanceLevel: number;
  createdAt?: string;
}

export interface MockDriveResult {
  id: string;
  name: string;
  type: FileType;
  webViewLink: string | null;
}

export interface StorageShape {
  retentionRules: RetentionRule[];
  managedFiles: ManagedFile[];
}

export type FilterKey = "all" | "temporary" | "important" | "permanent" | "expiring";

export type SortKey = "createdAt" | "importanceLevel" | "retentionUntil";
