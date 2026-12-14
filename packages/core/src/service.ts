import { mkdir, open, readFile, rename, copyFile } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ServiceFile, ServiceItem } from './types.js';

export function createService(name = 'Untitled'): ServiceFile {
  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    name,
    items: [],
  };
}
export function addItem(
  s: ServiceFile,
  item: ServiceItem,
  index = s.items.length,
): ServiceFile {
  return {
    ...s,
    updatedAt: new Date().toISOString(),
    items: [...s.items.slice(0, index), item, ...s.items.slice(index)],
  };
}
export function removeItem(s: ServiceFile, id: string): ServiceFile {
  return {
    ...s,
    updatedAt: new Date().toISOString(),
    items: s.items.filter((x) => x.id !== id),
  };
}
export function reorderItems(
  s: ServiceFile,
  from: number,
  to: number,
): ServiceFile {
  const items = [...s.items];
  const [x] = items.splice(from, 1);
  if (x) items.splice(to, 0, x);
  return { ...s, updatedAt: new Date().toISOString(), items };
}

const saveQueues = new Map<string, Promise<void>>();
function isServiceFile(value: unknown): value is ServiceFile {
  if (!value || typeof value !== 'object') return false;
  const x = value as Partial<ServiceFile>;
  return (
    x.schemaVersion === 1 &&
    typeof x.updatedAt === 'string' &&
    typeof x.name === 'string' &&
    Array.isArray(x.items) &&
    x.items.every((item) => {
      if (!item || typeof item !== 'object') return false;
      const i = item as Partial<ServiceItem>;
      return (
        typeof i.id === 'string' &&
        typeof i.type === 'string' &&
        typeof i.title === 'string' &&
        'payload' in i
      );
    })
  );
}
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
