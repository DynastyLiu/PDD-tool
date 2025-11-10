<template>
  <div class="backup-management">
    <BackupManager />
  </div>
</template>

<script>
import BackupManager from '../components/BackupManager.vue'

export default {
  name: 'BackupManagement',
  components: {
    BackupManager
  }
}
</script>

<style scoped>
.backup-management {
  width: 100%;
  height: 100%;
  padding: 20px;
  background: #f5f5f5;
}
</style>