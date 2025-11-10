const { ipcRenderer, contextBridge } = require('electron')

// 暴露安全的API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 数据库操作
  db: async (args) => {
    return await ipcRenderer.invoke('db', args)
  },

  // 窗口管理
  openWindow: async (args) => {
    return await ipcRenderer.invoke('openWindow', args)
  },

  closeWindow: async (args) => {
    return await ipcRenderer.invoke('closeWindow', args)
  },

  getMainWindowInfo: async () => {
    return await ipcRenderer.invoke('getMainWindowInfo')
  },

  // HTTP请求
  http: async (args) => {
    return await ipcRenderer.invoke('http', args)
  },

  // Cookie管理
  getCookies: async (args) => {
    return await ipcRenderer.invoke('get_cookies', args)
  },

  setCookies: async (args) => {
    return await ipcRenderer.invoke('set_cookies', args)
  },

  clearSession: async (args) => {
    return await ipcRenderer.invoke('clear_session', args)
  },

  // 文件操作
  uploadFile: async (args) => {
    return await ipcRenderer.invoke('uploadFile', args)
  },

  // 通知
  sendNotification: async (args) => {
    return await ipcRenderer.invoke('send_notification', args)
  },

  // 拼多多相关
  pddLogin: async (args) => {
    return await ipcRenderer.invoke('pdd_login', args)
  },

  pddGetShops: async () => {
    return await ipcRenderer.invoke('pdd_get_shops')
  },

  pddGetShopData: async (args) => {
    return await ipcRenderer.invoke('pdd_get_shop_data', args)
  },

  pddAutoOperation: async (args) => {
    return await ipcRenderer.invoke('pdd_auto_operation', args)
  },

  pddCheckLoginStatus: async (args) => {
    return await ipcRenderer.invoke('pdd_check_login_status', args)
  },

  pddRefreshLogin: async (args) => {
    return await ipcRenderer.invoke('pdd_refresh_login', args)
  },

  pddLogout: async (args) => {
    return await ipcRenderer.invoke('pdd_logout', args)
  },

  pddSyncShopData: async (args) => {
    return await ipcRenderer.invoke('pdd_sync_shop_data', args)
  },

  // 兼容旧名称
  pddSyncShop: async (args) => {
    return await ipcRenderer.invoke('pdd_sync_shop_data', args)
  },

  pddSyncAllShops: async (args) => {
    return await ipcRenderer.invoke('pdd_sync_all_shops', args)
  },

  pddStartAutoSync: async (args) => {
    return await ipcRenderer.invoke('pdd_start_auto_sync', args)
  },

  pddStopAutoSync: async () => {
    return await ipcRenderer.invoke('pdd_stop_auto_sync')
  },

  // 数据导出相关
  exportShopData: async (args) => {
    return await ipcRenderer.invoke('export_shop_data', args)
  },

  exportAllShopsData: async (args) => {
    return await ipcRenderer.invoke('export_all_shops_data', args)
  },

  generateDataReport: async (args) => {
    return await ipcRenderer.invoke('generate_data_report', args)
  },

  openExportFolder: async () => {
    return await ipcRenderer.invoke('open_export_folder')
  },

  getExportHistory: async () => {
    return await ipcRenderer.invoke('get_export_history')
  },

  deleteExportFile: async (args) => {
    return await ipcRenderer.invoke('delete_export_file', args)
  },

  // 拼多多云同步相关
  pddCloudSyncFull: async () => {
    return await ipcRenderer.invoke('pdd_cloud_sync_full')
  },

  pddCloudSyncShop: async (args) => {
    return await ipcRenderer.invoke('pdd_cloud_sync_shop', args)
  },

  pddCloudSyncTrigger: async (args) => {
    return await ipcRenderer.invoke('pdd_cloud_sync_trigger', args)
  },

  pddCloudSyncStatus: async () => {
    return await ipcRenderer.invoke('pdd_cloud_sync_status')
  },

  // 仪表盘概览
  getDashboardSummary: async (args) => {
    return await ipcRenderer.invoke('dashboard_get_summary', args)
  },

  // 店铺窗口控制
  shopWindowCreate: async (args) => {
    return await ipcRenderer.invoke('shop_window_create', args)
  },

  shopWindowClose: async (args) => {
    return await ipcRenderer.invoke('shop_window_close', args)
  },

  shopWindowRefresh: async (args) => {
    return await ipcRenderer.invoke('shop_window_refresh', args)
  },

  shopWindowToggle: async (args) => {
    return await ipcRenderer.invoke('shop_window_toggle', args)
  },

  shopWindowFocus: async (args) => {
    return await ipcRenderer.invoke('shop_window_focus', args)
  },

  shopWindowExecuteOperation: async (args) => {
    return await ipcRenderer.invoke('shop_window_execute_operation', args)
  },

  shopWindowGetInfo: async (args) => {
    return await ipcRenderer.invoke('shop_window_get_info', args)
  },

  shopWindowGetStats: async () => {
    return await ipcRenderer.invoke('shop_window_get_stats')
  },

  // 二维码登录相关
  qrLoginCreateWindow: async (args) => {
    return await ipcRenderer.invoke('qr_login_create_window', args)
  },

  qrLoginCloseWindow: async (args) => {
    return await ipcRenderer.invoke('qr_login_close_window', args)
  },

  qrLoginRefresh: async (args) => {
    return await ipcRenderer.invoke('qr_login_refresh', args)
  },

  qrLoginOpenBrowser: async (args) => {
    return await ipcRenderer.invoke('qr_login_open_browser', args)
  },

  qrLoginGetSession: async (args) => {
    return await ipcRenderer.invoke('qr_login_get_session', args)
  },

  qrLoginGetStats: async () => {
    return await ipcRenderer.invoke('qr_login_get_stats')
  },

  // 应用信息
  getAppInfo: async () => {
    return await ipcRenderer.invoke('get_app_info')
  },

  // 窗口控制
  minimizeWindow: () => {
    ipcRenderer.send('minimize-window')
  },

  maximizeWindow: () => {
    ipcRenderer.send('maximize-window')
  },

  closeWindow: () => {
    ipcRenderer.send('close-window')
  },

  // 事件监听
  onNotification: (callback) => {
    ipcRenderer.on('notification', callback)
  },

  on: (channel, callback) => {
    ipcRenderer.on(channel, callback)
  },

  send: (channel, data) => {
    ipcRenderer.send(channel, data)
  },

  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel)
  },

  // 店铺分组管理相关
  shopGroupCreate: async (args) => {
    return await ipcRenderer.invoke('shop_group_create', args)
  },

  shopGroupGetAll: async () => {
    return await ipcRenderer.invoke('shop_group_get_all')
  },

  shopGroupUpdate: async (args) => {
    return await ipcRenderer.invoke('shop_group_update', args)
  },

  shopGroupDelete: async (args) => {
    return await ipcRenderer.invoke('shop_group_delete', args)
  },

  shopGroupAddShops: async (args) => {
    return await ipcRenderer.invoke('shop_group_add_shops', args)
  },

  shopGroupRemoveShops: async (args) => {
    return await ipcRenderer.invoke('shop_group_remove_shops', args)
  },

  shopGroupGetShops: async (args) => {
    return await ipcRenderer.invoke('shop_group_get_shops', args)
  },

  // 操作日志相关
  operationLogCreate: async (args) => {
    return await ipcRenderer.invoke('operation_log_create', args)
  },

  operationLogGetAll: async (args) => {
    return await ipcRenderer.invoke('operation_log_get_all', args)
  },

  operationLogGetById: async (args) => {
    return await ipcRenderer.invoke('operation_log_get_by_id', args)
  },

  operationLogUpdate: async (args) => {
    return await ipcRenderer.invoke('operation_log_update', args)
  },

  operationLogDelete: async (args) => {
    return await ipcRenderer.invoke('operation_log_delete', args)
  },

  operationLogBatchDelete: async (args) => {
    return await ipcRenderer.invoke('operation_log_batch_delete', args)
  },

  operationLogGetStats: async (args) => {
    return await ipcRenderer.invoke('operation_log_get_stats', args)
  },

  // 权限管理相关
  userCreate: async (args) => {
    return await ipcRenderer.invoke('user_create', args)
  },

  userGetAll: async (args) => {
    return await ipcRenderer.invoke('user_get_all', args)
  },

  userUpdate: async (args) => {
    return await ipcRenderer.invoke('user_update', args)
  },

  userDelete: async (args) => {
    return await ipcRenderer.invoke('user_delete', args)
  },

  roleCreate: async (args) => {
    return await ipcRenderer.invoke('role_create', args)
  },

  roleGetAll: async (args) => {
    return await ipcRenderer.invoke('role_get_all', args)
  },

  roleUpdate: async (args) => {
    return await ipcRenderer.invoke('role_update', args)
  },

  roleDelete: async (args) => {
    return await ipcRenderer.invoke('role_delete', args)
  },

  userRoleAssign: async (args) => {
    return await ipcRenderer.invoke('user_role_assign', args)
  },

  userGetRoles: async (args) => {
    return await ipcRenderer.invoke('user_get_roles', args)
  },

  userCheckPermission: async (args) => {
    return await ipcRenderer.invoke('user_check_permission', args)
  },

  permissionGetAll: async () => {
    return await ipcRenderer.invoke('permission_get_all')
  },

  // ===== 系统设置API =====

  settingsGet: async (args) => {
    return await ipcRenderer.invoke('settings_get', args)
  },

  settingsGetAll: async (args) => {
    return await ipcRenderer.invoke('settings_get_all', args)
  },

  settingsUpdate: async (args) => {
    return await ipcRenderer.invoke('settings_update', args)
  },

  settingsUpdateBatch: async (args) => {
    return await ipcRenderer.invoke('settings_update_batch', args)
  },

  settingsReset: async (args) => {
    return await ipcRenderer.invoke('settings_reset', args)
  },

  settingsExport: async (args) => {
    return await ipcRenderer.invoke('settings_export', args)
  },

  settingsImport: async (args) => {
    return await ipcRenderer.invoke('settings_import', args)
  },

  settingsCategories: async (args) => {
    return await ipcRenderer.invoke('settings_categories', args)
  },

  settingsValidate: async (args) => {
    return await ipcRenderer.invoke('settings_validate', args)
  },

  // ===== 备份管理API =====

  backupCreate: async (args) => {
    return await ipcRenderer.invoke('backup_create', args)
  },

  backupRestore: async (args) => {
    return await ipcRenderer.invoke('backup_restore', args)
  },

  backupList: async (args) => {
    return await ipcRenderer.invoke('backup_list', args)
  },

  backupDelete: async (args) => {
    return await ipcRenderer.invoke('backup_delete', args)
  },

  backupSchedule: async (args) => {
    return await ipcRenderer.invoke('backup_schedule', args)
  },

  backupConfig: async (args) => {
    return await ipcRenderer.invoke('backup_config', args)
  },

  backupCleanup: async (args) => {
    return await ipcRenderer.invoke('backup_cleanup', args)
  },

  // ===== 主题管理API =====

  themeGetAll: async (args) => {
    return await ipcRenderer.invoke('theme_get_all', args)
  },

  themeGetCurrent: async (args) => {
    return await ipcRenderer.invoke('theme_get_current', args)
  },

  themeSwitch: async (args) => {
    return await ipcRenderer.invoke('theme_switch', args)
  },

  themeCreateCustom: async (args) => {
    return await ipcRenderer.invoke('theme_create_custom', args)
  },

  themeUpdateCustom: async (args) => {
    return await ipcRenderer.invoke('theme_update_custom', args)
  },

  themeDeleteCustom: async (args) => {
    return await ipcRenderer.invoke('theme_delete_custom', args)
  },

  themeExport: async (args) => {
    return await ipcRenderer.invoke('theme_export', args)
  },

  themeImport: async (args) => {
    return await ipcRenderer.invoke('theme_import', args)
  },

  themeReset: async (args) => {
    return await ipcRenderer.invoke('theme_reset', args)
  },

  themeGenerateCSS: async (args) => {
    return await ipcRenderer.invoke('theme_generate_css', args)
  },

  themeGetCSS: async (args) => {
    return await ipcRenderer.invoke('theme_get_css', args)
  },

  // ===== 自动化操作API =====

  automationGetOperations: async (args) => {
    return await ipcRenderer.invoke('automation_get_operations', args)
  },

  automationGetOperationDetails: async (args) => {
    return await ipcRenderer.invoke('automation_get_operation_details', args)
  },

  automationExecute: async (args) => {
    return await ipcRenderer.invoke('automation_execute', args)
  },

  automationExecuteBatch: async (args) => {
    return await ipcRenderer.invoke('automation_execute_batch', args)
  },

  automationStop: async (args) => {
    return await ipcRenderer.invoke('automation_stop', args)
  },

  automationGetHistory: async (args) => {
    return await ipcRenderer.invoke('automation_get_history', args)
  },

  automationValidateParams: async (args) => {
    return await ipcRenderer.invoke('automation_validate_params', args)
  },

  // ===== 操作日志API =====

  operationLogQuery: async (args) => {
    return await ipcRenderer.invoke('operation_log_query', args)
  },

  operationLogGetStats: async (args) => {
    return await ipcRenderer.invoke('operation_log_get_stats', args)
  },

  operationLogDelete: async (args) => {
    return await ipcRenderer.invoke('operation_log_delete', args)
  },

  operationLogBatchDelete: async (args) => {
    return await ipcRenderer.invoke('operation_log_batch_delete', args)
  },

  operationLogCleanup: async (args) => {
    return await ipcRenderer.invoke('operation_log_cleanup', args)
  },

  operationLogExport: async (args) => {
    return await ipcRenderer.invoke('operation_log_export', args)
  },

  operationLogUserAction: async (args) => {
    return await ipcRenderer.invoke('operation_log_user_action', args)
  },

  operationLogSystemAction: async (args) => {
    return await ipcRenderer.invoke('operation_log_system_action', args)
  },

  operationLogGetCacheStatus: async () => {
    return await ipcRenderer.invoke('operation_log_get_cache_status')
  },

  operationLogSetPersistence: async (args) => {
    return await ipcRenderer.invoke('operation_log_set_persistence', args)
  },

  // ===== 双向数据同步API =====

  bidirectionalSyncGetStatus: async () => {
    return await ipcRenderer.invoke('bidirectional_sync_get_status')
  },

  bidirectionalSyncTrigger: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_trigger', args)
  },

  bidirectionalSyncUpdateConfig: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_update_config', args)
  },

  bidirectionalSyncGetConflicts: async () => {
    return await ipcRenderer.invoke('bidirectional_sync_get_conflicts')
  },

  bidirectionalSyncResolveConflict: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_resolve_conflict', args)
  },

  bidirectionalSyncStartAuto: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_start_auto', args)
  },

  bidirectionalSyncStopAuto: async () => {
    return await ipcRenderer.invoke('bidirectional_sync_stop_auto')
  },

  bidirectionalSyncCleanup: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_cleanup', args)
  },

  bidirectionalSyncGetStatistics: async () => {
    return await ipcRenderer.invoke('bidirectional_sync_get_statistics')
  },

  bidirectionalSyncResetStatistics: async () => {
    return await ipcRenderer.invoke('bidirectional_sync_reset_statistics')
  },

  bidirectionalSyncDetectConflicts: async (args) => {
    return await ipcRenderer.invoke('bidirectional_sync_detect_conflicts', args)
  },

  // ===== 冲突解决API =====

  conflictAnalyze: async (args) => {
    return await ipcRenderer.invoke('conflict_analyze', args)
  },

  conflictIntelligentMerge: async (args) => {
    return await ipcRenderer.invoke('conflict_intelligent_merge', args)
  },

  conflictApplyCustomRules: async (args) => {
    return await ipcRenderer.invoke('conflict_apply_custom_rules', args)
  },

  conflictValidateResolution: async (args) => {
    return await ipcRenderer.invoke('conflict_validate_resolution', args)
  },

  conflictGenerateReport: async (args) => {
    return await ipcRenderer.invoke('conflict_generate_report', args)
  },

  conflictGetHistory: async (args) => {
    return await ipcRenderer.invoke('conflict_get_history', args)
  },

  conflictCleanupHistory: async (args) => {
    return await ipcRenderer.invoke('conflict_cleanup_history', args)
  },

  conflictGetStrategyStatistics: async () => {
    return await ipcRenderer.invoke('conflict_get_strategy_statistics')
  },

  conflictBatchResolve: async (args) => {
    return await ipcRenderer.invoke('conflict_batch_resolve', args)
  },

  // 兜底调用
  invoke: async (channel, args) => {
    return await ipcRenderer.invoke(channel, args)
  }
})

console.log('拼多多工具箱预加载脚本已加载')
