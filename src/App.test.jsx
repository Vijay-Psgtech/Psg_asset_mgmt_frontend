import { describe, expect, it } from 'vitest';
import { resolveHomeDashboard } from './App.jsx';

describe('home dashboard routing', () => {
  it('uses the role dashboard only when that module is enabled', () => {
    expect(resolveHomeDashboard({ role: 'asset_user' }, new Set(['my-assets']))).toBe('/my-assets');
    expect(resolveHomeDashboard({ role: 'asset_user' }, new Set())).toBeNull();
    expect(resolveHomeDashboard({ role: 'asset_user', menuAccess: ['dashboard'] }, new Set(['my-assets']))).toBeNull();
    expect(resolveHomeDashboard({ role: 'superadmin' }, new Set(['super-dashboard']))).toBeNull();
    expect(resolveHomeDashboard({ role: 'superadmin' }, new Set())).toBeNull();
  });

  it('keeps admins on the operations dashboard despite the personal-dashboard preference', () => {
    const user = {
      role: 'admin',
      institution: { generalSettings: { defaultDashboard: 'personal' } },
    };
    expect(resolveHomeDashboard(user, new Set(['my-assets']))).toBeNull();
    expect(resolveHomeDashboard(user, new Set())).toBeNull();
    expect(resolveHomeDashboard({ ...user, menuAccess: ['dashboard'] }, new Set(['my-assets']))).toBeNull();
  });

  it('keeps the service technician dashboard independent of configurable modules', () => {
    expect(resolveHomeDashboard({ role: 'service_technician' }, new Set())).toBe('/service-dashboard');
  });
});
