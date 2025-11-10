<template>
  <div class="operation-logs-view">
    <OperationLogManager />
  </div>
</template>

<script>
import OperationLogManager from '../components/OperationLogManager.vue'

export default {
  name: 'OperationLogs',
  components: {
    OperationLogManager
  }
}
</script>

<style scoped>
.operation-logs-view {
  width: 100%;
  height: 100%;
}
</style>