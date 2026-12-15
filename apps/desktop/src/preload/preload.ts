import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('hydra', {
  platform: process.platform,
  isAudience: () =>
    new URLSearchParams(window.location.search).get('role') === 'audience',

  sendAudienceCommand: (command: unknown) => {
    ipcRenderer.send('audience-command', command);
  },

  onAudienceCommand: (handler: (command: unknown) => void) => {
    const listener = (_: unknown, command: unknown) => handler(command);
    ipcRenderer.on('audience-command', listener);
    return () => ipcRenderer.removeListener('audience-command', listener);
  },

  onShortcut: (handler: (accelerator: string) => void) => {
    const listener = (_: unknown, accelerator: string) => handler(accelerator);
    ipcRenderer.on('shortcut', listener);
    return () => ipcRenderer.removeListener('shortcut', listener);
  },

  registerShortcut: (accelerator: string) => {
    ipcRenderer.send('register-shortcut', accelerator);
  },

  unregisterAllShortcuts: () => {
    ipcRenderer.send('unregister-all-shortcuts');
  },

  loadBibleCatalog: (): Promise<unknown> =>
    ipcRenderer.invoke('load-bible-catalog'),

  saveService: (
    service: unknown,
  ): Promise<{ ok: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke('save-service', service),

  loadService: (): Promise<{
    ok: boolean;
    service?: unknown;
    path?: string;
    backupUsed?: boolean;
    error?: string;
  }> => ipcRenderer.invoke('load-service'),

  getDefaultServicePath: (): Promise<string> =>
    ipcRenderer.invoke('get-default-service-path'),

  speechStart: (opts?: { deviceId?: string }) =>
    ipcRenderer.invoke('speech-start', opts ?? {}),
  speechStop: () => ipcRenderer.invoke('speech-stop'),
  speechTestWav: (opts: { path: string; fakeTranscript?: string }) =>
    ipcRenderer.invoke('speech-test-wav', opts),
  onSpeechEvent: (handler: (msg: unknown) => void) => {
    const listener = (_: unknown, msg: unknown) => handler(msg);
    ipcRenderer.on('speech-event', listener);
    return () => ipcRenderer.removeListener('speech-event', listener);
  },

  importMedia: (sourcePath: string) =>
    ipcRenderer.invoke('import-media', sourcePath),
  chooseMediaFile: () => ipcRenderer.invoke('choose-media-file'),
});
