import {
  app,
  BrowserWindow,
  screen,
  ipcMain,
  globalShortcut,
} from 'electron';
import path from 'node:path';
import { fork, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let operatorWindow: BrowserWindow | null = null;
let audienceWindow: BrowserWindow | null = null;
let isQuitting = false;

const isDev = !app.isPackaged;

function getPreloadPath(): string {
  return path.join(__dirname, '../preload/preload.js');
}

function getRendererUrl(): string {
  if (isDev) {
    return process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173';
  }
  return `file://${path.join(__dirname, '../renderer/index.html')}`;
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
  operatorWindow.loadURL(getRendererUrl() + (isDev ? '' : ''));
  operatorWindow.on('closed', () => {
    operatorWindow = null;
    if (!isQuitting) app.quit();
  });
}

function createAudienceWindow(): void {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  // Prefer a non-primary display for the audience / projector
  const external =
    displays.find((d) => d.id !== primary.id) ?? primary;

  audienceWindow = new BrowserWindow({
    x: external.bounds.x,
    y: external.bounds.y,
    width: external.bounds.width,
    height: external.bounds.height,
    frame: false,
    fullscreen: displays.length > 1,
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

  audienceWindow.once('ready-to-show', () => {
    audienceWindow?.show();
    if (displays.length > 1) {
      audienceWindow?.setFullScreen(true);
    }
  });

  // Load the same renderer; the page can detect role via query or IPC
  const url = getRendererUrl() + (isDev ? '?role=audience' : '?role=audience');
  audienceWindow.loadURL(url);

  audienceWindow.on('closed', () => {
    audienceWindow = null;
  });
}

function handleDisplayChange(): void {
  // Projector unplugged / reconnected
  const displays = screen.getAllDisplays();
  if (audienceWindow && !audienceWindow.isDestroyed()) {
    if (displays.length === 1) {
      // Only one screen: keep audience window but do not force fullscreen
      audienceWindow.setFullScreen(false);
      const primary = screen.getPrimaryDisplay();
      audienceWindow.setBounds({
        x: primary.workArea.x + 20,
        y: primary.workArea.y + 20,
        width: Math.min(960, primary.workAreaSize.width - 40),
        height: Math.min(540, primary.workAreaSize.height - 40),
      });
    } else {
      const primary = screen.getPrimaryDisplay();
      const external =
        displays.find((d) => d.id !== primary.id) ?? primary;
      audienceWindow.setBounds(external.bounds);
      audienceWindow.setFullScreen(true);
    }
  }
}


ipcMain.handle('load-bible-catalog', async () => {
  const { readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  // Dev: repo packages/core/data/kjv.json ; packaged: resources
  const candidates = [
    join(app.getAppPath(), '..', '..', 'packages', 'core', 'data', 'kjv.json'),
    join(app.getAppPath(), 'data', 'kjv.json'),
    join(process.resourcesPath ?? '', 'data', 'kjv.json'),
    join(__dirname, '..', '..', '..', '..', 'packages', 'core', 'data', 'kjv.json'),
  ];
  for (const candidate of candidates) {
    try {
      const raw = JSON.parse(await readFile(candidate, 'utf8'));
      return { books: raw.books, verses: raw.verses, meta: raw.meta };
    } catch {
      // try next
    }
  }
  return { books: [], verses: [], meta: null, error: 'KJV data not found. Run npm run download:kjv' };
});


ipcMain.handle('get-default-service-path', async () => {
  const { join } = await import('node:path');
  return join(app.getPath('userData'), 'services', 'current.json');
});

ipcMain.handle('save-service', async (_e, service: unknown) => {
  try {
    const { open, rename, copyFile, readFile, mkdir } = await import('node:fs/promises');
    const { dirname, basename, join } = await import('node:path');
    const { randomUUID } = await import('node:crypto');
    const path = join(app.getPath('userData'), 'services', 'current.json');
    await mkdir(dirname(path), { recursive: true });
    const tmp = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(JSON.stringify(service, null, 2), 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      const existing = await readFile(path, 'utf8');
      const parsed = JSON.parse(existing);
      if (parsed && parsed.schemaVersion === 1) {
        await copyFile(path, `${path}.bak`);
      }
    } catch {
      // no valid primary to back up
    }
    await rename(tmp, path);
    return { ok: true, path };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('load-service', async () => {
  try {
    const { readFile } = await import('node:fs/promises');
    const { join } = await import('node:path');
    const path = join(app.getPath('userData'), 'services', 'current.json');
    let backupUsed = false;
    let raw: string;
    try {
      raw = await readFile(path, 'utf8');
      const value = JSON.parse(raw);
      if (!value || value.schemaVersion !== 1) throw new Error('invalid schema');
    } catch {
      raw = await readFile(`${path}.bak`, 'utf8');
      const value = JSON.parse(raw);
      if (!value || value.schemaVersion !== 1) throw new Error('invalid backup');
      backupUsed = true;
    }
    return { ok: true, service: JSON.parse(raw), path, backupUsed };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});



let speechWorker: ChildProcess | null = null;
let speechRestartTimer: ReturnType<typeof setTimeout> | null = null;

function speechWorkerPath(): string {
  const candidates = [
    path.join(__dirname, '../speech/worker-stub.mjs'),
    path.join(__dirname, 'speech/worker-stub.mjs'),
    path.join(process.resourcesPath ?? '', 'speech/worker-stub.mjs'),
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
      // Auto-restart after a short delay unless quitting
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

ipcMain.handle('speech-test-wav', async (_e, opts: { path: string; fakeTranscript?: string }) => {
  startSpeechWorker();
  speechWorker?.send({ type: 'test-wav', ...opts });
  return { ok: true };
});


ipcMain.handle('import-media', async (_e, sourcePath: string) => {
  try {
    const { copyFile, mkdir } = await import('node:fs/promises');
    const { basename, join, extname } = await import('node:path');
    const { randomUUID } = await import('node:crypto');
    const lib = join(app.getPath('userData'), 'media');
    await mkdir(lib, { recursive: true });
    const ext = extname(sourcePath);
    const dest = join(lib, `${randomUUID()}${ext}`);
    await copyFile(sourcePath, dest);
    return { ok: true, path: dest, name: basename(sourcePath) };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('choose-media-file', async () => {
  const { dialog } = await import('electron');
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

  // Global shortcuts are registered only when not typing in inputs
  // (renderer will forward when appropriate via IPC)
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

  // Forward live commands from operator to audience
  ipcMain.on('audience-command', (_e, command: unknown) => {
    if (audienceWindow && !audienceWindow.isDestroyed()) {
      audienceWindow.webContents.send('audience-command', command);
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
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
