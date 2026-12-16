/**
 * 通用表格管理 Composable
 *
 * 封装列表页的常见模式：
 *   - 分页加载数据
 *   - 搜索 / 重置
 *   - 新增 / 编辑（共用表单 Dialog）
 *   - 删除（含确认）
 *   - 状态切换
 *
 * 用法示例：
 *   const { tableData, loading, pagination, loadData, handleSearch, handleReset,
 *          openAdd, openEdit, handleSubmit, handleDelete, handleToggleStatus } = useTable({
 *            fetchData: (params) => api.getPage(params),
 *            onSuccess: () => {},
 *          })
 */
import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useTable({ fetchData, onSuccess } = {}) {
  const tableData = ref([])
  const loading = ref(false)

  // 分页状态
  const pagination = reactive({
    current: 1,
    size: 10,
    total: 0
  })

  // 搜索参数（由具体页面维护，这里只提供加载方法）
  const searchParams = reactive({})

  /**
   * 加载表格数据
   * @param {Object} extra - 额外参数，会合并到请求参数中
   */
  const loadData = async (extra = {}) => {
    loading.value = true
    try {
      const params = {
        current: pagination.current,
        size: pagination.size,
        ...searchParams,
        ...extra
      }
      const res = await fetchData(params)
      tableData.value = res.data?.records ?? []
      pagination.total = res.data?.total ?? 0
    } catch (e) {
      // 错误由 request 拦截器统一处理（ElMessage.error），这里只防止崩溃
    } finally {
      loading.value = false
    }
  }

  /** 搜索（重置页码后重新加载） */
  const handleSearch = () => {
    pagination.current = 1
    loadData()
  }

  /** 重置搜索条件 */
  const handleReset = (fields) => {
    fields.forEach(key => { searchParams[key] = '' })
    pagination.current = 1
    loadData()
  }

  /** 打开新增表单 */
  const openAdd = (form, defaults = {}) => {
    Object.keys(form).forEach(k => { form[k] = defaults[k] ?? (typeof defaults[k] === 'boolean' ? defaults[k] : '') })
    form.id = null
  }

  /** 打开编辑表单 */
  const openEdit = async (row, api, form) => {
    try {
      const res = await api(row.id)
      Object.assign(form, res.data)
    } catch (e) {
      ElMessage.error('加载数据失败')
    }
  }

  /** 提交表单（新增或编辑） */
  const handleSubmit = async (formRef, form, addApi, editApi, successMsg) => {
    await formRef.value.validate()
    const api = form.id ? editApi : addApi
    try {
      await api(form)
      ElMessage.success(successMsg || (form.id ? '修改成功' : '新增成功'))
      onSuccess?.()
      return true
    } catch (e) {
      return false
    }
  }

  /** 删除记录 */
  const handleDelete = async (row, api, successMsg) => {
    await ElMessageBox.confirm(`确定删除 "${row.name || row.orderNo || row.sn}"？`, '确认删除', {
      type: 'warning'
    })
    try {
      await api(row.id)
      ElMessage.success(successMsg || '删除成功')
      loadData()
    } catch (e) {
      // 错误已由拦截器处理
    }
  }

  /** 切换状态 */
  const handleToggleStatus = async (row, api, successMsg) => {
    const newStatus = !row.status
    try {
      await api(row.id, newStatus)
      row.status = newStatus
      ElMessage.success(successMsg || (newStatus ? '已启用' : '已禁用'))
    } catch (e) {
      // 错误已由拦截器处理
    }
  }

  return {
    tableData,
    loading,
    pagination,
    searchParams,
    loadData,
    handleSearch,
    handleReset,
    openAdd,
    openEdit,
    handleSubmit,
    handleDelete,
    handleToggleStatus
  }
}
