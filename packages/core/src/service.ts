import { readFile, writeFile, rename, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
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
export async function saveService(path: string, s: ServiceFile): Promise<void> {
  await writeFile(
    join(dirname(path), `.${path.split('/').pop()}.tmp`),
    JSON.stringify(s, null, 2),
    'utf8',
  );
  const tmp = join(dirname(path), `.${path.split('/').pop()}.tmp`);
  try {
    await copyFile(path, `${path}.bak`);
  } catch {}
  await rename(tmp, path);
}
export async function loadService(path: string): Promise<ServiceFile> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as ServiceFile;
  } catch (e) {
    try {
      return JSON.parse(await readFile(`${path}.bak`, 'utf8')) as ServiceFile;
    } catch {
      throw new Error(`Could not load service or backup: ${String(e)}`);
    }
  }
}
