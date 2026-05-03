import type { DeletionLog, PendingDeleteJob } from "../types";
import { loadDeletionLogs, saveDeletionLogs } from "./storage";

export const appendDeletionLog = async (log: DeletionLog): Promise<void> => {
  const existing = await loadDeletionLogs();
  await saveDeletionLogs([log, ...existing]);
};

export const createDeletionLogFromJob = (job: PendingDeleteJob): DeletionLog => ({
  id: job.id,
  requestedAt: job.requestedAt,
  confirmedAt: job.confirmedAt,
  importanceLevel: job.importanceLevel,
  files: job.files.map((file) => ({
    managedFileId: file.managedFileId,
    finalName: file.finalName,
    result: file.result ?? "skipped",
    error: file.error
  }))
});
