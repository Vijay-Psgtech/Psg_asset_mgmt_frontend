import { expect, test } from '@playwright/test';
import {
  apiBase,
  apiCall,
  closeContexts,
  createAsset,
  openRoleContext,
  roleInfo,
} from './role-fixtures.js';

const moduleReads = [
  ['/dashboard/summary', 'admin'],
  ['/dashboard/activity', 'admin'],
  ['/assets', 'admin'],
  ['/assets/warranty-reminders', 'admin'],
  ['/assignments', 'admin'],
  ['/assignments/my-dashboard', 'employee'],
  ['/maintenance', 'admin'],
  ['/accessories', 'admin'],
  ['/consumables', 'admin'],
  ['/licenses', 'admin'],
  ['/documents', 'admin'],
  ['/vendors', 'admin'],
  ['/endpoints', 'admin'],
  ['/approvals', 'admin'],
  ['/tickets/configuration', 'admin'],
  ['/tickets', 'admin'],
  ['/tasks', 'admin'],
  ['/problems', 'admin'],
  ['/changes', 'admin'],
  ['/releases', 'admin'],
  ['/knowledge', 'admin'],
  ['/deployments', 'admin'],
  ['/reports/overview', 'admin'],
  ['/requirements', 'admin'],
  ['/requirements/summary', 'admin'],
  ['/asset-requests/mine', 'employee'],
  ['/requests', 'admin'],
  ['/requests/mine', 'employee'],
  ['/asset-audits', 'admin'],
  ['/users', 'admin'],
  ['/institutions', 'superadmin'],
  ['/modules', 'admin'],
  ['/setup', 'admin'],
  ['/calendar/events', 'admin'],
  ['/notifications', 'admin'],
  ['/components', 'admin'],
  ['/kits', 'admin'],
  ['/eulas', 'admin'],
  ['/audit-logs', 'admin'],
  ['/messages/users', 'admin'],
  ['/messages/conversations', 'admin'],
];

const navigationPaths = [
  '/',
  '/calendar',
  '/super-dashboard',
  '/requirements',
  '/assets',
  '/assets/new',
  '/qr-labels',
  '/assignments',
  '/maintenance',
  '/accessories',
  '/consumables',
  '/licenses',
  '/documents',
  '/vendors',
  '/endpoints',
  '/approvals',
  '/tickets',
  '/tasks',
  '/problems',
  '/changes',
  '/releases',
  '/knowledge',
  '/deployments',
  '/reports',
  '/users',
  '/institutions',
  '/my-assets',
  '/requestable-items',
  '/audit-log',
  '/import',
  '/module-settings',
  '/setup',
  '/components',
  '/kits',
  '/scan',
  '/messages',
];

test('all navigation module read APIs respond successfully', async ({ browser }) => {
  const { context } = await openRoleContext(browser, 'superadmin');
  try {
    const failures = [];
    for (const [endpoint, role] of moduleReads) {
      const response = await apiCall(context, role, 'get', endpoint);
      if (response.status() !== 200) {
        failures.push(`${role} GET ${endpoint}: ${response.status()} ${await response.text()}`);
      }
    }
    expect(failures).toEqual([]);
  } finally {
    await closeContexts(context);
  }
});

test('messages support a member-only space, replies, and direct conversations through the API', async ({ browser }) => {
  const { context } = await openRoleContext(browser, 'admin');
  try {
    const employeeId = roleInfo('employee').userId;
    const created = await apiCall(context, 'admin', 'post', '/messages/spaces', {
      name: `E2E Space ${Date.now()}`,
      memberIds: [employeeId],
    });
    expect(created.status()).toBe(201);
    const conversationId = (await created.json()).conversation._id;

    const sent = await apiCall(context, 'admin', 'post', `/messages/${conversationId}/messages`, {
      text: 'Please confirm the new asset assignment.',
    });
    expect(sent.status()).toBe(201);
    const messageId = (await sent.json()).message._id;

    const reply = await apiCall(context, 'employee', 'post', `/messages/${conversationId}/messages`, {
      text: 'Confirmed.',
      replyTo: messageId,
    });
    expect(reply.status()).toBe(201);

    const conversations = await apiCall(context, 'employee', 'get', '/messages/conversations');
    expect(conversations.status()).toBe(200);
    expect((await conversations.json()).conversations).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: conversationId })])
    );

    const messages = await apiCall(context, 'employee', 'get', `/messages/${conversationId}/messages`);
    expect(messages.status()).toBe(200);
    expect((await messages.json()).messages).toHaveLength(2);

    const direct = await apiCall(context, 'admin', 'post', '/messages/direct', { userId: employeeId });
    expect(direct.status()).toBe(200);
    expect((await direct.json()).conversation.type).toBe('direct');

    const outsider = await apiCall(context, 'auditor', 'get', `/messages/${conversationId}/messages`);
    expect(outsider.status()).toBe(404);
  } finally {
    await closeContexts(context);
  }
});

test('asset import, QR regeneration, and document upload/download/delete work through the API', async ({ browser }) => {
  const { context } = await openRoleContext(browser, 'admin');
  let assetId;
  let documentId;
  try {
    const asset = await createAsset(context, `E2E documents ${Date.now()}`);
    assetId = asset._id;

    const qrCode = await apiCall(context, 'admin', 'post', `/assets/${assetId}/qrcode`, {});
    expect(qrCode.status()).toBe(200);

    const imported = await apiCall(context, 'admin', 'post', '/import/assets', {
      assets: [{ name: `E2E imported asset ${Date.now()}`, category: 'Laptop', status: 'available' }],
    });
    expect(imported.status()).toBe(201);
    expect((await imported.json()).imported).toBe(1);

    const upload = await context.request.post(`${apiBase}/assets/${assetId}/documents`, {
      headers: { Authorization: `Bearer ${roleInfo('admin').accessToken}` },
      multipart: {
        file: {
          name: 'demo-invoice.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-1.4\nDemo invoice\n%%EOF'),
        },
        label: 'E2E demo invoice',
        category: 'invoice',
      },
    });
    expect(upload.status()).toBe(201);
    documentId = (await upload.json()).document._id;

    const documents = await apiCall(context, 'admin', 'get', `/assets/${assetId}/documents`);
    expect(documents.status()).toBe(200);
    expect((await documents.json()).documents).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: documentId, label: 'E2E demo invoice' })])
    );

    const download = await apiCall(context, 'admin', 'get', `/assets/${assetId}/documents/${documentId}/download`);
    expect(download.status()).toBe(200);
    const removed = await apiCall(context, 'admin', 'delete', `/assets/${assetId}/documents/${documentId}`);
    expect(removed.status()).toBe(204);
    documentId = null;
  } finally {
    if (documentId && assetId) {
      await apiCall(context, 'admin', 'delete', `/assets/${assetId}/documents/${documentId}`);
    }
    if (assetId) await apiCall(context, 'admin', 'delete', `/assets/${assetId}`);
    await closeContexts(context);
  }
});

test('every page route renders without falling through to the 404 page', async ({ browser }) => {
  test.setTimeout(120000);
  const { context, page } = await openRoleContext(browser, 'superadmin');
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  try {
    for (const route of navigationPaths) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`${route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
      await expect(page.getByText('Page not found')).toHaveCount(0);
    }
  } finally {
    await closeContexts(context);
  }

  const technician = await openRoleContext(browser, 'service_technician');
  technician.page.on('pageerror', (error) => pageErrors.push(error.message));
  try {
    await technician.page.goto('/service-dashboard');
    await expect(technician.page).toHaveURL(/\/service-dashboard$/);
    await expect(technician.page.getByText('Page not found')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  } finally {
    await closeContexts(technician.context);
  }
});
