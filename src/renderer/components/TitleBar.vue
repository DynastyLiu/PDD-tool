<template>
  <div class="title-bar">
    <div class="title-bar-left">
      <div class="app-logo">
        <img src="./assets/logo.svg" alt="Logo" />
      </div>
      <div class="app-title">{{ title }}</div>
    </div>
    <div class="title-bar-right">
      <div class="title-bar-controls">
        <div class="control-btn minimize" @click="minimizeWindow">
          <span>−</span>
        </div>
        <div class="control-btn maximize" @click="maximizeWindow">
          <span>{{ isMaximized ? '□' : '□' }}</span>
        </div>
        <div class="control-btn close" @click="closeWindow">
          <span>×</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAppStore } from '../store'

const appStore = useAppStore()
const title = ref('拼多多工具箱')
const isMaximized = ref(false)

onMounted(async () => {
  try {
    const appInfo = await window.electronAPI.getAppInfo()
    title.value = `拼多多工具箱 V${appInfo.version}`
    appStore.setVersion(appInfo.version)

    const windowInfo = await window.electronAPI.getMainWindowInfo()
    isMaximized.value = windowInfo.isMaximized
    appStore.setIsMaximized(windowInfo.isMaximized)
  } catch (error) {
    console.error('获取应用信息失败:', error)
  }
})

const minimizeWindow = () => {
  window.electronAPI.minimizeWindow()
}

const maximizeWindow = async () => {
  window.electronAPI.maximizeWindow()
  isMaximized.value = !isMaximized.value
  appStore.setIsMaximized(isMaximized.value)
}

const closeWindow = () => {
  window.electronAPI.closeWindow()
}
</script>

<style scoped>
.title-bar {
  height: 40px;
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  user-select: none;
  -webkit-app-region: drag;
}

.title-bar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-logo {
  width: 24px;
  height: 24px;
  background: white;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  color: #1890ff;
  font-size: 12px;
}

.app-title {
  color: white;
  font-size: 14px;
  font-weight: 500;
}

.title-bar-right {
  display: flex;
  align-items: center;
}

.title-bar-controls {
  display: flex;
  align-items: center;
  gap: 1px;
}

.control-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease;
  -webkit-app-region: no-drag;
  color: white;
  font-size: 16px;
  font-weight: 300;
}

.control-btn:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.control-btn.minimize:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.control-btn.maximize:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.control-btn.close:hover {
  background-color: #ff4757;
}

.control-btn span {
  display: block;
  line-height: 1;
}
</style>