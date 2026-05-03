import type { ManagedFile, PendingAutomationJob, PendingDeleteJob, RetentionRule } from "../types";
import {
  clearPendingAutomationJob as clearPendingAutomationJobStorage,
  clearPendingDeleteJob as clearPendingDeleteJobStorage,
  loadPendingAutomationJob as loadPendingAutomationJobStorage,
  loadPendingDeleteJob as loadPendingDeleteJobStorage,
  savePendingAutomationJob as savePendingAutomationJobStorage,
  savePendingDeleteJob as savePendingDeleteJobStorage
} from "./storage";

export const createPendingAutomationJob = (input: {
  type: ManagedFile["type"];
  finalName: string;
  baseName: string;
  importanceLevel: number;
  description?: string;
  retentionRule: RetentionRule;
  retentionUntil: string | null;
  tabId?: number;
  creationMethod?: ManagedFile["creationMethod"];
}): PendingAutomationJob => ({
  id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  type: input.type,
  finalName: input.finalName,
  baseName: input.baseName.trim(),
  importanceLevel: input.importanceLevel,
  createdAt: new Date().toISOString(),
  retentionUntil: input.retentionUntil,
  status: "pending",
  description: input.description?.trim() || undefined,
  retentionRule: input.retentionRule,
  tabId: input.tabId,
  creationMethod: input.creationMethod
});

export const savePendingAutomationJob = savePendingAutomationJobStorage;
export const loadPendingAutomationJob = loadPendingAutomationJobStorage;
export const clearPendingAutomationJob = clearPendingAutomationJobStorage;

export const createPendingDeleteJob = (input: {
  tabId?: number;
  importanceLevel: number;
  files: Array<{ managedFileId: string; finalName: string }>;
}): PendingDeleteJob => ({
  id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  requestedAt: new Date().toISOString(),
  confirmedAt: new Date().toISOString(),
  importanceLevel: input.importanceLevel,
  status: "pending",
  currentIndex: 0,
  tabId: input.tabId,
  currentPhase: "searching",
  files: input.files.map((file) => ({
    managedFileId: file.managedFileId,
    finalName: file.finalName
  }))
});

export const savePendingDeleteJob = savePendingDeleteJobStorage;
export const loadPendingDeleteJob = loadPendingDeleteJobStorage;
export const clearPendingDeleteJob = clearPendingDeleteJobStorage;
