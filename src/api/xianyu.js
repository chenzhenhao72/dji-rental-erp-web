import request from '@/utils/request'

export function queryXianyuOrderList(data) {
  return request({
    url: '/api/xianyu/order/list',
    method: 'post',
    data
  })
}
