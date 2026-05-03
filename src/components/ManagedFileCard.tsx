import { getImportanceLabel } from "../services/retention";
import type { ManagedFile } from "../types";
import { describeRetentionRule, formatDate, formatRelativeDate } from "../utils/dates";
import { fileTypeMeta, getImportanceTone, getStatusTone } from "../utils/presentation";
import { Button } from "./Button";
import { Card } from "./Card";

interface ManagedFileCardProps {
  file: ManagedFile;
  compact?: boolean;
  onEditImportance?: (file: ManagedFile) => void;
  onMarkReviewed?: (file: ManagedFile) => void;
  onOpenGoogleSearch?: (file: ManagedFile) => void;
  onMarkRenameDone?: (file: ManagedFile) => void;
  onDeleteFromGoogleDrive?: (file: ManagedFile) => void;
  onDelete?: (file: ManagedFile) => void;
}

export function ManagedFileCard({
  file,
  compact = false,
  onDelete,
  onDeleteFromGoogleDrive,
  onEditImportance,
  onMarkReviewed,
  onMarkRenameDone,
  onOpenGoogleSearch
}: ManagedFileCardProps) {
  const meta = fileTypeMeta[file.type];

  return (
    <Card className={compact ? "p-4" : "p-5"}>
      <div className="flex items-start gap-4">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${meta.backgroundClass} ${meta.accentClass}`}>
          <span className="text-base font-bold">{meta.icon}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-surface-900">{file.finalName}</h3>
              <p className="mt-1 text-sm text-surface-500">{meta.label}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${getImportanceTone(file.importanceLevel)}`}>
                {file.importanceLevel} · {getImportanceLabel(file.importanceLevel)}
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${getStatusTone(file.status)}`}>
                {file.status}
              </span>
            </div>
          </div>

          <div className={`mt-4 grid gap-3 text-sm text-surface-600 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Created</p>
              <p className="mt-1">{formatDate(file.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Retention</p>
              <p className="mt-1">{file.retentionUntil ? formatDate(file.retentionUntil) : "Forever"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Filename</p>
              <p className="mt-1 truncate">{file.finalName}</p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-surface-200 bg-white/70 px-3 py-2 text-xs text-surface-500">
            Frontend-created record. Drive file ID not verified yet. Automation status: {file.automationStatus}.
            {file.lastDeletionAttempt ? ` Last deletion attempt: ${formatDate(file.lastDeletionAttempt)}.` : ""}
          </div>

          {!compact ? (
            <div className="mt-3 rounded-2xl bg-surface-50 px-3 py-2 text-xs text-surface-500">
              {describeRetentionRule(file.retentionRule)}.{" "}
              {file.retentionUntil ? formatRelativeDate(file.retentionUntil) : "Permanent files are never scheduled for deletion."}
            </div>
          ) : null}

          {file.description ? <p className="mt-3 text-sm text-surface-500">{file.description}</p> : null}

          {!compact && (onEditImportance || onMarkReviewed || onOpenGoogleSearch || onMarkRenameDone || onDeleteFromGoogleDrive || onDelete) ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {onOpenGoogleSearch ? (
                <Button variant="secondary" onClick={() => onOpenGoogleSearch(file)}>
                  Open Google search
                </Button>
              ) : null}
              {onEditImportance ? (
                <Button variant="secondary" onClick={() => onEditImportance(file)}>
                  Edit importance
                </Button>
              ) : null}
              {onMarkRenameDone && file.status === "needs_manual_rename" ? (
                <Button variant="ghost" onClick={() => onMarkRenameDone(file)}>
                  Rename manually done
                </Button>
              ) : null}
              {onMarkReviewed ? (
                <Button variant="ghost" onClick={() => onMarkReviewed(file)}>
                  Mark as reviewed
                </Button>
              ) : null}
              {onDeleteFromGoogleDrive ? (
                <Button variant="danger" onClick={() => onDeleteFromGoogleDrive(file)} disabled={file.status === "trashed"}>
                  Delete from Google Drive
                </Button>
              ) : null}
              {onDelete ? (
                <Button variant="danger" onClick={() => onDelete(file)}>
                  Delete local record
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
