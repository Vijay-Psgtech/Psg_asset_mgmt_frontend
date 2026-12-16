import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const authDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), '.auth');
const clientOrigin = `http://127.0.0.1:${process.env.E2E_CLIENT_PORT || '5174'}`;
let authInfo;

export const apiBase = `http://127.0.0.1:${process.env.E2E_API_PORT || '5510'}/api`;

export function roleStorageState(role) {
  return path.join(authDirectory, `${role}.json`);
}

export async function openRoleContext(browser, role) {
  const context = await browser.newContext({
    baseURL: clientOrigin,
    storageState: roleStorageState(role),
  });
  return { context, page: await context.newPage() };
}

export function roleInfo(role) {
  authInfo ||= JSON.parse(fs.readFileSync(path.join(authDirectory, 'roles.json'), 'utf8'));
  const info = authInfo[role];
  if (!info) throw new Error(`Unknown E2E role: ${role}`);
  return info;
}

export async function apiCall(context, role, method, endpoint, data) {
  const options = {
    headers: { Authorization: `Bearer ${roleInfo(role).accessToken}` },
  };
  if (data !== undefined) options.data = data;
  return context.request[method](`${apiBase}${endpoint}`, options);
}

export async function createAsset(context, name) {
  const response = await apiCall(context, 'admin', 'post', '/assets', {
    name,
    category: 'Laptop',
  });
  if (response.status() !== 201) {
    throw new Error(`Asset setup failed (${response.status()}): ${await response.text()}`);
  }
  return (await response.json()).asset;
}

export async function closeContexts(...contexts) {
  await Promise.all(contexts.filter(Boolean).map((context) => context.close()));
}
