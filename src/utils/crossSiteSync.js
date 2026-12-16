// Source identity is derived server-side, never accepted as a write capability.
export const isSyncReadOnly = record => record?.syncReadOnly === true
const readActions = new Set(['profit', 'sendTrack', 'returnTrack', 'sendJdView', 'returnJdView', 'schedule', 'detail', 'view', 'copy'])
export const filterSyncActions = (record, actions) => isSyncReadOnly(record) ? actions.filter(action => readActions.has(action.id) || (action.id === 'edit' && record.syncEditAllowed === true && (record.status !== 'COMPLETED' || record.completedEditAllowed === true))) : actions
export const syncReadOnlyMessage = () => '该记录由新站同步，请在来源站编辑。'

export const syncRecordLabel = record => record?.syncEditAllowed === true ? '新站同步 · 可本地编辑' : '新站同步（只读）'
