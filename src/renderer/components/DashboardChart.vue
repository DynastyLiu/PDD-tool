<template>
  <div class="dashboard-chart">
    <div class="chart-header">
      <h3>{{ title }}</h3>
      <div class="chart-actions" v-if="showActions">
        <el-select v-model="selectedPeriod" @change="onPeriodChange" size="small">
          <el-option label="7天" value="7d" />
          <el-option label="30天" value="30d" />
          <el-option label="90天" value="90d" />
        </el-select>
        <el-button @click="refreshChart" size="small">
          <el-icon><Refresh /></el-icon>
        </el-button>
      </div>
    </div>
    <div class="chart-container" ref="chartContainer" :style="{ height: height }"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick, inject } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'

const props = defineProps({
  title: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    validator: (value) => ['line', 'bar', 'pie', 'area'].includes(value)
  },
  data: {
    type: Array,
    default: () => []
  },
  height: {
    type: String,
    default: '300px'
  },
  showActions: {
    type: Boolean,
    default: true
  },
  options: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['period-change', 'refresh'])

const chartContainer = ref(null)
const selectedPeriod = ref('7d')
let chartInstance = null

// 使用父组件提供的echarts实例
const echarts = inject('echarts')

onMounted(async () => {
  await nextTick()
  if (echarts) {
    initChart()
  }
})

onUnmounted(() => {
  if (chartInstance) {
    chartInstance.dispose()
    chartInstance = null
  }
})

watch(() => props.data, () => {
  if (chartInstance) {
    updateChart()
  }
}, { deep: true })


const initChart = () => {
  if (!chartContainer.value || !echarts) {
    return
  }

  chartInstance = echarts.init(chartContainer.value)
  updateChart()

  // 响应式调整
  const resizeObserver = new ResizeObserver(() => {
    if (chartInstance) {
      chartInstance.resize()
    }
  })
  resizeObserver.observe(chartContainer.value)
}

const updateChart = () => {
  if (!chartInstance || !props.data.length) {
    return
  }

  const option = generateChartOption()
  chartInstance.setOption(option, true)
}

const generateChartOption = () => {
  const baseOption = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: '#e1e1e1',
      borderWidth: 1,
      textStyle: {
        color: '#333'
      },
      axisPointer: {
        type: 'cross',
        crossStyle: {
          color: '#999'
        }
      }
    },
    legend: {
      data: getLegendData(),
      bottom: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      containLabel: true
    },
    toolbox: {
      feature: {
        saveAsImage: {
          title: '保存图片'
        },
        dataZoom: {
          title: {
            zoom: '区域缩放',
            back: '区域缩放还原'
          }
        }
      },
      right: 10
    }
  }

  const specificOption = getSpecificOption()

  return {
    ...baseOption,
    ...specificOption,
    ...props.options
  }
}

const getLegendData = () => {
  switch (props.type) {
    case 'line':
    case 'bar':
    case 'area':
      return props.data.length > 0 ? Object.keys(props.data[0]).filter(key => key !== 'date') : []
    case 'pie':
      return props.data.map(item => item.name)
    default:
      return []
  }
}

const getSpecificOption = () => {
  switch (props.type) {
    case 'line':
      return getLineOption()
    case 'bar':
      return getBarOption()
    case 'pie':
      return getPieOption()
    case 'area':
      return getAreaOption()
    default:
      return {}
  }
}

const getLineOption = () => {
  const xAxisData = props.data.map(item => item.date)
  const series = getLegendData().map(name => ({
    name,
    type: 'line',
    smooth: true,
    symbol: 'circle',
    symbolSize: 6,
    data: props.data.map(item => item[name]),
    itemStyle: {
      color: getColor(name)
    },
    areaStyle: {
      opacity: 0.1
    }
  }))

  return {
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: xAxisData,
      axisLine: {
        lineStyle: {
          color: '#e1e1e1'
        }
      },
      axisLabel: {
        color: '#666'
      }
    },
    yAxis: {
      type: 'value',
      axisLine: {
        lineStyle: {
          color: '#e1e1e1'
        }
      },
      axisLabel: {
        color: '#666',
        formatter: (value) => formatYAxisValue(value)
      },
      splitLine: {
        lineStyle: {
          color: '#f0f0f0'
        }
      }
    },
    series
  }
}

const getBarOption = () => {
  const xAxisData = props.data.map(item => item.date)
  const series = getLegendData().map(name => ({
    name,
    type: 'bar',
    data: props.data.map(item => item[name]),
    itemStyle: {
      color: getColor(name)
    },
    emphasis: {
      itemStyle: {
        shadowBlur: 10,
        shadowOffsetX: 0,
        shadowColor: 'rgba(0, 0, 0, 0.5)'
      }
    }
  }))

  return {
    xAxis: {
      type: 'category',
      data: xAxisData,
      axisLine: {
        lineStyle: {
          color: '#e1e1e1'
        }
      },
      axisLabel: {
        color: '#666'
      }
    },
    yAxis: {
      type: 'value',
      axisLine: {
        lineStyle: {
          color: '#e1e1e1'
        }
      },
      axisLabel: {
        color: '#666',
        formatter: (value) => formatYAxisValue(value)
      },
      splitLine: {
        lineStyle: {
          color: '#f0f0f0'
        }
      }
    },
    series
  }
}

const getPieOption = () => {
  return {
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: '18',
          fontWeight: 'bold'
        }
      },
      labelLine: {
        show: false
      },
      data: props.data.map((item, index) => ({
        value: item.value,
        name: item.name,
        itemStyle: {
          color: getPaletteColor(index)
        }
      }))
    }]
  }
}

const getAreaOption = () => {
  const option = getLineOption()

  // 为面积图添加areaStyle
  option.series.forEach(series => {
    series.areaStyle = {
      opacity: 0.3,
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        {
          offset: 0,
          color: series.itemStyle.color
        },
        {
          offset: 1,
          color: 'rgba(255, 255, 255, 0.1)'
        }
      ])
    }
  })

  return option
}

const getColor = (name) => {
  const colors = [
    '#1890ff', '#52c41a', '#faad14', '#f5222d',
    '#722ed1', '#13c2c2', '#eb2f96', '#fa541c',
    '#a0d911', '#1890ff', '#52c41a', '#faad14'
  ]

  const index = name.charCodeAt(0) % colors.length
  return colors[index]
}

const getPaletteColor = (index) => {
  const colors = [
    '#1890ff', '#52c41a', '#faad14', '#f5222d',
    '#722ed1', '#13c2c2', '#eb2f96', '#fa541c',
    '#a0d911', '#1890ff', '#52c41a', '#faad14'
  ]

  return colors[index % colors.length]
}

const formatYAxisValue = (value) => {
  if (value >= 10000) {
    return (value / 10000).toFixed(1) + '万'
  } else if (value >= 1000) {
    return (value / 1000).toFixed(1) + 'k'
  }
  return value.toString()
}

const onPeriodChange = (period) => {
  emit('period-change', period)
}

const refreshChart = () => {
  emit('refresh')
  ElMessage.info('正在刷新图表数据...')
}

// 公开方法供父组件调用
defineExpose({
  refreshChart,
  updateChart,
  resizeChart: () => {
    if (chartInstance) {
      chartInstance.resize()
    }
  }
})
</script>

<style scoped>
.dashboard-chart {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: box-shadow 0.3s;
}

.dashboard-chart:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.chart-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.chart-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.chart-container {
  width: 100%;
  min-height: 300px;
  position: relative;
}

/* 加载状态 */
.chart-container::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s, visibility 0.3s;
}

.chart-container.loading::before {
  opacity: 1;
  visibility: visible;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .dashboard-chart {
    padding: 15px;
  }

  .chart-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .chart-actions {
    width: 100%;
    justify-content: space-between;
  }
}
</style>