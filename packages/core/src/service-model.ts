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

export function isServiceFile(value: unknown): value is ServiceFile {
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
