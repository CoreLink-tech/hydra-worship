import { mkdir, open, readFile, rename, copyFile } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ServiceFile } from './types.js';
import {
  createService,
  addItem,
  removeItem,
  reorderItems,
  isServiceFile,
} from './service-model.js';

export {
  createService,
  addItem,
  removeItem,
  reorderItems,
  isServiceFile,
};

const saveQueues = new Map<string, Promise<void>>();

async function durableWrite(path: string, content: string): Promise<void> {
  const handle = await open(path, 'w');
  try {
    await handle.writeFile(content, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function isValidFile(path: string): Promise<boolean> {
  try {
    return isServiceFile(JSON.parse(await readFile(path, 'utf8')));
  } catch {
    return false;
  }
}

export function saveService(path: string, service: ServiceFile): Promise<void> {
  const previous = saveQueues.get(path) ?? Promise.resolve();
  const task = previous
    .catch(() => undefined)
    .then(async () => {
      await mkdir(dirname(path), { recursive: true });
      const tmp = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
      await durableWrite(tmp, JSON.stringify(service, null, 2));
      try {
        if (await isValidFile(path)) await copyFile(path, `${path}.bak`);
      } catch (error) {
        if (
          !error ||
          typeof error !== 'object' ||
          !('code' in error) ||
          error.code !== 'ENOENT'
        )
          throw error;
      }
      await rename(tmp, path);
    });
  saveQueues.set(path, task);
  return task.finally(() => {
    if (saveQueues.get(path) === task) saveQueues.delete(path);
  });
}

export async function loadService(
  path: string,
  options: { onBackupUsed?: (message: string) => void } = {},
): Promise<ServiceFile> {
  let primaryError: unknown;
  try {
    const value: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (!isServiceFile(value))
      throw new Error('Service schema validation failed');
    return value;
  } catch (error) {
    primaryError = error;
  }
  try {
    const value: unknown = JSON.parse(await readFile(`${path}.bak`, 'utf8'));
    if (!isServiceFile(value))
      throw new Error('Backup service schema validation failed');
    options.onBackupUsed?.(
      `Primary service was invalid; loaded backup ${path}.bak`,
    );
    return value;
  } catch (backupError) {
    throw new Error(
      `Could not load a valid service or backup: ${String(primaryError)}; ${String(backupError)}`,
    );
  }
}
