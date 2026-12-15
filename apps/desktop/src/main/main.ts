import {
  app,
  BrowserWindow,
  screen,
  ipcMain,
  globalShortcut,
  dialog,
} from 'electron';
import path from 'node:path';
import { fork, type ChildProcess } from 'node:child_process';
import {
  readFile,
  open,
  rename,
  copyFile,
  mkdir,
} from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

// Compiled as CommonJS — __dirname is available natively. Do not use import.meta.url.

let operatorWindow: BrowserWindow | null = null;
let audienceWindow: BrowserWindow | null = null;
let isQuitting = false;
let speechWorker: ChildProcess | null = null;
let speechRestartTimer: ReturnType<typeof setTimeout> | null = null;

const isDev = !app.isPackaged;

function getPreloadPath(): string {
  return path.join(__dirname, '..', 'preload', 'preload.js');
}

function getRendererUrl(role?: 'audience'): string {
  if (isDev) {
    const base = process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173';
    return role === 'audience' ? `${base}?role=audience` : base;
  }
  const file = path.join(__dirname, '..', 'renderer', 'index.html');
  const url = `file://${file}`;
  return role === 'audience' ? `${url}?role=audience` : url;
}

function createOperatorWindow(): void {
  const primary = screen.getPrimaryDisplay();
  operatorWindow = new BrowserWindow({
    width: Math.min(1280, primary.workAreaSize.width),
    height: Math.min(800, primary.workAreaSize.height),
    x: primary.workArea.x + 40,
    y: primary.workArea.y + 40,
    title: 'Hydra.AI Worship — Operator',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    show: false,
  });
  operatorWindow.once('ready-to-show', () => operatorWindow?.show());
  void operatorWindow.loadURL(getRendererUrl());
  operatorWindow.on('closed', () => {
    operatorWindow = null;
    if (!isQuitting) app.quit();
  });
}

function createAudienceWindow(): void {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const hasExternal = displays.some((d) => d.id !== primary.id);
  const external = displays.find((d) => d.id !== primary.id) ?? primary;

  if (hasExternal) {
    audienceWindow = new BrowserWindow({
      x: external.bounds.x,
      y: external.bounds.y,
      width: external.bounds.width,
      height: external.bounds.height,
      frame: false,
      fullscreen: true,
      title: 'Hydra.AI Worship — Audience',
      webPreferences: {
        preload: getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
      show: false,
      backgroundColor: '#000000',
    });
  } else {
    // One screen only: small framed preview that does not cover the operator
    audienceWindow = new BrowserWindow({
      width: 640,
      height: 360,
      x: primary.workArea.x + primary.workAreaSize.width - 660,
      y: primary.workArea.y + primary.workAreaSize.height - 400,
      frame: true,
      fullscreen: false,
      title: 'Hydra.AI Worship — Audience (preview)',
      webPreferences: {
        preload: getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
      show: false,
      backgroundColor: '#000000',
    });
  }

  audienceWindow.once('ready-to-show', () => {
    audienceWindow?.show();
    if (hasExternal) audienceWindow?.setFullScreen(true);
  });
  void audienceWindow.loadURL(getRendererUrl('audience'));
  audienceWindow.on('closed', () => {
    audienceWindow = null;
  });
}

function handleDisplayChange(): void {
  const displays = screen.getAllDisplays();
  if (!audienceWindow || audienceWindow.isDestroyed()) return;
  const primary = screen.getPrimaryDisplay();
  if (displays.length === 1) {
    audienceWindow.setFullScreen(false);
    audienceWindow.setMenuBarVisibility(true);
    audienceWindow.setBounds({
      x: primary.workArea.x + primary.workAreaSize.width - 660,
      y: primary.workArea.y + primary.workAreaSize.height - 400,
      width: 640,
      height: 360,
    });
  } else {
    const external = displays.find((d) => d.id !== primary.id) ?? primary;
    audienceWindow.setBounds(external.bounds);
    audienceWindow.setFullScreen(true);
  }
}

ipcMain.handle('load-bible-catalog', async () => {
  const candidates = [
    path.join(app.getAppPath(), '..', '..', 'packages', 'core', 'data', 'kjv.json'),
    path.join(app.getAppPath(), 'data', 'kjv.json'),
    path.join(process.resourcesPath ?? '', 'data', 'kjv.json'),
    path.join(__dirname, '..', '..', '..', '..', 'packages', 'core', 'data', 'kjv.json'),
    path.join(__dirname, '..', '..', '..', 'packages', 'core', 'data', 'kjv.json'),
  ];
  for (const candidate of candidates) {
    try {
      const raw = JSON.parse(await readFile(candidate, 'utf8')) as {
        books: unknown;
        verses: unknown;
        meta?: unknown;
      };
      return { books: raw.books, verses: raw.verses, meta: raw.meta };
    } catch {
      // try next
    }
  }
  return {
    books: [],
    verses: [],
    meta: null,
    error: 'KJV data not found. Run npm run download:kjv',
  };
});

ipcMain.handle('get-default-service-path', async () => {
  return path.join(app.getPath('userData'), 'services', 'current.json');
});

ipcMain.handle('save-service', async (_e, service: unknown) => {
  try {
    const dest = path.join(app.getPath('userData'), 'services', 'current.json');
    await mkdir(path.dirname(dest), { recursive: true });
    const tmp = path.join(
      path.dirname(dest),
      `.${path.basename(dest)}.${randomUUID()}.tmp`,
    );
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(JSON.stringify(service, null, 2), 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      const existing = await readFile(dest, 'utf8');
      const parsed = JSON.parse(existing) as { schemaVersion?: number };
      if (parsed && parsed.schemaVersion === 1) {
        await copyFile(dest, `${dest}.bak`);
      }
    } catch {
      // no valid primary
    }
    await rename(tmp, dest);
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('load-service', async () => {
  try {
    const dest = path.join(app.getPath('userData'), 'services', 'current.json');
    let backupUsed = false;
    let raw: string;
    try {
      raw = await readFile(dest, 'utf8');
      const value = JSON.parse(raw) as { schemaVersion?: number };
      if (!value || value.schemaVersion !== 1) throw new Error('invalid schema');
    } catch {
      raw = await readFile(`${dest}.bak`, 'utf8');
      const value = JSON.parse(raw) as { schemaVersion?: number };
      if (!value || value.schemaVersion !== 1) throw new Error('invalid backup');
      backupUsed = true;
    }
    return { ok: true, service: JSON.parse(raw), path: dest, backupUsed };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

function speechWorkerPath(): string {
  const candidates = [
    path.join(__dirname, '..', 'speech', 'worker-stub.mjs'),
    path.join(__dirname, 'speech', 'worker-stub.mjs'),
    path.join(process.resourcesPath ?? '', 'speech', 'worker-stub.mjs'),
  ];
  return candidates[0];
}

function startSpeechWorker(): void {
  if (speechWorker && !speechWorker.killed) return;
  try {
    const script = speechWorkerPath();
    speechWorker = fork(script, [], { stdio: ['pipe', 'pipe', 'pipe', 'ipc'] });
    speechWorker.on('message', (msg) => {
      operatorWindow?.webContents.send('speech-event', msg);
    });
    speechWorker.on('exit', (code) => {
      operatorWindow?.webContents.send('speech-event', {
        type: 'log',
        message: `speech worker exited (${code})`,
      });
      speechWorker = null;
      if (!isQuitting) {
        if (speechRestartTimer) clearTimeout(speechRestartTimer);
        speechRestartTimer = setTimeout(() => startSpeechWorker(), 1500);
      }
    });
    speechWorker.on('error', (err) => {
      operatorWindow?.webContents.send('speech-event', {
        type: 'error',
        message: String(err),
      });
    });
  } catch (err) {
    operatorWindow?.webContents.send('speech-event', {
      type: 'error',
      message: `Failed to start speech worker: ${String(err)}`,
    });
  }
}

ipcMain.handle('speech-start', async (_e, opts: { deviceId?: string }) => {
  startSpeechWorker();
  speechWorker?.send({ type: 'start', deviceId: opts?.deviceId });
  return { ok: true };
});

ipcMain.handle('speech-stop', async () => {
  speechWorker?.send({ type: 'stop' });
  return { ok: true };
});

ipcMain.handle(
  'speech-test-wav',
  async (_e, opts: { path: string; fakeTranscript?: string }) => {
    startSpeechWorker();
    speechWorker?.send({ type: 'test-wav', ...opts });
    return { ok: true };
  },
);

ipcMain.handle('import-media', async (_e, sourcePath: string) => {
  try {
    const lib = path.join(app.getPath('userData'), 'media');
    await mkdir(lib, { recursive: true });
    const ext = path.extname(sourcePath);
    const dest = path.join(lib, `${randomUUID()}${ext}`);
    await copyFile(sourcePath, dest);
    return { ok: true, path: dest, name: path.basename(sourcePath) };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('choose-media-file', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Media', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4'] },
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] },
      { name: 'Video', extensions: ['mp4'] },
    ],
  });
  if (result.canceled || !result.filePaths[0]) return { ok: false };
  return { ok: true, path: result.filePaths[0] };
});

app.whenReady().then(() => {
  createOperatorWindow();
  createAudienceWindow();

  screen.on('display-added', handleDisplayChange);
  screen.on('display-removed', handleDisplayChange);
  screen.on('display-metrics-changed', handleDisplayChange);

  ipcMain.on('register-shortcut', (_e, accelerator: string) => {
    try {
      globalShortcut.register(accelerator, () => {
        operatorWindow?.webContents.send('shortcut', accelerator);
      });
    } catch {
      // ignore duplicate
    }
  });

  ipcMain.on('unregister-all-shortcuts', () => {
    globalShortcut.unregisterAll();
  });

  ipcMain.on('audience-command', (_e, command: unknown) => {
    if (audienceWindow && !audienceWindow.isDestroyed()) {
      audienceWindow.webContents.send('audience-command', command);
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  speechWorker?.kill();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createOperatorWindow();
    createAudienceWindow();
  }
});
