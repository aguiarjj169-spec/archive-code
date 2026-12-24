import { app, ipcMain, BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// Atualizador automático do Archive Code (Windows): consulta os releases do GitHub,
// escolhe a maior versão estável com ArchiveCode-Setup.exe, baixa, confere o SHA-256
// publicado pelo GitHub (asset.digest) ou pelo asset .sha256, e instala em silêncio.
const REPO = "aguiarjj169-spec/archive-code";
const RELEASES_API = process.env.ARCHIVE_UPDATE_API || `https://api.github.com/repos/${REPO}/releases?per_page=10`;
const ASSET_NAME = "ArchiveCode-Setup.exe";
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const FIRST_CHECK_DELAY_MS = 12000;
const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024;
const versionPattern = /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/;

export function newerVersion(candidate, current) {
  if (!versionPattern.test(candidate) || !versionPattern.test(current)) return false;
  const currentParts = current.split(".").map(Number);
  for (const [index, part] of candidate.split(".").map(Number).entries()) {
    if (part !== currentParts[index]) return part > currentParts[index];
  }
  return false;
}

const state = {
  phase: "idle",
  currentVersion: app.getVersion(),
  latestVersion: null,
  hasUpdate: false,
  ready: false,
  size: 0,
  notes: "",
  publishedAt: null,
  htmlUrl: null,
  checkedAt: 0,
  progress: 0,
  error: null,
  message: "Verificando atualizações…"
};
let checking = null;
let installing = false;
let timer = null;

function snapshot() {
  return { ...state, currentVersion: app.getVersion() };
}

function publish(patch) {
  Object.assign(state, patch);
  const value = snapshot();
  for (const win of BrowserWindow.getAllWindows()) {
    try { if (!win.isDestroyed()) win.webContents.send("archive:update-state", value); } catch {}
  }
  return value;
}

function parseVersion(tag) {
  const match = String(tag || "").trim().match(/^v?(\d+\.\d+\.\d+)$/);
  return match && versionPattern.test(match[1]) ? match[1] : null;
}

function assetSha256(asset, assets) {
  const digest = typeof asset?.digest === "string" ? asset.digest.trim() : "";
  if (/^sha256:[0-9a-f]{64}$/i.test(digest)) return digest.slice(7).toLowerCase();
  const sums = assets.find(item => /\.sha256$/i.test(item?.name || "") && new RegExp(ASSET_NAME.replace(/\./g, "\\.") + "\\.sha256$", "i").test(item.name));
  return sums ? { sumsUrl: sums.browser_download_url } : null;
}

// Escolhe a maior versao estavel que tenha o instalador do Windows. Ignora draft/prerelease.
export function pickRelease(releases) {
  if (!Array.isArray(releases)) return null;
  let best = null;
  for (const release of releases) {
    if (!release || release.draft || release.prerelease) continue;
    const version = parseVersion(release.tag_name);
    if (!version) continue;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const asset = assets.find(item => item?.name === ASSET_NAME);
    if (!asset || !asset.browser_download_url) continue;
    if (!best || newerVersion(version, best.version)) best = { version, asset, assets, release };
  }
  return best;
}

async function fetchJson(url, timeoutMs = 15000) {
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": `ArchiveCode/${app.getVersion()}` },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error("GitHub respondeu HTTP " + response.status);
  return response.json();
}

async function sha256File(file) {
  const hash = crypto.createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest("hex");
}

export async function checkForUpdate() {
  if (checking) return checking;
  checking = (async () => {
    const current = app.getVersion();
    publish({ phase: "checking", error: null, message: "Verificando atualizações…" });
    try {
      const releases = await fetchJson(RELEASES_API);
      const picked = pickRelease(releases);
      if (!picked) return publish({ phase: "up-to-date", hasUpdate: false, ready: false, checkedAt: Date.now(), latestVersion: current, message: "Nenhuma versão publicada encontrada." });
      const hasUpdate = newerVersion(picked.version, current);
      const digest = assetSha256(picked.asset, picked.assets);
      let sha256 = null;
      if (typeof digest === "string") sha256 = digest;
      else if (digest?.sumsUrl) {
        try {
          const text = await (await fetch(digest.sumsUrl, { redirect: "follow", signal: AbortSignal.timeout(15000) })).text();
          const match = text.match(/[0-9a-f]{64}/i);
          if (match) sha256 = match[0].toLowerCase();
        } catch {}
      }
      const notes = String(picked.release.body || "").replace(/\r/g, "").trim().slice(0, 1200);
      return publish({
        phase: hasUpdate ? "available" : "up-to-date",
        latestVersion: picked.version,
        hasUpdate,
        ready: false,
        size: Number(picked.asset.size) || 0,
        sha256,
        notes,
        publishedAt: picked.release.published_at || null,
        htmlUrl: picked.release.html_url || null,
        downloadUrl: picked.asset.browser_download_url,
        checkedAt: Date.now(),
        progress: 0,
        error: null,
        message: hasUpdate ? `Atualização ${picked.version} disponível.` : "Você está na versão mais recente."
      });
    } catch (error) {
      return publish({ phase: "error", checkedAt: Date.now(), error: error?.message || String(error), message: "Não foi possível verificar atualizações agora." });
    } finally {
      checking = null;
    }
  })();
  return checking;
}

function downloadDir() {
  return path.join(os.tmpdir(), "archive-update");
}

async function downloadAndVerify() {
  if (!state.hasUpdate || !state.downloadUrl) throw new Error("Nenhuma atualização disponível para baixar.");
  if (!state.sha256) throw new Error("O release não publicou SHA-256 do instalador; atualização recusada.");
  const dir = downloadDir();
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, ASSET_NAME);
  const temporary = target + ".part";
  try { fs.rmSync(temporary, { force: true }); } catch {}
  publish({ phase: "downloading", progress: 0, error: null, message: "Baixando atualização…" });
  const response = await fetch(state.downloadUrl, {
    headers: { "User-Agent": `ArchiveCode/${app.getVersion()}` },
    redirect: "follow",
    signal: AbortSignal.timeout(30 * 60 * 1000)
  });
  if (!response.ok || !response.body) throw new Error("Download falhou: HTTP " + response.status);
  const total = Number(response.headers.get("content-length")) || state.size || 0;
  if (total > MAX_DOWNLOAD_BYTES) throw new Error("Instalador maior que o limite de 2 GB.");
  let written = 0;
  let lastPublish = 0;
  const source = Readable.fromWeb(response.body);
  source.on("data", chunk => {
    written += chunk.length;
    if (written > MAX_DOWNLOAD_BYTES) { source.destroy(new Error("Download excedeu 2 GB.")); return; }
    const now = Date.now();
    if (now - lastPublish > 350) {
      lastPublish = now;
      const progress = total ? Math.min(99, Math.round((written / total) * 100)) : 0;
      publish({ progress, message: total ? `Baixando atualização… ${progress}%` : `Baixando atualização… ${(written / 1048576).toFixed(1)} MB` });
    }
  });
  await pipeline(source, fs.createWriteStream(temporary));
  publish({ phase: "verifying", progress: 100, message: "Conferindo integridade do instalador…" });
  const actual = await sha256File(temporary);
  if (actual !== state.sha256) {
    try { fs.rmSync(temporary, { force: true }); } catch {}
    throw new Error("SHA-256 divergente: o download foi descartado.");
  }
  try { fs.rmSync(target, { force: true }); } catch {}
  fs.renameSync(temporary, target);
  return target;
}

async function installReady(file) {
  if (installing) return;
  installing = true;
  try {
    const args = ["/silent", "/no-launch", `/wait-pid=${process.pid}`];
    const child = spawn(file, args, { detached: true, stdio: "ignore", windowsHide: true });
    child.unref();
    publish({ phase: "installing", ready: true, error: null, message: "Instalando atualização… o app vai fechar e reabrir." });
    setTimeout(() => { try { app.quit(); } catch {} }, 500);
  } catch (error) {
    installing = false;
    publish({ phase: "error", error: error?.message || String(error), message: "Falha ao iniciar o instalador." });
  }
}

export async function downloadAndInstall() {
  if (installing) return snapshot();
  try {
    if (!state.hasUpdate) await checkForUpdate();
    if (!state.hasUpdate) return snapshot();
    if (!state.sha256) throw new Error("O release não publicou SHA-256 do instalador; atualização recusada.");
    const file = await downloadAndVerify();
    state.ready = true;
    await installReady(file);
  } catch (error) {
    publish({ phase: "error", error: error?.message || String(error), message: "Atualização: " + (error?.message || String(error)) });
  }
  return snapshot();
}

export function registerArchiveUpdates() {
  ipcMain.handle("archive:app-version", () => app.getVersion());
  ipcMain.handle("archive:update-status", () => snapshot());
  ipcMain.handle("archive:update-check", async () => { await checkForUpdate(); return snapshot(); });
  ipcMain.handle("archive:update-install", async () => downloadAndInstall());
  // Compatibilidade com o preload antigo: verificar e instalar se houver versão nova.
  ipcMain.handle("archive:update-check-install", async () => downloadAndInstall());
  if (process.env.ARCHIVE_DISABLE_UPDATE === "1") return;
  timer = setTimeout(() => { checkForUpdate().catch(() => {}); }, FIRST_CHECK_DELAY_MS);
  timer.unref?.();
  const interval = setInterval(() => { checkForUpdate().catch(() => {}); }, CHECK_INTERVAL_MS);
  interval.unref?.();
  app.on("before-quit", () => { clearTimeout(timer); clearInterval(interval); });
}
