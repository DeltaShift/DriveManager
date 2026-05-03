import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const root = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
    plugins: [react()],
    build: {
        outDir: "dist",
        emptyOutDir: true,
        rollupOptions: {
            input: {
                popup: resolve(root, "popup.html"),
                options: resolve(root, "options.html"),
                dashboard: resolve(root, "dashboard.html"),
                background: resolve(root, "src/background.ts"),
                renameGoogleEditor: resolve(root, "src/automation/renameGoogleEditor.ts"),
                deleteDriveFiles: resolve(root, "src/automation/deleteDriveFiles.ts"),
                driveFloatingUi: resolve(root, "src/content/driveFloatingUi.tsx")
            },
            output: {
                entryFileNames: "assets/[name].js",
                chunkFileNames: "assets/[name].js",
                assetFileNames: "assets/[name][extname]"
            }
        }
    }
});
