const fs = require('node:fs/promises');
const path = require('node:path');
const mongoose = require('../../server/node_modules/mongoose');

module.exports = async function globalTeardown() {
  try {
    await mongoose.connect(process.env.TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    const authDirectory = path.join(__dirname, '.auth');
    const authFiles = [
      'admin.json',
      'asset_manager.json',
      'department_head.json',
      'employee.json',
      'service_technician.json',
      'auditor.json',
      'lifecycle_admin.json',
      'asset_user.json',
      'superadmin.json',
      'roles.json',
    ];
    await Promise.all(authFiles.map((file) => fs.rm(path.join(authDirectory, file), { force: true })));
    await fs.rmdir(authDirectory).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
};
