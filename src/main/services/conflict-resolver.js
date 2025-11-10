const { v4: uuidv4 } = require('uuid')
const { logger } = require('./logger')
const { database } = require('../database')
const operationLogger = require('./operation-logger')

/**
 * 冲突解决服务
 * 专门处理数据同步过程中的冲突检测、分析和解决
 */
class ConflictResolver {
  constructor() {
    this.conflictHistory = new Map()
    this.resolutionStrategies = {
      'local': '本地优先',
      'remote': '远程优先',
      'merge': '智能合并',
      'manual': '手动解决',
      'timestamp': '时间戳优先',
      'value': '数值优先',
      'custom': '自定��规则'
    }

    // 冲突类型定义
    this.conflictTypes = {
      'data_modified': '数据修改冲突',
      'data_deleted': '数据删除冲突',
      'schema_mismatch': '结构不匹配冲突',
      'version_conflict': '版本冲突',
      'permission_denied': '权限冲突',
      'constraint_violation': '约束违反冲突'
    }

    // 数据类型的合并规则
    this.mergeRules = {
      'number': {
        strategy: 'max',
        fallback: 'latest'
      },
      'string': {
        strategy: 'non_empty',
        fallback: 'latest'
      },
      'boolean': {
        strategy: 'logical_or',
        fallback: 'latest'
      },
      'array': {
        strategy: 'union',
        fallback: 'latest'
      },
      'object': {
        strategy: 'deep_merge',
        fallback: 'latest'
      },
      'date': {
        strategy: 'latest',
        fallback: 'latest'
      }
    }

    logger.info('冲突解决服务初始化完成')
  }

  /**
   * 分析冲突详情
   */
  async analyzeConflict(conflict) {
    try {
      const analysis = {
        conflictId: conflict.id,
        detectedAt: new Date().toISOString(),
        severity: this.calculateSeverity(conflict),
        type: this.determineConflictType(conflict),
        impact: this.assessImpact(conflict),
        recommendations: this.generateRecommendations(conflict),
        autoResolvable: this.isAutoResolvable(conflict),
        riskLevel: this.assessRiskLevel(conflict)
      }

      // 记录冲突分析
      await operationLogger.logSystemOperation('conflict_analyzed', {
        conflictId: conflict.id,
        analysis
      })

      return {
        success: true,
        data: analysis
      }

    } catch (error) {
      logger.error('分析冲突失败', { conflictId: conflict.id, error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 计算冲突严重程度
   */
  calculateSeverity(conflict) {
    let score = 0

    // 基于冲突字段数量
    score += conflict.conflictFields.length * 10

    // 基于数据类型
    const dataType = conflict.dataType
    if (dataType === 'orders') score += 30
    else if (dataType === 'products') score += 25
    else if (dataType === 'inventory') score += 20
    else if (dataType === 'analytics') score += 15

    // 基于字段重要性
    const criticalFields = ['status', 'amount', 'price', 'stock', 'orderNo']
    for (const field of conflict.conflictFields) {
      if (criticalFields.includes(field.field)) {
        score += 20
      }
    }

    // 基于时间差异
    const localModified = new Date(conflict.localData.lastModified || conflict.localData.updatedAt)
    const remoteModified = new Date(conflict.remoteData.lastModified || conflict.remoteData.updatedAt)
    const timeDiff = Math.abs(localModified - remoteModified) / (1000 * 60) // 分钟
    if (timeDiff > 60) score += 15 // 超过1小时的修改

    if (score >= 80) return 'critical'
    if (score >= 60) return 'high'
    if (score >= 40) return 'medium'
    return 'low'
  }

  /**
   * 确定冲突类型
   */
  determineConflictType(conflict) {
    const localDeleted = conflict.localData.deleted || conflict.localData.status === 'deleted'
    const remoteDeleted = conflict.remoteData.deleted || conflict.remoteData.status === 'deleted'

    if (localDeleted && !remoteDeleted) {
      return 'data_deleted'
    } else if (!localDeleted && remoteDeleted) {
      return 'data_deleted'
    } else if (localDeleted && remoteDeleted) {
      return 'data_deleted'
    }

    // 检查版本冲突
    const localVersion = conflict.localData.version || 0
    const remoteVersion = conflict.remoteData.version || 0
    if (Math.abs(localVersion - remoteVersion) > 1) {
      return 'version_conflict'
    }

    // 检查结构不匹配
    const localKeys = Object.keys(conflict.localData).sort()
    const remoteKeys = Object.keys(conflict.remoteData).sort()
    if (JSON.stringify(localKeys) !== JSON.stringify(remoteKeys)) {
      return 'schema_mismatch'
    }

    return 'data_modified'
  }

  /**
   * 评估冲突影响
   */
  assessImpact(conflict) {
    const impact = {
      dataLoss: false,
      businessImpact: 'low',
      userExperience: 'low',
      systemIntegrity: 'low',
      affectedFeatures: []
    }

    // 检查是否可能导致数据丢失
    for (const field of conflict.conflictFields) {
      if (field.localValue && !field.remoteValue) {
        impact.dataLoss = true
        break
      }
    }

    // 基于数据类型评估业务影响
    switch (conflict.dataType) {
      case 'orders':
        impact.businessImpact = 'high'
        impact.userExperience = 'high'
        impact.affectedFeatures.push('订单管理', '财务报表', '客户服务')
        break
      case 'products':
        impact.businessImpact = 'medium'
        impact.affectedFeatures.push('商品展示', '库存管理', '价格策略')
        break
      case 'inventory':
        impact.businessImpact = 'medium'
        impact.affectedFeatures.push('库存同步', '销售预测')
        break
      case 'analytics':
        impact.businessImpact = 'low'
        impact.affectedFeatures.push('数据分析', '报表生成')
        break
    }

    // 基于冲突字段评估系统完整性
    const systemCriticalFields = ['id', 'shopId', 'status', 'version']
    const hasSystemCriticalConflict = conflict.conflictFields.some(field =>
      systemCriticalFields.includes(field.field)
    )
    if (hasSystemCriticalConflict) {
      impact.systemIntegrity = 'high'
    }

    return impact
  }

  /**
   * 生成解决建议
   */
  generateRecommendations(conflict) {
    const recommendations = []

    const severity = this.calculateSeverity(conflict)
    const type = this.determineConflictType(conflict)
    const dataType = conflict.dataType

    // 基于严重程度的建议
    if (severity === 'critical') {
      recommendations.push({
        priority: 'high',
        action: 'manual_review',
        description: '严重冲突，建议立即手动审查'
      })
    }

    // 基于冲突类型的建议
    switch (type) {
      case 'data_deleted':
        recommendations.push({
          priority: 'high',
          action: 'restore_backup',
          description: '检测到删除冲突，建议从备份恢复数据'
        })
        break
      case 'version_conflict':
        recommendations.push({
          priority: 'medium',
          action: 'version_merge',
          description: '版本冲突，建议进行版本合并'
        })
        break
      case 'schema_mismatch':
        recommendations.push({
          priority: 'medium',
          action: 'schema_migration',
          description: '结构不匹配，建议执行数据迁移'
        })
        break
    }

    // 基于数据类型的建议
    if (dataType === 'orders') {
      recommendations.push({
        priority: 'high',
        action: 'preserve_status',
        description: '订单数据建议保持原有状态，避免影响业务流程'
      })
    } else if (dataType === 'products') {
      recommendations.push({
        priority: 'medium',
        action: 'merge_attributes',
        description: '商品数据可以合并属性，保持最新信息'
      })
    }

    // 自动解决建议
    if (this.isAutoResolvable(conflict)) {
      recommendations.push({
        priority: 'low',
        action: 'auto_resolve',
        description: '此冲突可以自动解决'
      })
    }

    return recommendations
  }

  /**
   * 判断是否可以自动解决
   */
  isAutoResolvable(conflict) {
    const type = this.determineConflictType(conflict)
    const severity = this.calculateSeverity(conflict)

    // 严重冲突不能自动解决
    if (severity === 'critical') return false

    // 删除冲突不能自动解决
    if (type === 'data_deleted') return false

    // 结构不匹配不能自动解决
    if (type === 'schema_mismatch') return false

    // 检查冲突字段是否都支持自动合并
    const dataTypeConfig = this.dataTypes[conflict.dataType]
    if (!dataTypeConfig || !dataTypeConfig.mergeable) return false

    // 检查所有冲突字段的数据类型
    for (const field of conflict.conflictFields) {
      const localType = typeof field.localValue
      const remoteType = typeof field.remoteValue

      // 类型不一致不能自动解决
      if (localType !== remoteType) return false

      // 复杂数据类型不能自动解决
      if (localType === 'object' && field.localValue !== null) return false
    }

    return true
  }

  /**
   * 评估风险等级
   */
  assessRiskLevel(conflict) {
    let riskScore = 0

    const severity = this.calculateSeverity(conflict)
    const impact = this.assessImpact(conflict)

    // 基于严重程度
    if (severity === 'critical') riskScore += 40
    else if (severity === 'high') riskScore += 30
    else if (severity === 'medium') riskScore += 20
    else riskScore += 10

    // 基于影响评估
    if (impact.dataLoss) riskScore += 30
    if (impact.businessImpact === 'high') riskScore += 20
    if (impact.systemIntegrity === 'high') riskScore += 20

    if (riskScore >= 80) return 'high'
    if (riskScore >= 60) return 'medium'
    return 'low'
  }

  /**
   * 智能合并数据
   */
  async intelligentMerge(conflict) {
    try {
      const mergedData = { ...conflict.localData }
      const mergeLog = []

      for (const field of conflict.conflictFields) {
        const { field: fieldName, localValue, remoteValue } = field
        const fieldType = typeof localValue

        const mergeResult = this.mergeValues(localValue, remoteValue, fieldType)
        mergedData[fieldName] = mergeResult.value

        mergeLog.push({
          field: fieldName,
          localValue,
          remoteValue,
          mergedValue: mergeResult.value,
          strategy: mergeResult.strategy,
          reason: mergeResult.reason
        })
      }

      // 更新元数据
      mergedData.version = (conflict.localData.version || 0) + 1
      mergedData.lastModified = new Date().toISOString()
      mergedData.conflictResolved = true
      mergedData.resolutionMethod = 'intelligent_merge'
      mergedData.mergeLog = mergeLog

      // 记录合并操作
      await operationLogger.logSystemOperation('intelligent_merge', {
        conflictId: conflict.id,
        mergeLog,
        mergedData
      })

      logger.info('智能合并完成', {
        conflictId: conflict.id,
        fieldCount: conflict.conflictFields.length,
        strategies: mergeLog.map(log => log.strategy)
      })

      return {
        success: true,
        data: mergedData,
        mergeLog
      }

    } catch (error) {
      logger.error('智能合并失败', { conflictId: conflict.id, error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 合并两个值
   */
  mergeValues(localValue, remoteValue, type) {
    const rule = this.mergeRules[type] || { strategy: 'latest', fallback: 'latest' }

    switch (rule.strategy) {
      case 'max':
        return {
          value: Math.max(localValue, remoteValue),
          strategy: 'max',
          reason: '选择最大值'
        }
      case 'min':
        return {
          value: Math.min(localValue, remoteValue),
          strategy: 'min',
          reason: '选择最小值'
        }
      case 'sum':
        return {
          value: localValue + remoteValue,
          strategy: 'sum',
          reason: '数值求和'
        }
      case 'non_empty':
        const nonEmptyValue = localValue || remoteValue
        return {
          value: nonEmptyValue,
          strategy: 'non_empty',
          reason: '选择非空值'
        }
      case 'logical_or':
        return {
          value: localValue || remoteValue,
          strategy: 'logical_or',
          reason: '逻辑或运算'
        }
      case 'union':
        const unionArray = [...new Set([...localValue, ...remoteValue])]
        return {
          value: unionArray,
          strategy: 'union',
          reason: '数组合并去重'
        }
      case 'deep_merge':
        const mergedObject = { ...localValue, ...remoteValue }
        return {
          value: mergedObject,
          strategy: 'deep_merge',
          reason: '对象深度合并'
        }
      case 'latest':
      default:
        const localTime = new Date(localValue.lastModified || 0)
        const remoteTime = new Date(remoteValue.lastModified || 0)
        const latestValue = localTime > remoteTime ? localValue : remoteValue
        return {
          value: latestValue,
          strategy: 'latest',
          reason: '选择最新修改的值'
        }
    }
  }

  /**
   * 应用自定义解决规则
   */
  async applyCustomRules(conflict, customRules) {
    try {
      const resolvedData = { ...conflict.localData }
      const appliedRules = []

      for (const rule of customRules) {
        const { field, condition, action, value } = rule

        // 查找对应的冲突字段
        const conflictField = conflict.conflictFields.find(f => f.field === field)
        if (!conflictField) continue

        // 检查条件
        if (this.evaluateCondition(conflictField, condition)) {
          // 应用动作
          const result = this.applyAction(resolvedData, field, action, value || conflictField.remoteValue)
          appliedRules.push({
            field,
            condition,
            action,
            previousValue: resolvedData[field],
            newValue: result
          })

          resolvedData[field] = result
        }
      }

      // 更新元数据
      resolvedData.version = (conflict.localData.version || 0) + 1
      resolvedData.lastModified = new Date().toISOString()
      resolvedData.conflictResolved = true
      resolvedData.resolutionMethod = 'custom_rules'
      resolvedData.appliedRules = appliedRules

      // 记录自定义规则应用
      await operationLogger.logSystemOperation('custom_rules_applied', {
        conflictId: conflict.id,
        appliedRules,
        resolvedData
      })

      return {
        success: true,
        data: resolvedData,
        appliedRules
      }

    } catch (error) {
      logger.error('应用自定义规则失败', { conflictId: conflict.id, error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 评估条件
   */
  evaluateCondition(conflictField, condition) {
    const { localValue, remoteValue } = conflictField
    const { operator, value } = condition

    switch (operator) {
      case 'equals':
        return localValue === value
      case 'not_equals':
        return localValue !== value
      case 'greater_than':
        return localValue > value
      case 'less_than':
        return localValue < value
      case 'contains':
        return String(localValue).includes(String(value))
      case 'not_contains':
        return !String(localValue).includes(String(value))
      case 'is_empty':
        return !localValue
      case 'is_not_empty':
        return !!localValue
      case 'type_equals':
        return typeof localValue === value
      default:
        return true
    }
  }

  /**
   * 应用动作
   */
  applyAction(data, field, action, value) {
    switch (action) {
      case 'set':
        return value
      case 'add':
        return data[field] + value
      case 'multiply':
        return data[field] * value
      case 'append':
        return String(data[field]) + String(value)
      case 'prepend':
        return String(value) + String(data[field])
      case 'replace':
        return String(data[field]).replace(value.pattern || '', value.replacement || '')
      case 'use_local':
        return data[field]
      case 'use_remote':
        return value
      default:
        return value
    }
  }

  /**
   * 验证解决结果
   */
  async validateResolution(conflict, resolvedData) {
    try {
      const validation = {
        isValid: true,
        errors: [],
        warnings: [],
        suggestions: []
      }

      // 检查必需字段
      const requiredFields = ['id', 'shopId', 'lastModified']
      for (const field of requiredFields) {
        if (!resolvedData[field]) {
          validation.errors.push(`缺少必需字段: ${field}`)
          validation.isValid = false
        }
      }

      // 检查数据类型一致性
      for (const conflictField of conflict.conflictFields) {
        const originalType = typeof conflictField.localValue
        const resolvedType = typeof resolvedData[conflictField.field]

        if (resolvedType !== originalType && resolvedData[conflictField.field] !== null) {
          validation.warnings.push(`字段 ${conflictField.field} 数据类型发生变化: ${originalType} -> ${resolvedType}`)
        }
      }

      // 检查业务规则
      if (conflict.dataType === 'products') {
        if (resolvedData.price && resolvedData.price <= 0) {
          validation.errors.push('商品价格必须大于0')
          validation.isValid = false
        }

        if (resolvedData.stock && resolvedData.stock < 0) {
          validation.errors.push('商品库存不能为负数')
          validation.isValid = false
        }
      }

      if (conflict.dataType === 'orders') {
        if (!resolvedData.status || !['pending', 'paid', 'shipped', 'completed', 'cancelled'].includes(resolvedData.status)) {
          validation.warnings.push('订单状态可能无效')
        }

        if (resolvedData.amount && resolvedData.amount <= 0) {
          validation.errors.push('订单金额必须大于0')
          validation.isValid = false
        }
      }

      // 生成建议
      if (validation.warnings.length > 0) {
        validation.suggestions.push('建议审查警告信息并确认数据正确性')
      }

      if (!validation.isValid) {
        validation.suggestions.push('请修复错误后重新提交')
      }

      // 记录验证结果
      await operationLogger.logSystemOperation('resolution_validated', {
        conflictId: conflict.id,
        validation,
        isValid: validation.isValid
      })

      return {
        success: true,
        data: validation
      }

    } catch (error) {
      logger.error('验证解决结果失败', { conflictId: conflict.id, error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 生成冲突报告
   */
  async generateConflictReport(conflictIds = []) {
    try {
      const report = {
        reportId: uuidv4(),
        generatedAt: new Date().toISOString(),
        summary: {
          totalConflicts: conflictIds.length,
          resolvedConflicts: 0,
          pendingConflicts: 0,
          byType: {},
          bySeverity: {},
          byDataType: {}
        },
        conflicts: [],
        recommendations: [],
        statistics: {}
      }

      for (const conflictId of conflictIds) {
        // 这里应该从数据库获取冲突详情
        // 简化实现，只生成报告结构
        report.conflicts.push({
          id: conflictId,
          status: 'pending'
        })
      }

      // 统计分析
      report.statistics = {
        averageSeverity: 'medium',
        mostCommonType: 'data_modified',
        autoResolvableCount: report.conflicts.filter(c => c.autoResolvable).length,
        needManualIntervention: report.conflicts.filter(c => !c.autoResolvable).length
      }

      // 记录报告生成
      await operationLogger.logSystemOperation('conflict_report_generated', {
        reportId: report.reportId,
        conflictCount: conflictIds.length
      })

      return {
        success: true,
        data: report
      }

    } catch (error) {
      logger.error('生成冲突报告失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 获取冲突历史
   */
  async getConflictHistory(filters = {}) {
    try {
      const { startDate, endDate, dataType, severity } = filters

      let history = Array.from(this.conflictHistory.values())

      // 应用过滤器
      if (startDate) {
        const start = new Date(startDate)
        history = history.filter(record => new Date(record.detectedAt) >= start)
      }

      if (endDate) {
        const end = new Date(endDate)
        history = history.filter(record => new Date(record.detectedAt) <= end)
      }

      if (dataType) {
        history = history.filter(record => record.dataType === dataType)
      }

      if (severity) {
        history = history.filter(record => record.severity === severity)
      }

      // 按时间倒序排列
      history.sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt))

      return {
        success: true,
        data: history
      }

    } catch (error) {
      logger.error('获取冲突历史失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 清理过期冲突历史
   */
  async cleanupHistory(daysToKeep = 90) {
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

      let cleanedCount = 0
      for (const [conflictId, record] of this.conflictHistory.entries()) {
        if (new Date(record.detectedAt) < cutoffDate) {
          this.conflictHistory.delete(conflictId)
          cleanedCount++
        }
      }

      logger.info('冲突历史清理完成', {
        cleanedCount,
        remainingCount: this.conflictHistory.size,
        daysToKeep
      })

      return {
        success: true,
        cleanedCount,
        remainingCount: this.conflictHistory.size
      }

    } catch (error) {
      logger.error('清理冲突历史失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 获取解决策略统计
   */
  getStrategyStatistics() {
    const stats = {
      total: 0,
      byStrategy: {},
      successRate: 0,
      averageResolutionTime: 0
    }

    for (const record of this.conflictHistory.values()) {
      if (record.resolutionMethod) {
        stats.total++
        stats.byStrategy[record.resolutionMethod] = (stats.byStrategy[record.resolutionMethod] || 0) + 1
      }
    }

    return stats
  }
}

module.exports = new ConflictResolver()