<template>
  <div class="permission-management-view">
    <PermissionManager />
  </div>
</template>

<script>
import PermissionManager from '../components/PermissionManager.vue'

export default {
  name: 'PermissionManagement',
  components: {
    PermissionManager
  }
}
</script>

<style scoped>
.permission-management-view {
  width: 100%;
  height: 100%;
}
</style>