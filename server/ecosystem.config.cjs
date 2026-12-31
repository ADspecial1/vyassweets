const path = require('path');
const os = require('os');

// Logs live in ~/logs of whichever user runs PM2 (azureuser on the Azure VM).
const LOG_DIR = path.join(os.homedir(), 'logs');

module.exports = {
  apps: [
    {
      name: 'vyas-sweets-api',
      script: 'dist/server.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'development',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      out_file: path.join(LOG_DIR, 'api-out.log'),
      error_file: path.join(LOG_DIR, 'api-error.log'),
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
