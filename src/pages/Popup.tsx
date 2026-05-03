import { useEffect, useMemo, useState } from "react";
import { Button } from "../components/Button";
import { loadManagedFiles } from "../services/storage";
import type { ManagedFile } from "../types";
import { extensionRuntime } from "../utils/browser";
import { formatDate } from "../utils/dates";
import { fileTypeMeta, getImportanceTone } from "../utils/presentation";

export function Popup() {
  const [files, setFiles] = useState<ManagedFile[]>([]);

  useEffect(() => {
    void loadManagedFiles().then(setFiles);
  }, []);

  const recentFiles = useMemo(
    () =>
      [...files]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [files]
  );

  const latestNeedsManualRename = useMemo(
    () => recentFiles.find((file) => file.status === "needs_manual_rename"),
    [recentFiles]
  );

  return (
    <main className="w-[380px] max-h-[560px] overflow-y-auto bg-[#f4f7f5] text-surface-900 scrollbar-thin">
      <div className="bg-[radial-gradient(circle_at_top_left,rgba(34,197,94,0.16),transparent_28%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.15),transparent_26%),linear-gradient(180deg,#fafcfb_0%,#eef5f1_100%)] p-4">
        <section className="rounded-[26px] border border-white/70 bg-white/90 p-4 shadow-glow backdrop-blur">
          <header className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-900 text-xs font-bold text-white">
                DL
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-700">
                  Drive Life Manager
                </p>
                <h1 className="mt-1 text-base font-semibold text-surface-900">Open Google Drive to use the floating Create helper.</h1>
              </div>
            </div>
            <Button className="px-3 py-2 text-xs" variant="ghost" onClick={() => extensionRuntime.openOptionsPage()}>
              Settings
            </Button>
          </header>

          {latestNeedsManualRename ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">Automatic rename failed for a recent file.</p>
              <p className="mt-1">Please rename it manually to: {latestNeedsManualRename.finalName}</p>
            </div>
          ) : null}

          <section className="mt-4 rounded-2xl border border-surface-200 bg-white px-4 py-4">
            <p className="text-sm font-semibold text-surface-900">Create from Drive</p>
            <p className="mt-1 text-xs text-surface-500">
              Open `drive.google.com`, click the floating Drive Life button, then create a Doc, Sheet, Slide, or Folder with retention tracking.
            </p>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => extensionRuntime.openTab("https://drive.google.com/drive/my-drive")}>Open Google Drive</Button>
              <Button variant="secondary" onClick={() => extensionRuntime.openDashboardPage()}>
                Dashboard
              </Button>
            </div>
          </section>

          <section className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-surface-900">Recent tracked files</h2>
              <button
                type="button"
                className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-800"
                onClick={() => extensionRuntime.openDashboardPage()}
              >
                View dashboard
              </button>
            </div>

            {recentFiles.length ? (
              <div className="space-y-2">
                {recentFiles.map((file) => {
                  const meta = fileTypeMeta[file.type];
                  return (
                    <div key={file.id} className="flex items-center gap-3 rounded-2xl border border-surface-200 bg-white/80 px-3 py-2.5">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.backgroundClass} ${meta.accentClass}`}>
                        <span className="text-sm font-bold">{meta.icon}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-surface-900">{file.finalName}</p>
                        <p className="text-xs text-surface-500">
                          {file.retentionUntil ? `Retention ${formatDate(file.retentionUntil)}` : "Retention Forever"}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${getImportanceTone(file.importanceLevel)}`}>
                        {file.importanceLevel}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-surface-300 bg-white/75 px-4 py-5 text-center">
                <p className="text-sm font-semibold text-surface-800">No tracked files yet</p>
                <p className="mt-1 text-xs text-surface-500">Your latest 3 automation jobs will appear here after they finish.</p>
              </div>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}
