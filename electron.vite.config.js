import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  main: {
    plugins: [],
    build: {
      rollupOptions: {
        input: {
          index: 'src/main/index.js',
          config: 'src/main/config.js',
          tray: 'src/main/tray.js',
          window: 'src/main/window.js',
          database: 'src/main/database.js',
          productDatabase: 'src/main/productDatabase.js',
          ipc: 'src/main/ipc.js',
          'services/pdd-cloud-sync': 'src/main/services/pdd-cloud-sync.js',
          'services/http': 'src/main/services/http.js',
          'services/pdd-auth': 'src/main/services/pdd-auth.js',
          'services/logger': 'src/main/services/logger.js',
          'services/error-handler': 'src/main/services/error-handler.js',
          'services/pdd-oauth-server': 'src/main/services/pdd-oauth-server.js',
          'services/permissionInitializer': 'src/main/services/permissionInitializer.js',
          'services/pdd-api-client': 'src/main/services/pdd-api-client.js',
          'services/qr-login-manager': 'src/main/services/qr-login-manager.js',
          'services/shop-window-manager': 'src/main/services/shop-window-manager.js',
          'services/pdd-real-sync': 'src/main/services/pdd-real-sync.js',
          'services/automation-executor': 'src/main/services/automation-executor.js',
          'services/data-export': 'src/main/services/data-export.js',
          'services/cookie': 'src/main/services/cookie.js',
          'services/file': 'src/main/services/file.js',
          'services/notification': 'src/main/services/notification.js',
          'services/pdd': 'src/main/services/pdd.js',
          'services/excel-export': 'src/main/services/excel-export.js',
          'services/validator': 'src/main/services/validator.js',
          'services/dashboard': 'src/main/services/dashboard.js',
          'services/pdd-login': 'src/main/services/pdd-login.js',
          'services/pdd-data-sync': 'src/main/services/pdd-data-sync.js',
          'services/pdd-api-wrapper': 'src/main/services/pdd-api-wrapper.js',
          'services/automation-engine': 'src/main/services/automation-engine.js',
          'services/pdd-operations': 'src/main/services/pdd-operations.js',
          'services/operation-logger': 'src/main/services/operation-logger.js',
          'services/bidirectional-sync': 'src/main/services/bidirectional-sync.js',
          'services/conflict-resolver': 'src/main/services/conflict-resolver.js',
          'services/analytics-service': 'src/main/services/analytics-service.js',
          'services/backup-manager': 'src/main/services/backup-manager.js',
          'services/settings-manager': 'src/main/services/settings-manager.js',
          'services/theme-manager': 'src/main/services/theme-manager.js',
          'services/time-sync-service': 'src/main/services/time-sync-service.js',
          'services/affiliate-data': 'src/main/services/affiliate-data.js'
        },
        output: {
          entryFileNames: '[name].js'
        }
      }
    }
  },
  preload: {
    plugins: []
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer')
      }
    },
    plugins: [vue()]
  }
})