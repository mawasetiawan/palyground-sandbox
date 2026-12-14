// Select the visible ordered actor rows, not hidden/collapsed or filtered records.
export function outlinerRange(order,anchor,target){const end=order.indexOf(target);if(end<0)return [];const start=order.indexOf(anchor);if(start<0)return [target];return order.slice(Math.min(start,end),Math.max(start,end)+1)}
