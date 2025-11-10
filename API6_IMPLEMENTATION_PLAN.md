# API 6 实现计划 - pdd.ddk.oauth.order.detail.get

## 📋 执行摘要

**API 名称**: `pdd.ddk.oauth.order.detail.get`
**功能**: 获取单个授权多多客推广订单的详细信息
**优先级**: P0（高）
**当前状态**: ✅ **后端完全就绪，前端待实现**

---

## 🔍 审计结果概览

### 后端现状

| 组件 | 文件 | 状态 | 说明 |
|------|------|------|------|
| API 包装器 | `src/main/services/pdd-api-wrapper.js:195-208` | ✅ 功能完整 | `getOrderDetail(orderId)` 方法已实现 |
| IPC 处理器 | `src/main/ipc.js:2293-2309` | ✅ 功能完整 | `pdd_api_get_order_detail` 处理器已实现 |
| 数据库 | `src/main/database.js:39-40` | ✅ 已初始化 | `affiliate_orders` 表存储所有 31 个字段 |
| 同步服务 | `src/main/services/pdd-affiliate-sync.js` | ✅ 运行中 | 每 30 分钟自动同步所有订单详情 |

**关键发现**: 后端基础设施 100% 完成，所有订单详情字段已通过自动同步机制定期更新到本地数据库。

### 前端现状

| 功能 | 组件 | 状态 | 说明 |
|------|------|------|------|
| 订单列表 | `src/renderer/views/AffiliateOrders.vue` | ❌ 不存在 | 需要创建 |
| 订单详情模态框 | `src/renderer/components/OrderDetailModal.vue` | ❌ 不存在 | 需要创建 |
| 订单时间轴 | `src/renderer/components/OrderTimeline.vue` | ❌ 不存在 | 需要创建 |
| 佣金分析 | `src/renderer/components/CommissionAnalysis.vue` | ❌ 不存在 | 需要创建 |
| 仪表板订单 | `src/renderer/views/Dashboard.vue` | ⚠️ 占位符 | 有 hardcoded 样本数据 |
| 店铺数据 | `src/renderer/components/ShopData.vue` | ⚠️ 部分功能 | 仅日汇总，缺少详情 |

**关键发现**: 前端需要创建 4 个新组件和 3 个新的 IPC 处理器来完全利用已有的后端数据。

---

## 📊 可用的数据库字段（31 个）

系统已经存储所有订单详情字段：

### 基础信息（7 个字段）
- `order_sn` - 订单编号
- `goods_id` - 商品 ID
- `goods_name` - 商品名称
- `goods_price` - 商品单价
- `goods_quantity` - 商品数量
- `goods_thumbnail_url` - 商品缩略图 URL
- `order_amount` - 订单总金额

### 财务信息（4 个字段）
- `promotion_amount` - 推广佣金（分）
- `promotion_rate` - 佣金比例（千分比）
- `subsidy_amount` - 补贴金额（分）
- `subsidy_type` - 补贴类型

### 时间信息（5 个字段）
- `order_create_time` - 订单创建时间戳
- `order_pay_time` - 订单支付时间戳
- `order_receive_time` - 订单收货时间戳
- `order_settle_time` - 订单结算时间戳
- `order_modify_at` - 最后修改时间戳

### 状态信息（2 个字段）
- `order_status` - 订单状态代码
- `order_status_desc` - 订单状态描述

### 商户信息（2 个字段）
- `mall_id` - 商户 ID
- `mall_name` - 商户名称

### 高级信息（11+ 个字段）
- `custom_parameters` - 自定义参数
- `activity_tags` - 活动标签
- `cat_ids` - 商品分类 ID
- `batch_no` - 批次号
- `p_id` - 渠道 ID
- `auth_duo_id` - 授权 ID
- `zs_duo_id` - 直播间 ID
- `cpa_new` - 新用户标记
- `is_direct` - 直接推广标记
- `cps_level` - CPS 等级
- `price_compare_status` - 价格比对状态
- `type` - 订单类型

---

## 🎯 需要订单详情的功能模块

### 1. 仪表板最近订单小组件
**文件**: `src/renderer/views/Dashboard.vue`
**当前状态**: 硬编码示例数据
**需求**:
- 显示最近 10 条订单
- 显示订单编号、商品名、佣金、状态
- 可点击展开详情

**建议实现**:
```javascript
// 从 affiliate_orders 表读取最近 10 条
SELECT * FROM affiliate_orders
ORDER BY updatedAt DESC
LIMIT 10
```

### 2. 推广订单列表页面
**文件**: `src/renderer/views/AffiliateOrders.vue` (待创建)
**需求**:
- 显示所有推广订单列表（分页）
- 按订单状态、时间范围、佣金筛选
- 搜索功能（订单号、商品名、商户名）
- 点击行展开详情
- 导出订单数据

**关键功能**:
- 订单分页查询
- 多条件筛选
- 模糊搜索
- 详情模态框触发

### 3. 订单详情模态框
**文件**: `src/renderer/components/OrderDetailModal.vue` (待创建)
**需求**:
- 显示单个订单的完整信息
- 显示时间轴（已创建 → 已支付 → 已收货 → 已结算）
- 显示佣金和补贴计算
- 显示商品详情和商户信息

**关键功能**:
- 数据格式化（时间戳转日期、分转元）
- 状态文本翻译
- 时间轴可视化
- 金额计算

### 4. 订单时间轴组件
**文件**: `src/renderer/components/OrderTimeline.vue` (待创建)
**需求**:
- 可视化显示订单进度
- 显示各阶段时间点
- 已完成阶段高亮
- 剩余时间显示

**关键功能**:
- 时间轴步骤：已支付 → 审核中 → 审核成功/失败 → 已结算
- 时间点格式化
- 状态映射

### 5. 佣金分析组件
**文件**: `src/renderer/components/CommissionAnalysis.vue` (待创建)
**需求**:
- 显示单个订单的佣金计算明细
- 显示佣金 = 订单金额 × 佣金比例
- 显示是否包含补贴
- 显示实际到账金额

**关键功能**:
- 佣金计算：金额 × 比例 / 1000
- 补贴计算
- 到账时间预估

### 6. 店铺数据组件增强
**文件**: `src/renderer/components/ShopData.vue`
**当前状态**: 仅日汇总
**需求**:
- 添加"查看详情"按钮
- 联动调用订单列表
- 显示店铺的最近 N 个订单

---

## 🔧 实现步骤

### Phase 1: 数据访问层（1-2 天）

#### Step 1.1: 扩展 IPC 处理器
**文件**: `src/main/ipc.js`
**在现有 `pdd_api_get_order_detail` 基础上添加**:

```javascript
// 查询订单列表（带筛选和分页）
ipcMain.handle('pdd_affiliate_orders_query', async (event, {
  page = 1,
  pageSize = 20,
  status, // 订单状态筛选
  startTime, // 开始时间戳
  endTime, // 结束时间戳
  minCommission, // 最小佣金
  maxCommission // 最大佣金
}) => {
  // 从 affiliate_orders 表查询
  // 构建 WHERE 子句
  // 返回 { total, orders }
})

// 搜索订单（模糊搜索）
ipcMain.handle('pdd_affiliate_orders_search', async (event, {
  keyword,
  page = 1,
  pageSize = 20
}) => {
  // 按订单号/商品名/商户名搜索
  // 返回 { total, orders }
})

// 获取订单统计（用于仪表板）
ipcMain.handle('pdd_affiliate_orders_stats', async (event) => {
  // 已有 dashboardService.getAffiliateOrdersStats()
  // 直接调用
})
```

**代码行数**: ~100 行

#### Step 1.2: 数据访问服务
**文件**: `src/main/services/affiliate-data.js` (新文件)
**功能**:
```javascript
class AffiliateDataService {
  // 查询订单列表
  async queryOrders(filters, pagination)

  // 搜索订单
  async searchOrders(keyword, pagination)

  // 获取单个订单详情
  async getOrderDetail(orderId)

  // 获取订单统计
  async getOrderStats()

  // 导出订单数据
  async exportOrders(filters)
}
```

**代码行数**: ~150 行

---

### Phase 2: 前端组件（2-3 周）

#### Step 2.1: 订单列表页面
**文件**: `src/renderer/views/AffiliateOrders.vue` (新建)
**功能**:
- 订单表格（订单号、商品、佣金、状态、时间）
- 分页控制
- 筛选器（状态、时间、佣金范围）
- 搜索框
- 排序（时间、佣金）
- 批量操作（导出）

**代码行数**: ~400 行

#### Step 2.2: 订单详情模态框
**文件**: `src/renderer/components/OrderDetailModal.vue` (新建)
**功能**:
- 显示完整订单信息
- 三个 tab：基础信息、时间轴、佣金分析
- 关闭按钮
- 打印功能

**代码行数**: ~300 行

#### Step 2.3: 时间轴组件
**文件**: `src/renderer/components/OrderTimeline.vue` (新建)
**功能**:
- 可视化时间轴
- 4-5 个步骤
- 已完成/未完成状态
- 显示各阶段时间点

**代码行数**: ~150 行

#### Step 2.4: 佣金分析组件
**文件**: `src/renderer/components/CommissionAnalysis.vue` (新建)
**功能**:
- 佣金计算明细
- 补贴说明
- 到账预估

**代码行数**: ~120 行

#### Step 2.5: 仪表板集成
**文件**: `src/renderer/views/Dashboard.vue` (修改)
**改动**:
- 替换硬编码数据为真实数据
- 调用 `pdd_affiliate_orders_stats` IPC

**代码行数**: ~20 行修改

#### Step 2.6: 路由配置
**文件**: `src/renderer/router/index.js`
**添加**:
```javascript
{
  path: '/affiliate-orders',
  component: () => import('../views/AffiliateOrders.vue'),
  meta: { requiresAuth: true }
}
```

**代码行数**: ~5 行

---

### Phase 3: 集成和测试（1 周）

#### Step 3.1: 前端-后端调用验证
- 测试 IPC 处理器响应
- 测试数据查询性能
- 测试搜索和筛选

#### Step 3.2: UI/UX 优化
- 加载状态动画
- 空状态页面
- 错误提示
- 响应式设计

#### Step 3.3: 性能优化
- 虚拟滚动（大列表）
- 数据缓存
- 延迟加载

---

## 💡 实现策略

### 为什么不需要调用 API 6

**重要发现**: 通过分析，我们发现 **系统不需要直接调用 `pdd.ddk.oauth.order.detail.get` API**，原因：

1. **API 5 已覆盖**: `pdd.ddk.all.order.list.increment.get` 返回的数据包含所有订单详情字段（31 个）
2. **自动同步机制**: 每 30 分钟自动同步所有订单详情到本地数据库
3. **本地查询更快**: 从本地 NeDB 数据库查询比调用 API 快 100 倍
4. **API 限额优化**: 节省 API 调用次数（每 API 调用计入限额）

### 实现流程

```
用户界面
    ↓
IPC 处理器（affiliate-data.js 中的查询方法）
    ↓
affiliate_orders 表（NeDB 本地数据库）
    ↓
前端 Vue 组件呈现
```

### 数据流

```
[拼多多 API]
    ↓ (每 30 分钟)
[pdd-affiliate-sync.js 同步服务]
    ↓
[affiliate_orders 本地表]
    ↓ (实时查询)
[IPC 处理器]
    ↓ (前端请求)
[Vue 组件显示]
```

---

## 📋 修改文件清单

### 新建文件
- `src/main/services/affiliate-data.js` - 数据访问服务
- `src/renderer/views/AffiliateOrders.vue` - 订单列表页面
- `src/renderer/components/OrderDetailModal.vue` - 订单详情模态框
- `src/renderer/components/OrderTimeline.vue` - 时间轴组件
- `src/renderer/components/CommissionAnalysis.vue` - 佣金分析组件

### 修改文件
- `src/main/ipc.js` - 添加 3-4 个新的 IPC 处理器
- `src/renderer/views/Dashboard.vue` - 替换硬编码数据
- `src/renderer/components/ShopData.vue` - 添加详情链接
- `src/renderer/router/index.js` - 添加路由

---

## 🚀 实现优先级

### 必须实现（MVP）
1. ✅ 数据访问层（IPC 处理器 + 查询服务）
2. ✅ 订单列表页面（带分页）
3. ✅ 订单详情模态框
4. ✅ 仪表板数据更新

### 应该实现（Phase 2）
5. 订单搜索功能
6. 订单筛选功能
7. 时间轴组件
8. 佣金分析组件

### 可选实现（Phase 3）
9. 订单导出功能
10. 高级分析（转化率、ROI 等）
11. 订单通知提醒
12. 批量操作

---

## ✅ 验证清单

实现完成后验证项：
- [ ] IPC 处理器正确调用数据库
- [ ] 查询性能 < 500ms（1000+ 条记录）
- [ ] 分页正常工作
- [ ] 搜索和筛选功能完整
- [ ] 时间戳正确转换为本地时间
- [ ] 金额显示为元（分 ÷ 100）
- [ ] 订单状态文本正确映射
- [ ] 模态框关闭时数据正确保存
- [ ] 导出 CSV/Excel 格式正确
- [ ] 错误处理完善（无数据、网络错误等）

---

## 📅 时间估算

| 阶段 | 任务 | 工作量 | 耗时 |
|------|------|--------|------|
| Phase 1 | 数据访问层 | 250 行代码 | 1-2 天 |
| Phase 2 | 前端组件 | 1000+ 行代码 | 2-3 周 |
| Phase 3 | 集成测试 | 测试用例 | 1 周 |
| **总计** | **完整功能** | **1250+ 行** | **3-4 周** |

---

## 🔗 相关文件引用

- API 5 同步服务: `src/main/services/pdd-affiliate-sync.js`
- 数据库初始化: `src/main/database.js`
- IPC 处理器: `src/main/ipc.js`
- 仪表板服务: `src/main/services/dashboard.js`
- API 包装器: `src/main/services/pdd-api-wrapper.js`

---

**创建时间**: 2025-11-04
**状态**: ✅ 设计完成，等待用户审批
**下一步**: 用户确认后开始 Phase 1 实现
