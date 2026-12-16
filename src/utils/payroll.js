export const validSalary = value => /^(?:0|[1-9]\d*)(?:\.\d{1,3})?$/.test(String(value)) && Number.isFinite(Number(value))
export const payrollMoney = value => {
 const mills=toMills(value);if(mills==null)return '待返回'
 const [whole,fraction]=fromMills(mills).split('.');return `¥${whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')}.${fraction}`
}
export const canWithdraw = detail => detail?.status === 'CONFIRMED' && !detail.readonly && detail.paidAmount != null && Number(detail.paidAmount) === 0 && !detail.settled
export const draftPayload = (month, revision, employees) => ({month,revision,employees:employees.map(e=>({userId:String(e.userId),...(e.baseAmount != null || e.perOrderAmount != null ? {baseAmount:String(e.baseAmount ?? '0'),perOrderAmount:String(e.perOrderAmount ?? '0')} : {amount:String(e.amount)}),remark:e.remark || ''}))})

export const payrollTotalLabel = status => status === 'CONFIRMED' ? '确认工资成本' : status === 'DRAFT' ? '草稿应付工资' : '应付工资'

// The server explicitly identifies unresolved evidence. Recorded and frozen facts stay immutable.
export const canReviewPayrollOrder = row => !!row && row.orderId != null && row.canReview === true && row.classification === 'UNRESOLVED' && !row.recorded && row.included == null && !row.excluded

// Compare the editable contract, not derived amounts or transient UI state.
const normalizedMoney = value => {
 const text=String(value ?? '0');if(!validSalary(text))return text
 const [whole,fraction='']=text.split('.');return `${whole}.${fraction.padEnd(3,'0')}`
}
export const payrollDraftFingerprint = rows => JSON.stringify(rows.map(row=>({userId:String(row.userId ?? ''),baseAmount:normalizedMoney(row.baseAmount ?? row.amount),perOrderAmount:normalizedMoney(row.perOrderAmount),remark:row.remark || ''})))
const toMills = value => {
 if(value==null || !/^-?\d+(?:\.\d{1,3})?$/.test(String(value)))return null
 const text=String(value),negative=text.startsWith('-'),[whole,fraction='']=text.replace(/^-/, '').split('.')
 return (BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0')))*(negative?-1n:1n)
}
const fromMills = amount => `${amount<0n?'-':''}${(amount<0n?-amount:amount)/1000n}.${String((amount<0n?-amount:amount)%1000n).padStart(3,'0')}`
export const payrollAggregate = rows => {
 let sum=0n
 for(const row of rows){if(!row.userId || row.calculating || row.calculationPending || row.calcError)return null;const value=toMills(row.amount);if(value==null)return null;sum+=value}
 return fromMills(sum)
}
export const payrollActionName = action => ({SAVE:'保存草稿',CONFIRM:'确认工资',WITHDRAW:'撤回确认',PAY:'登记支付',PAYMENT:'登记支付',SYNC:'同步工资'})[action] || action || '未记录操作'
