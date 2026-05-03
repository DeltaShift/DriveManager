import { useEffect, useMemo, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ImportanceSlider } from "../components/ImportanceSlider";
import { ManagedFileCard } from "../components/ManagedFileCard";
import { Modal } from "../components/Modal";
import { useToast } from "../components/ToastProvider";
import { startFrontendDeleteFlow } from "../services/frontendFlows";
import { getDefaultRetentionRules, getExpiringSoonFiles, updateFileImportance } from "../services/retention";
import { loadManagedFiles, loadRetentionRules, saveManagedFiles } from "../services/storage";
import type { FilterKey, ManagedFile, RetentionRule, SortKey } from "../types";
import { extensionRuntime } from "../utils/browser";

const filters: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "temporary", label: "Temporary" },
  { key: "important", label: "Important" },
  { key: "permanent", label: "Permanent" },
  { key: "expiring", label: "Expiring soon" }
];

export function Dashboard() {
  const { pushToast } = useToast();
  const [files, setFiles] = useState<ManagedFile[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("createdAt");
  const [selectedFile, setSelectedFile] = useState<ManagedFile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedFile | null>(null);
  const [nextImportance, setNextImportance] = useState(5);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [rules, setRules] = useState<RetentionRule[]>(getDefaultRetentionRules());

  useEffect(() => {
    void Promise.all([loadManagedFiles(), loadRetentionRules()]).then(([loadedFiles, loadedRules]) => {
      setFiles(loadedFiles);
      setRules(loadedRules);
    });
  }, []);

  const expiringIds = useMemo(() => new Set(getExpiringSoonFiles(files).map((file) => file.id)), [files]);

  const filteredFiles = useMemo(() => {
    const nextFiles = files.filter((file) => {
      if (filter === "temporary") {
        return file.importanceLevel <= 2;
      }
      if (filter === "important") {
        return file.importanceLevel >= 7 && file.importanceLevel <= 9;
      }
      if (filter === "permanent") {
        return file.importanceLevel === 10 || file.retentionUntil === null;
      }
      if (filter === "expiring") {
        return expiringIds.has(file.id);
      }
      return true;
    });

    return nextFiles.sort((left, right) => {
      if (sort === "importanceLevel") {
        return right.importanceLevel - left.importanceLevel;
      }
      if (sort === "retentionUntil") {
        return (left.retentionUntil ? new Date(left.retentionUntil).getTime() : Number.MAX_SAFE_INTEGER) -
          (right.retentionUntil ? new Date(right.retentionUntil).getTime() : Number.MAX_SAFE_INTEGER);
      }
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
  }, [expiringIds, files, filter, sort]);

  const openEditImportance = (file: ManagedFile) => {
    setSelectedFile(file);
    setNextImportance(file.importanceLevel);
  };

  const saveImportance = async () => {
    if (!selectedFile) {
      return;
    }

    const nextFiles = updateFileImportance(selectedFile.id, nextImportance, files, rules);
    setFiles(nextFiles);
    await saveManagedFiles(nextFiles);
    setSelectedFile(null);
    pushToast("Importance updated.");
  };

  const markReviewed = async (file: ManagedFile) => {
    const nextFiles = files.map((item) => (item.id === file.id ? { ...item, status: "reviewed" as const } : item));
    setFiles(nextFiles);
    await saveManagedFiles(nextFiles);
    pushToast("File marked as reviewed.");
  };

  const openGoogleSearch = async (file: ManagedFile) => {
    await extensionRuntime.openTab(`https://drive.google.com/drive/search?q=${encodeURIComponent(file.finalName)}`);
  };

  const markRenameDone = async (file: ManagedFile) => {
    const nextFiles = files.map((item) =>
      item.id === file.id
        ? {
            ...item,
            status: "active" as const,
            automationStatus: "done" as const
          }
        : item
    );
    setFiles(nextFiles);
    await saveManagedFiles(nextFiles);
    pushToast("Marked as renamed manually.");
  };

  const confirmDeleteFromGoogleDrive = async () => {
    if (!deleteTarget) {
      return;
    }

    if (deleteConfirmation !== "DELETE") {
      pushToast("Type DELETE to confirm Drive deletion.", "error");
      return;
    }

    await startFrontendDeleteFlow(deleteTarget);
    setDeleteTarget(null);
    setDeleteConfirmation("");
    pushToast("Google Drive search opened. Automation will attempt to move the exact file to Trash.", "info");
  };

  const deleteRecord = async (file: ManagedFile) => {
    const nextFiles = files.filter((item) => item.id !== file.id);
    setFiles(nextFiles);
    await saveManagedFiles(nextFiles);
    pushToast("Local record deleted.", "info");
  };

  return (
    <main className="min-h-screen bg-hero-soft px-4 py-8 text-surface-900 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-[2rem] border border-white/70 bg-white/85 p-6 shadow-glow backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Dashboard</p>
              <h1 className="mt-2 text-3xl font-semibold">Frontend-created records</h1>
              <p className="mt-3 max-w-2xl text-sm text-surface-600">
                Browse locally tracked records created from Google's frontend, adjust importance, and manage retention timing without deleting anything in Drive.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="rounded-2xl border border-surface-200 bg-white px-4 py-3 text-sm text-surface-600">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-surface-400">Filter</span>
                <select
                  className="w-full bg-transparent font-medium text-surface-900 focus:outline-none"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value as FilterKey)}
                >
                  {filters.map((entry) => (
                    <option key={entry.key} value={entry.key}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="rounded-2xl border border-surface-200 bg-white px-4 py-3 text-sm text-surface-600">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-surface-400">Sort by</span>
                <select
                  className="w-full bg-transparent font-medium text-surface-900 focus:outline-none"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                >
                  <option value="createdAt">Created date</option>
                  <option value="importanceLevel">Importance</option>
                  <option value="retentionUntil">Retention date</option>
                </select>
              </label>
            </div>
          </div>
        </header>

        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <p className="text-xs uppercase tracking-[0.18em] text-surface-400">All files</p>
            <p className="mt-2 text-3xl font-semibold">{files.length}</p>
          </Card>
          <Card>
            <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Temporary</p>
            <p className="mt-2 text-3xl font-semibold">{files.filter((file) => file.importanceLevel <= 2).length}</p>
          </Card>
          <Card>
            <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Important</p>
            <p className="mt-2 text-3xl font-semibold">{files.filter((file) => file.importanceLevel >= 7).length}</p>
          </Card>
          <Card className="bg-surface-900 text-white">
            <p className="text-xs uppercase tracking-[0.18em] text-surface-300">Expiring soon</p>
            <p className="mt-2 text-3xl font-semibold">{expiringIds.size}</p>
          </Card>
        </div>

        <Card className="border-amber-200 bg-amber-50">
          <p className="text-sm font-semibold text-amber-900">Deletion is manual, confirmed, and trash-only.</p>
          <p className="mt-2 text-sm text-amber-800">
            The extension only acts after you confirm a delete flow, searches for exact unique matches, and moves files to Trash instead of permanently deleting them.
          </p>
        </Card>

        <Card className="border-sky-200 bg-sky-50">
          <p className="text-sm font-semibold text-sky-900">Drive file ID not verified yet</p>
          <p className="mt-2 text-sm text-sky-800">
            These records track the intended file locally after opening Google&apos;s creation page. Exact Drive file linking is not implemented yet.
          </p>
        </Card>

        {filteredFiles.length ? (
          <section className="space-y-4">
            {filteredFiles.map((file) => (
              <ManagedFileCard
                key={file.id}
                file={file}
                onDelete={deleteRecord}
                onDeleteFromGoogleDrive={setDeleteTarget}
                onEditImportance={openEditImportance}
                onMarkRenameDone={markRenameDone}
                onMarkReviewed={markReviewed}
                onOpenGoogleSearch={openGoogleSearch}
              />
            ))}
          </section>
        ) : (
          <Card className="text-center">
            <p className="text-lg font-semibold text-surface-900">No records match this view</p>
            <p className="mt-2 text-sm text-surface-500">Try a different filter or create files from the popup first.</p>
          </Card>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedFile)}
        title="Edit importance"
        description="Update the importance score and refresh the retention schedule for this tracked record."
        onClose={() => setSelectedFile(null)}
      >
        <div className="space-y-5">
          <ImportanceSlider value={nextImportance} onChange={setNextImportance} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSelectedFile(null)}>
              Cancel
            </Button>
            <Button onClick={() => void saveImportance()}>Save importance</Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        title="Delete from Google Drive"
        description="This will search Google Drive and attempt to move one exact matching tracked file to Trash."
        onClose={() => {
          setDeleteTarget(null);
          setDeleteConfirmation("");
        }}
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-semibold">{deleteTarget.finalName}</p>
              <p className="mt-2">Importance {deleteTarget.importanceLevel}</p>
              <p className="mt-1">
                Retention date: {deleteTarget.retentionUntil ? new Date(deleteTarget.retentionUntil).toLocaleDateString() : "Forever"}
              </p>
              <p className="mt-2">
                Warning: This will search Google Drive and attempt to move one exact matching tracked file to Trash.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700" htmlFor="delete-confirmation">
                Type DELETE to confirm
              </label>
              <input
                id="delete-confirmation"
                className="w-full rounded-2xl border border-surface-200 px-4 py-3 text-sm focus:border-surface-400 focus:outline-none"
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
              />
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Deletion safety</p>
              <p className="mt-2">
                The extension will stop if multiple exact matches are found or if it cannot safely identify one exact result.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmation("");
                }}
              >
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void confirmDeleteFromGoogleDrive()}>
                Delete from Google Drive
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </main>
  );
}
