const fs = require('node:fs/promises');
const path = require('node:path');
const mongoose = require('../../server/node_modules/mongoose');
const Institution = require('../../server/models/Institution');
const User = require('../../server/models/User');
const { signAccessToken, signRefreshToken } = require('../../server/utils/tokens');
const testSecrets = require('./test-secrets.cjs');

const authDirectory = path.join(__dirname, '.auth');
const authInfoPath = path.join(authDirectory, 'roles.json');
const browserOrigin = `http://127.0.0.1:${process.env.E2E_CLIENT_PORT || '5174'}`;
const testPassword = 'BrowserTest!234';

module.exports = async function globalSetup() {
  const uri = process.env.TEST_MONGO_URI;
  if (!uri || !new URL(uri).pathname.toLowerCase().includes('test')) {
    throw new Error('TEST_MONGO_URI must name a dedicated test database.');
  }

  process.env.JWT_ACCESS_SECRET = testSecrets.accessSecret;
  process.env.JWT_REFRESH_SECRET = testSecrets.refreshSecret;
  process.env.ACCESS_TOKEN_TTL = '4h';
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  const institution = await Institution.create({ name: 'Browser Test Institution', code: 'BROWSE' });
  const roleUsers = [
    { key: 'admin', name: 'Browser Test Admin', email: 'browser-admin@test.invalid', role: 'admin', menuAccess: ['dashboard', 'all-assets', 'add-asset', 'assignments', 'maintenance', 'reports', 'audit-log', 'my-assets', 'requestable-items'] },
    { key: 'asset_manager', name: 'Browser Test Manager', email: 'browser-manager@test.invalid', role: 'asset_manager', menuAccess: ['assignments', 'all-assets', 'my-assets', 'maintenance'] },
    { key: 'department_head', name: 'Browser Test Department Head', email: 'browser-department-head@test.invalid', role: 'department_head', menuAccess: [] },
    { key: 'employee', name: 'Browser Test Employee', email: 'browser-employee@test.invalid', role: 'employee', menuAccess: ['my-assets', 'requestable-items'] },
    { key: 'service_technician', name: 'Browser Test Technician', email: 'browser-technician@test.invalid', role: 'service_technician', menuAccess: ['maintenance', 'service-dashboard'] },
    { key: 'auditor', name: 'Browser Test Auditor', email: 'browser-auditor@test.invalid', role: 'auditor', menuAccess: [] },
    { key: 'lifecycle_admin', name: 'Browser Lifecycle Admin', email: 'browser-lifecycle-admin@test.invalid', role: 'admin', menuAccess: ['dashboard', 'all-assets', 'add-asset', 'assignments', 'maintenance', 'reports', 'audit-log', 'my-assets', 'requestable-items'] },
    { key: 'asset_user', name: 'Browser Test Member', email: 'browser-member@test.invalid', role: 'asset_user', menuAccess: ['my-assets'] },
    { key: 'superadmin', name: 'Browser Test Superadmin', email: 'browser-superadmin@test.invalid', role: 'superadmin', menuAccess: [] },
  ];

  try {
    await fs.mkdir(authDirectory, { recursive: true });
    const roleInfo = {};
    for (const fixture of roleUsers) {
      const user = await User.create({
        name: fixture.name,
        email: fixture.email,
        password: testPassword,
        role: fixture.role,
        institution: institution._id,
        institutions: [institution._id],
        menuAccess: fixture.menuAccess,
      });
      const refreshToken = signRefreshToken(user);
      roleInfo[fixture.key] = {
        accessToken: signAccessToken(user),
        userId: user._id.toString(),
        email: user.email,
        name: user.name,
        institutionId: institution._id.toString(),
      };
      await fs.writeFile(path.join(authDirectory, `${fixture.key}.json`), JSON.stringify({
        cookies: [{
          name: 'refresh_token',
          value: refreshToken,
          domain: '127.0.0.1',
          path: '/',
          expires: -1,
          httpOnly: true,
          secure: false,
          sameSite: 'Lax',
        }],
        origins: [{
          origin: browserOrigin,
          localStorage: [{ name: 'assetrak_had_session', value: '1' }],
        }],
      }, null, 2));
    }
    await fs.writeFile(authInfoPath, JSON.stringify(roleInfo, null, 2));
  } finally {
    await mongoose.disconnect();
  }
};
