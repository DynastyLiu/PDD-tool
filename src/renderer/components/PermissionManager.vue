<template>
  <div class="permission-manager">
    <!-- 页面头部 -->
    <div class="permission-header">
      <h2>权限管理</h2>
      <div class="header-actions">
        <el-button @click="refreshData" :loading="loading">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <!-- 标签页 -->
    <el-tabs v-model="activeTab" type="card" class="permission-tabs">
      <!-- 用户管理 -->
      <el-tab-pane label="用户管理" name="users">
        <div class="tab-content">
          <div class="tab-header">
            <el-button type="primary" @click="showCreateUserDialog = true">
              <el-icon><Plus /></el-icon>
              创建用户
            </el-button>
            <div class="search-box">
              <el-input
                v-model="userSearchText"
                placeholder="搜索用户名"
                style="width: 300px"
                @input="searchUsers"
              >
                <template #prefix>
                  <el-icon><Search /></el-icon>
                </template>
              </el-input>
            </div>
          </div>

          <el-table :data="users" v-loading="loading" stripe>
            <el-table-column prop="username" label="用户名" width="150" />
            <el-table-column prop="displayName" label="显示名称" width="150" />
            <el-table-column prop="email" label="邮箱" width="200" />
            <el-table-column prop="phone" label="电话" width="150" />
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="getUserStatusType(row.status)">
                  {{ getUserStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="创建时间" width="160">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>
            <el-table-column prop="lastLoginAt" label="最后登录" width="160">
              <template #default="{ row }">
                {{ row.lastLoginAt ? formatDateTime(row.lastLoginAt) : '从未登录' }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="editUser(row)">
                  <el-icon><Edit /></el-icon>
                  编辑
                </el-button>
                <el-button type="info" link size="small" @click="manageUserRoles(row)">
                  <el-icon><UserFilled /></el-icon>
                  角色
                </el-button>
                <el-button type="danger" link size="small" @click="deleteUser(row)">
                  <el-icon><Delete /></el-icon>
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination-wrapper">
            <el-pagination
              v-model:current-page="userPagination.currentPage"
              v-model:page-size="userPagination.pageSize"
              :page-sizes="[20, 50, 100]"
              :total="userPagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              @size-change="handleUserSizeChange"
              @current-change="handleUserCurrentChange"
            />
          </div>
        </div>
      </el-tab-pane>

      <!-- 角色管理 -->
      <el-tab-pane label="角色管理" name="roles">
        <div class="tab-content">
          <div class="tab-header">
            <el-button type="primary" @click="showCreateRoleDialog = true">
              <el-icon><Plus /></el-icon>
              创建角色
            </el-button>
          </div>

          <el-table :data="roles" v-loading="loading" stripe>
            <el-table-column prop="name" label="角色名称" width="200" />
            <el-table-column prop="description" label="描述" min-width="200" />
            <el-table-column prop="permissions" label="权限数量" width="120">
              <template #default="{ row }">
                <el-tag>{{ (row.permissions || []).length }} 个权限</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="row.status === 'active' ? 'success' : 'danger'">
                  {{ row.status === 'active' ? '启用' : '禁用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="创建时间" width="160">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="editRole(row)">
                  <el-icon><Edit /></el-icon>
                  编辑
                </el-button>
                <el-button type="info" link size="small" @click="viewRolePermissions(row)">
                  <el-icon><View /></el-icon>
                  权限
                </el-button>
                <el-button type="danger" link size="small" @click="deleteRole(row)">
                  <el-icon><Delete /></el-icon>
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- 权限列表 -->
      <el-tab-pane label="权限列表" name="permissions">
        <div class="tab-content">
          <div class="permission-list">
            <div v-for="module in groupedPermissions" :key="module.name" class="permission-module">
              <h4>{{ getModuleName(module.name) }}</h4>
              <el-table :data="module.permissions" stripe size="small">
                <el-table-column prop="name" label="权限名称" width="150" />
                <el-table-column prop="id" label="权限ID" width="200" />
                <el-table-column prop="description" label="描述" min-width="200" />
              </el-table>
            </div>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 创建/编辑用户对话框 -->
    <el-dialog
      v-model="showCreateUserDialog"
      :title="editingUser ? '编辑用户' : '创建用户'"
      width="500px"
      :destroy-on-close="true"
    >
      <el-form :model="userForm" :rules="userFormRules" ref="userFormRef" label-width="80px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="userForm.username" :disabled="!!editingUser" />
        </el-form-item>
        <el-form-item label="密码" prop="password" v-if="!editingUser">
          <el-input v-model="userForm.password" type="password" show-password />
        </el-form-item>
        <el-form-item label="显示名称" prop="displayName">
          <el-input v-model="userForm.displayName" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="userForm.email" />
        </el-form-item>
        <el-form-item label="电话" prop="phone">
          <el-input v-model="userForm.phone" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="userForm.status" style="width: 100%">
            <el-option label="启用" value="active" />
            <el-option label="禁用" value="inactive" />
            <el-option label="锁定" value="locked" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateUserDialog = false">取消</el-button>
        <el-button type="primary" @click="saveUser" :loading="saving">
          {{ editingUser ? '更新' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 创建/编辑角色对话框 -->
    <el-dialog
      v-model="showCreateRoleDialog"
      :title="editingRole ? '编辑角色' : '创建角色'"
      width="600px"
      :destroy-on-close="true"
    >
      <el-form :model="roleForm" :rules="roleFormRules" ref="roleFormRef" label-width="80px">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="roleForm.name" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input v-model="roleForm.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="roleForm.status" style="width: 100%">
            <el-option label="启用" value="active" />
            <el-option label="禁用" value="inactive" />
          </el-select>
        </el-form-item>
        <el-form-item label="权限">
          <div class="permission-select">
            <div v-for="module in groupedPermissions" :key="module.name" class="permission-group">
              <el-checkbox
                :indeterminate="getModuleIndeterminate(module)"
                :model-value="getModuleCheckAll(module)"
                @change="handleModuleCheckAllChange(module, $event)"
              >
                {{ getModuleName(module.name) }}
              </el-checkbox>
              <el-checkbox-group v-model="roleForm.permissions">
                <div class="permission-items">
                  <el-checkbox
                    v-for="permission in module.permissions"
                    :key="permission.id"
                    :label="permission.id"
                  >
                    {{ permission.name }}
                  </el-checkbox>
                </div>
              </el-checkbox-group>
            </div>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateRoleDialog = false">取消</el-button>
        <el-button type="primary" @click="saveRole" :loading="saving">
          {{ editingRole ? '更新' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 用户角色管理对话框 -->
    <el-dialog
      v-model="showUserRoleDialog"
      title="用户角色管理"
      width="500px"
      :destroy-on-close="true"
    >
      <div v-if="currentUser">
        <p><strong>用户:</strong> {{ currentUser.displayName }} ({{ currentUser.username }})</p>
        <el-form label-width="80px">
          <el-form-item label="角色">
            <el-checkbox-group v-model="selectedUserRoleIds">
              <el-checkbox
                v-for="role in roles"
                :key="role.id"
                :label="role.id"
                :disabled="role.status !== 'active'"
              >
                {{ role.name }} - {{ role.description }}
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="showUserRoleDialog = false">取消</el-button>
        <el-button type="primary" @click="saveUserRoles" :loading="saving">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 角色权限查看对话框 -->
    <el-dialog
      v-model="showRolePermissionsDialog"
      title="角色权限"
      width="600px"
      :destroy-on-close="true"
    >
      <div v-if="currentRole">
        <p><strong>角色:</strong> {{ currentRole.name }}</p>
        <p><strong>描述:</strong> {{ currentRole.description }}</p>
        <div class="role-permissions">
          <div v-for="module in groupedRolePermissions" :key="module.name" class="permission-module">
            <h5>{{ getModuleName(module.name) }}</h5>
            <div class="permission-items">
              <el-tag
                v-for="permission in module.permissions"
                :key="permission.id"
                class="permission-tag"
                type="info"
              >
                {{ permission.name }}
              </el-tag>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showRolePermissionsDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Refresh,
  Plus,
  Search,
  Edit,
  Delete,
  View,
  UserFilled
} from '@element-plus/icons-vue'

export default {
  name: 'PermissionManager',
  components: {
    Refresh,
    Plus,
    Search,
    Edit,
    Delete,
    View,
    UserFilled
  },
  setup() {
    const loading = ref(false)
    const saving = ref(false)
    const activeTab = ref('users')

    const users = ref([])
    const roles = ref([])
    const permissions = ref([])
    const userSearchText = ref('')

    const showCreateUserDialog = ref(false)
    const showCreateRoleDialog = ref(false)
    const showUserRoleDialog = ref(false)
    const showRolePermissionsDialog = ref(false)

    const editingUser = ref(null)
    const editingRole = ref(null)
    const currentUser = ref(null)
    const currentRole = ref(null)
    const selectedUserRoleIds = ref([])

    const userFormRef = ref(null)
    const roleFormRef = ref(null)

    const userForm = reactive({
      username: '',
      password: '',
      displayName: '',
      email: '',
      phone: '',
      status: 'active'
    })

    const roleForm = reactive({
      name: '',
      description: '',
      status: 'active',
      permissions: []
    })

    const userFormRules = {
      username: [
        { required: true, message: '请输入用户名', trigger: 'blur' },
        { min: 3, max: 20, message: '用户名长度为 3 到 20 个字符', trigger: 'blur' }
      ],
      password: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 6, message: '密码长度至少 6 个字符', trigger: 'blur' }
      ],
      displayName: [
        { required: true, message: '请输入显示名称', trigger: 'blur' }
      ]
    }

    const roleFormRules = {
      name: [
        { required: true, message: '请输入角色名称', trigger: 'blur' },
        { min: 2, max: 20, message: '角色名称长度为 2 到 20 个字符', trigger: 'blur' }
      ]
    }

    const userPagination = reactive({
      currentPage: 1,
      pageSize: 20,
      total: 0
    })

    // 计算属性
    const groupedPermissions = computed(() => {
      const groups = {}
      permissions.value.forEach(permission => {
        if (!groups[permission.module]) {
          groups[permission.module] = []
        }
        groups[permission.module].push(permission)
      })
      return Object.keys(groups).map(module => ({
        name: module,
        permissions: groups[module]
      }))
    })

    const groupedRolePermissions = computed(() => {
      if (!currentRole.value || !currentRole.value.permissions) return []

      const rolePermissions = permissions.value.filter(p =>
        currentRole.value.permissions.includes(p.id)
      )

      const groups = {}
      rolePermissions.forEach(permission => {
        if (!groups[permission.module]) {
          groups[permission.module] = []
        }
        groups[permission.module].push(permission)
      })

      return Object.keys(groups).map(module => ({
        name: module,
        permissions: groups[module]
      }))
    })

    // 数据获取方法
    const fetchUsers = async () => {
      loading.value = true
      try {
        const response = await window.electronAPI.userGetAll({
          page: userPagination.currentPage,
          limit: userPagination.pageSize,
          username: userSearchText.value
        })

        if (response.success) {
          users.value = response.data.users
          userPagination.total = response.data.pagination.totalCount
        } else {
          ElMessage.error('获取用户列表失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取用户列表失败:', error)
        ElMessage.error('获取用户列表失败')
      } finally {
        loading.value = false
      }
    }

    const fetchRoles = async () => {
      try {
        const response = await window.electronAPI.roleGetAll()
        if (response.success) {
          roles.value = response.data
        } else {
          ElMessage.error('获取角色列表失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取角色列表失败:', error)
        ElMessage.error('获取角色列表失败')
      }
    }

    const fetchPermissions = async () => {
      try {
        const response = await window.electronAPI.permissionGetAll()
        if (response.success) {
          permissions.value = response.data
        } else {
          ElMessage.error('获取权限列表失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取权限列表失败:', error)
        ElMessage.error('获取权限列表失败')
      }
    }

    const refreshData = () => {
      fetchUsers()
      fetchRoles()
      fetchPermissions()
    }

    // 用户管理方法
    const searchUsers = () => {
      userPagination.currentPage = 1
      fetchUsers()
    }

    const editUser = (user) => {
      editingUser.value = user
      Object.assign(userForm, {
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        phone: user.phone,
        status: user.status
      })
      showCreateUserDialog.value = true
    }

    const saveUser = async () => {
      if (!userFormRef.value) return

      try {
        await userFormRef.value.validate()
        saving.value = true

        const response = editingUser.value
          ? await window.electronAPI.userUpdate({
              id: editingUser.value.id,
              ...userForm
            })
          : await window.electronAPI.userCreate(userForm)

        if (response.success) {
          ElMessage.success(editingUser.value ? '用户更新成功' : '用户创建成功')
          showCreateUserDialog.value = false
          fetchUsers()
          resetUserForm()
        } else {
          ElMessage.error(response.error || '操作失败')
        }
      } catch (error) {
        console.error('保存用户失败:', error)
      } finally {
        saving.value = false
      }
    }

    const deleteUser = async (user) => {
      try {
        await ElMessageBox.confirm(
          `确定要删除用户 "${user.displayName}" 吗？此操作不可恢复。`,
          '确认删除',
          {
            type: 'warning'
          }
        )

        const response = await window.electronAPI.userDelete({ id: user.id })
        if (response.success) {
          ElMessage.success('用户删除成功')
          fetchUsers()
        } else {
          ElMessage.error(response.error || '删除失败')
        }
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除用户失败:', error)
          ElMessage.error('删除失败')
        }
      }
    }

    const manageUserRoles = async (user) => {
      currentUser.value = user
      const response = await window.electronAPI.userGetRoles({ userId: user.id })
      if (response.success) {
        selectedUserRoleIds.value = response.data.map(role => role.id)
      }
      showUserRoleDialog.value = true
    }

    const saveUserRoles = async () => {
      saving.value = true
      try {
        const response = await window.electronAPI.userRoleAssign({
          userId: currentUser.value.id,
          roleIds: selectedUserRoleIds.value
        })

        if (response.success) {
          ElMessage.success('用户角色分配成功')
          showUserRoleDialog.value = false
        } else {
          ElMessage.error(response.error || '分配失败')
        }
      } catch (error) {
        console.error('分配用户角色失败:', error)
        ElMessage.error('分配失败')
      } finally {
        saving.value = false
      }
    }

    // 角色管理方法
    const editRole = (role) => {
      editingRole.value = role
      Object.assign(roleForm, {
        name: role.name,
        description: role.description,
        status: role.status,
        permissions: role.permissions || []
      })
      showCreateRoleDialog.value = true
    }

    const saveRole = async () => {
      if (!roleFormRef.value) return

      try {
        await roleFormRef.value.validate()
        saving.value = true

        const response = editingRole.value
          ? await window.electronAPI.roleUpdate({
              id: editingRole.value.id,
              ...roleForm
            })
          : await window.electronAPI.roleCreate(roleForm)

        if (response.success) {
          ElMessage.success(editingRole.value ? '角色更新成功' : '角色创建成功')
          showCreateRoleDialog.value = false
          fetchRoles()
          resetRoleForm()
        } else {
          ElMessage.error(response.error || '操作失败')
        }
      } catch (error) {
        console.error('保存角色失败:', error)
      } finally {
        saving.value = false
      }
    }

    const deleteRole = async (role) => {
      try {
        await ElMessageBox.confirm(
          `确定要删除角色 "${role.name}" 吗？此操作不可恢复。`,
          '确认删除',
          {
            type: 'warning'
          }
        )

        const response = await window.electronAPI.roleDelete({ id: role.id })
        if (response.success) {
          ElMessage.success('角色删除成功')
          fetchRoles()
        } else {
          ElMessage.error(response.error || '删除失败')
        }
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除角色失败:', error)
          ElMessage.error('删除失败')
        }
      }
    }

    const viewRolePermissions = (role) => {
      currentRole.value = role
      showRolePermissionsDialog.value = true
    }

    // 权限选择相关方法
    const getModuleCheckAll = (module) => {
      const modulePermissionIds = module.permissions.map(p => p.id)
      return modulePermissionIds.every(id => roleForm.permissions.includes(id))
    }

    const getModuleIndeterminate = (module) => {
      const modulePermissionIds = module.permissions.map(p => p.id)
      const selectedCount = modulePermissionIds.filter(id => roleForm.permissions.includes(id)).length
      return selectedCount > 0 && selectedCount < modulePermissionIds.length
    }

    const handleModuleCheckAllChange = (module, checked) => {
      const modulePermissionIds = module.permissions.map(p => p.id)
      if (checked) {
        roleForm.permissions.push(...modulePermissionIds.filter(id => !roleForm.permissions.includes(id)))
      } else {
        roleForm.permissions = roleForm.permissions.filter(id => !modulePermissionIds.includes(id))
      }
    }

    // 分页处理
    const handleUserSizeChange = (size) => {
      userPagination.pageSize = size
      userPagination.currentPage = 1
      fetchUsers()
    }

    const handleUserCurrentChange = (page) => {
      userPagination.currentPage = page
      fetchUsers()
    }

    // 工具方法
    const resetUserForm = () => {
      editingUser.value = null
      Object.assign(userForm, {
        username: '',
        password: '',
        displayName: '',
        email: '',
        phone: '',
        status: 'active'
      })
    }

    const resetRoleForm = () => {
      editingRole.value = null
      Object.assign(roleForm, {
        name: '',
        description: '',
        status: 'active',
        permissions: []
      })
    }

    const formatDateTime = (dateString) => {
      if (!dateString) return ''
      const date = new Date(dateString)
      return date.toLocaleString('zh-CN')
    }

    const getUserStatusType = (status) => {
      const typeMap = {
        active: 'success',
        inactive: 'warning',
        locked: 'danger'
      }
      return typeMap[status] || ''
    }

    const getUserStatusText = (status) => {
      const textMap = {
        active: '启用',
        inactive: '禁用',
        locked: '锁定'
      }
      return textMap[status] || status
    }

    const getModuleName = (module) => {
      const nameMap = {
        user: '用户管理',
        role: '角色管理',
        shop: '店铺管理',
        group: '分组管理',
        log: '操作日志',
        automation: '自动化操作',
        export: '数据导出',
        system: '系统管理'
      }
      return nameMap[module] || module
    }

    onMounted(() => {
      refreshData()
    })

    return {
      loading,
      saving,
      activeTab,
      users,
      roles,
      permissions,
      userSearchText,
      showCreateUserDialog,
      showCreateRoleDialog,
      showUserRoleDialog,
      showRolePermissionsDialog,
      editingUser,
      editingRole,
      currentUser,
      currentRole,
      selectedUserRoleIds,
      userForm,
      roleForm,
      userFormRef,
      roleFormRef,
      userFormRules,
      roleFormRules,
      userPagination,
      groupedPermissions,
      groupedRolePermissions,
      refreshData,
      searchUsers,
      editUser,
      saveUser,
      deleteUser,
      manageUserRoles,
      saveUserRoles,
      editRole,
      saveRole,
      deleteRole,
      viewRolePermissions,
      getModuleCheckAll,
      getModuleIndeterminate,
      handleModuleCheckAllChange,
      handleUserSizeChange,
      handleUserCurrentChange,
      resetUserForm,
      resetRoleForm,
      formatDateTime,
      getUserStatusType,
      getUserStatusText,
      getModuleName
    }
  }
}
</script>

<style scoped>
.permission-manager {
  padding: 20px;
  background: #f5f5f5;
  min-height: 100vh;
}

.permission-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.permission-header h2 {
  margin: 0;
  color: #303133;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.permission-tabs {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.tab-content {
  padding: 20px;
}

.tab-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.tab-header .search-box {
  display: flex;
  align-items: center;
}

.pagination-wrapper {
  padding: 20px 0 0;
  text-align: right;
}

.permission-list {
  display: flex;
  flex-direction: column;
  gap: 30px;
}

.permission-module h4 {
  margin: 0 0 15px 0;
  color: #303133;
  border-bottom: 2px solid #409EFF;
  padding-bottom: 5px;
}

.permission-select {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #DCDFE6;
  border-radius: 4px;
  padding: 10px;
}

.permission-group {
  margin-bottom: 20px;
}

.permission-items {
  margin-left: 20px;
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.permission-items .el-checkbox {
  margin-right: 15px;
  margin-bottom: 5px;
}

.role-permissions {
  margin-top: 20px;
}

.role-permissions .permission-module {
  margin-bottom: 20px;
}

.role-permissions h5 {
  margin: 0 0 10px 0;
  color: #606266;
  font-weight: 500;
}

.permission-tag {
  margin-right: 8px;
  margin-bottom: 5px;
}

:deep(.el-table) {
  font-size: 14px;
}

:deep(.el-table th) {
  background: #fafafa;
  color: #606266;
  font-weight: 500;
}

:deep(.el-table .cell) {
  padding: 8px 12px;
}

:deep(.el-tabs__header) {
  margin: 0;
}

:deep(.el-tabs__content) {
  padding: 0;
}

:deep(.el-checkbox-group) {
  display: block;
}
</style>