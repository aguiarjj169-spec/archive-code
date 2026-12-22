import { app, ipcMain } from "electron";

// Atualizador neutro do Archive Code: nenhuma chamada de rede, nenhum instalador baixado.
const versionPattern = /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/;

export function newerVersion(candidate, current) {
  if (!versionPattern.test(candidate) || !versionPattern.test(current)) return false;
  const currentParts = current.split(".").map(Number);
  for (const [index, part] of candidate.split(".").map(Number).entries()) {
    if (part !== currentParts[index]) return part > currentParts[index];
  }
  return false;
}

export function registerArchiveUpdates() {
  ipcMain.handle("archive:app-version", () => app.getVersion());
  ipcMain.handle("archive:update-status", () => ({ ready: false, disabled: true }));
  ipcMain.handle("archive:update-check-install", async () => ({
    ok: true,
    disabled: true,
    upToDate: true,
    message: "Atualizações automáticas desativadas nesta build do Archive Code. A instalação é gerenciada manualmente.",
  }));
}
