<template>
  <div class="system-settings-view">
    <SystemSettings />
  </div>
</template>

<script>
import SystemSettings from '../components/SystemSettings.vue'

export default {
  name: 'SystemSettingsView',
  components: {
    SystemSettings
  }
}
</script>

<style scoped>
.system-settings-view {
  width: 100%;
  height: 100%;
  padding: 20px;
  background: #f5f5f5;
}
</style>