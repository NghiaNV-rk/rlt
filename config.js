import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadConfig() {
  const raw = readFileSync(join(__dirname, 'users.json'), 'utf-8');
  const data = JSON.parse(raw);
  return {
    redmineUrl: process.env.REDMINE_URL || data.redmineUrl || '',
    users: data.users,
  };
}

export function loadUsers() {
  return loadConfig().users;
}

export function findUser(users, nameOrIndex) {
  // Accept numeric index (1-based) or name match
  const idx = parseInt(nameOrIndex, 10);
  if (!isNaN(idx)) {
    const user = users[idx - 1];
    if (!user) throw new Error(`User index ${idx} out of range (1–${users.length})`);
    return user;
  }
  const user = users.find(
    (u) => u.name === nameOrIndex || u.displayName === nameOrIndex
  );
  if (!user) throw new Error(`User "${nameOrIndex}" not found in users.json`);
  return user;
}
