import {
  app,
  BrowserWindow,
  screen,
  ipcMain,
  globalShortcut,
} from 'electron';
import path from 'node:path';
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
