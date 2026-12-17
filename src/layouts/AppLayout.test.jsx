import { expect, it } from 'vitest';
import { hasMenuAccess } from './AppLayout.jsx';

it('keeps the technician dashboard role-specific while allowing asset settings to administrators', () => {
  expect(hasMenuAccess({ role: 'superadmin' }, 'service-dashboard')).toBe(false);
  expect(hasMenuAccess({ role: 'admin', menuAccess: [] }, 'dashboard')).toBe(true);
  expect(hasMenuAccess({ role: 'superadmin' }, 'dashboard')).toBe(true);
  expect(hasMenuAccess({ role: 'admin' }, 'asset-settings')).toBe(true);
  expect(hasMenuAccess({ role: 'asset_user' }, 'asset-settings')).toBe(false);
  expect(hasMenuAccess({ role: 'service_technician', menuAccess: ['setup-config'] }, 'setup-config')).toBe(false);
  expect(hasMenuAccess({ role: 'admin', menuAccess: [] }, 'setup-config')).toBe(true);
});
