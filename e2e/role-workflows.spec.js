import { expect, test } from '@playwright/test';
import {
  apiCall,
  closeContexts,
  createAsset,
  openRoleContext,
  roleInfo,
} from './role-fixtures.js';

const unique = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

test('admin creates an asset in an existing category and sees it in inventory', async ({ browser }) => {
  const { context, page } = await openRoleContext(browser, 'admin');
  const assetName = unique('Browser-created laptop');
  try {
    await page.goto('/assets/new');
    await expect(page.getByRole('heading', { name: /new asset/i })).toBeVisible();
    await page.getByPlaceholder('MacBook Pro 14"').fill(assetName);
    await page.locator('select').first().selectOption('Laptop');
    await page.getByRole('button', { name: /create asset/i }).click();
    await expect(page.getByRole('heading', { name: assetName })).toBeVisible();

    await page.goto('/assets');
    await expect(page.getByRole('cell', { name: assetName, exact: true })).toBeVisible();
  } finally {
    await closeContexts(context);
  }
});

test('manager assigns an asset, employee sees it in My Assets, and manager returns it', async ({ browser }) => {
  const adminContext = (await openRoleContext(browser, 'admin')).context;
  const manager = await openRoleContext(browser, 'asset_manager');
  const employee = await openRoleContext(browser, 'employee');
  const assetName = unique('Assignment asset');
  try {
    const asset = await createAsset(adminContext, assetName);
    const checkout = await apiCall(manager.context, 'asset_manager', 'post', '/assignments/checkout', {
      assetId: asset._id,
      assignedTo: { name: roleInfo('employee').name, email: roleInfo('employee').email },
    });
    expect(checkout.status()).toBe(201);

    await manager.page.goto('/assignments');
    const assignmentRow = manager.page.getByRole('row', { name: `View details for ${assetName}` });
    await assignmentRow.click();
    const detailsDialog = manager.page.getByRole('dialog');
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog.getByText(assetName, { exact: true })).toBeVisible();
    await detailsDialog.getByRole('button', { name: 'Close' }).click();

    await employee.page.goto('/my-assets?tab=assets');
    await expect(employee.page.getByText(assetName, { exact: true })).toBeVisible();

    const returned = await apiCall(
      manager.context,
      'asset_manager',
      'patch',
      `/assignments/${(await checkout.json())._id}/checkin`,
      { conditionIn: 'Good' }
    );
    expect(returned.status()).toBe(200);
    await employee.page.reload();
    await expect(employee.page.getByText(assetName, { exact: true })).toBeVisible();

    const inventory = await apiCall(adminContext, 'admin', 'get', `/assets/${asset._id}`);
    expect(inventory.status()).toBe(200);
    expect((await inventory.json()).asset.status).toBe('available');
  } finally {
    await closeContexts(adminContext, manager.context, employee.context);
  }
});

test('employee request proceeds through both approvals and appears in My Assets', async ({ browser }) => {
  const adminContext = (await openRoleContext(browser, 'admin')).context;
  const employee = await openRoleContext(browser, 'employee');
  const departmentHead = (await openRoleContext(browser, 'department_head')).context;
  const manager = (await openRoleContext(browser, 'asset_manager')).context;
  const assetName = unique('Requested asset');
  try {
    const asset = await createAsset(adminContext, assetName);
    const created = await apiCall(employee.context, 'employee', 'post', '/requests', {
      assetId: asset._id,
      note: 'E2E asset request',
    });
    expect(created.status()).toBe(201);
    const requestId = (await created.json())._id;
    expect((await apiCall(employee.context, 'employee', 'patch', `/requests/${requestId}/submit`, {})).status()).toBe(200);
    expect((await apiCall(departmentHead, 'department_head', 'patch', `/requests/${requestId}/approve`, {})).status()).toBe(200);
    expect((await apiCall(manager, 'asset_manager', 'patch', `/requests/${requestId}/approve`, {})).status()).toBe(200);
    const fulfilled = await apiCall(adminContext, 'admin', 'patch', `/requests/${requestId}/fulfill`, {});
    expect(fulfilled.status()).toBe(200);

    await employee.page.goto('/my-assets?tab=assets');
    await expect(employee.page.getByText(assetName, { exact: true })).toBeVisible();
  } finally {
    await closeContexts(adminContext, employee.context, departmentHead, manager);
  }
});

test('technician completes a maintenance report and sees the completed record', async ({ browser }) => {
  const adminContext = (await openRoleContext(browser, 'admin')).context;
  const technician = await openRoleContext(browser, 'service_technician');
  const assetName = unique('Maintenance asset');
  const title = unique('Completed repair');
  try {
    const asset = await createAsset(adminContext, assetName);
    const created = await apiCall(technician.context, 'service_technician', 'post', '/maintenance', {
      assetId: asset._id,
      title,
      type: 'Repair',
    });
    expect(created.status()).toBe(201);
    const record = await created.json();
    const completed = await apiCall(technician.context, 'service_technician', 'patch', `/maintenance/${record._id}`, {
      status: 'Completed',
    });
    expect(completed.status()).toBe(200);

    await technician.page.goto('/maintenance');
    await technician.page.getByRole('button', { name: 'Completed', exact: true }).click();
    await expect(technician.page.getByText(title, { exact: true })).toBeVisible();
    const currentAsset = await apiCall(adminContext, 'admin', 'get', `/assets/${asset._id}`);
    expect((await currentAsset.json()).asset.status).toBe('available');
  } finally {
    await closeContexts(adminContext, technician.context);
  }
});

test('auditor records a missing asset, admin closes the audit, and the report is available', async ({ browser }) => {
  const admin = await openRoleContext(browser, 'admin');
  const auditorContext = (await openRoleContext(browser, 'auditor')).context;
  const assetName = unique('Missing audit asset');
  try {
    const asset = await createAsset(admin.context, assetName);
    const created = await apiCall(auditorContext, 'auditor', 'post', '/asset-audits', {
      title: unique('Quarterly audit'),
    });
    expect(created.status()).toBe(201);
    const auditId = (await created.json())._id;
    const scan = await apiCall(auditorContext, 'auditor', 'post', `/asset-audits/${auditId}/scans`, {
      assetId: asset._id,
      result: 'missing',
      comment: 'Not found during E2E audit',
    });
    expect(scan.status()).toBe(200);
    const completed = await apiCall(admin.context, 'admin', 'patch', `/asset-audits/${auditId}/complete`, {});
    expect(completed.status()).toBe(200);
    expect((await completed.json()).status).toBe('completed');

    const report = await apiCall(admin.context, 'admin', 'get', '/reports/download?type=logs&format=csv');
    expect(report.status()).toBe(200);
    expect(report.headers()['content-type']).toContain('text/csv');
    expect(await report.text()).toContain('audit_scan');
    await admin.page.goto('/reports');
    await expect(admin.page.getByRole('heading', { name: /reports/i })).toBeVisible();
  } finally {
    await closeContexts(admin.context, auditorContext);
  }
});

test('employee cannot open admin-only URLs', async ({ browser }) => {
  const { context, page } = await openRoleContext(browser, 'employee');
  try {
    for (const url of ['/users', '/reports']) {
      await page.goto(url);
      await expect(page).toHaveURL(/\/$/);
    }
  } finally {
    await closeContexts(context);
  }
});

test('asset names containing markup render as inert text in the browser', async ({ browser }) => {
  const { context, page } = await openRoleContext(browser, 'admin');
  const assetName = `<img src=x onerror=alert(1)>-${unique('XSS test')}`;
  try {
    await createAsset(context, assetName);
    await page.goto('/assets');
    await expect(page.getByRole('cell', { name: assetName, exact: true })).toBeVisible();
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
  } finally {
    await closeContexts(context);
  }
});
