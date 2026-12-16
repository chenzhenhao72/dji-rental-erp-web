/**
 * 18位居民身份证号校验（GB 11643-1999），跟后端 IdCardValidator.java 保持同一套算法，
 * 只是提前在浏览器端拦一次，省一次无谓的请求；真正的校验以后端为准。
 */

const SHAPE = /^\d{17}[0-9Xx]$/
/** 前17位各自的加权因子 */
const WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
/** sum % 11 的结果对应的校验码，索引即余数 */
const CHECK_CODES = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']

/** 去首尾空白、末位统一转大写（x → X） */
export const normalizeIdCard = (idCardNo) => {
  if (idCardNo == null) return ''
  return String(idCardNo).trim().toUpperCase()
}

const isValidBirthDate = (idCardNo) => {
  const year = Number(idCardNo.slice(6, 10))
  const month = Number(idCardNo.slice(10, 12))
  const day = Number(idCardNo.slice(12, 14))
  if (year < 1900 || year > new Date().getFullYear()) return false
  if (month < 1 || month > 12) return false
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    && date.getTime() <= Date.now()
}

/** 传入前建议先 normalizeIdCard */
export const isValidIdCard = (idCardNo) => {
  if (!idCardNo || !SHAPE.test(idCardNo)) return false
  if (!isValidBirthDate(idCardNo)) return false
  let sum = 0
  for (let i = 0; i < 17; i++) {
    sum += Number(idCardNo[i]) * WEIGHTS[i]
  }
  return CHECK_CODES[sum % 11] === idCardNo[17]
}
