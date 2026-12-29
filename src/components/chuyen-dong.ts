/** Người dùng tắt hiệu ứng trong máy thì bỏ qua mọi chuyển động */
export const itDong = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Rung ngang một cái để báo ô này sai hoặc còn trống */
export function rung(el: Element | null | undefined) {
  if (!el || itDong()) return
  el.animate({ transform: ['none', 'translateX(-8px)', 'translateX(7px)', 'translateX(-5px)', 'translateX(3px)', 'none'] }, { duration: 400, easing: 'ease-in-out' })
}

const EM = 'cubic-bezier(0.2, 0.9, 0.25, 1)'
/** Vị trí thu nhỏ của hộp: nằm gọn vào nút đã bấm. Nút không còn trên màn hình thì chỉ thu nhẹ tại chỗ */
function diemDau(d: HTMLElement, nut?: Element | null) {
  const a = nut?.isConnected ? nut.getBoundingClientRect() : null
  if (!a?.width || a.bottom < 0 || a.top > innerHeight) return 'translateY(14px) scale(0.95)'
  const b = d.getBoundingClientRect()
  return `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${Math.max(a.width / b.width, 0.06)})`
}
export function bayRa(d: HTMLElement, nut?: Element | null) {
  if (itDong()) return
  d.animate([{ transform: diemDau(d, nut), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: nut ? 460 : 260, easing: EM })
}
/** Đổi nội dung làm hộp cao lên thì kéo dài ra từ từ thay vì giật một cái */
export function daiRa(d: HTMLElement, doi: () => void) {
  const cu = d.offsetHeight
  doi()
  if (!itDong() && d.offsetHeight !== cu) d.animate({ height: [`${cu}px`, `${d.offsetHeight}px`] }, { duration: 320, easing: EM })
}
/** Bay về chỗ cũ rồi mới gọi xong */
export function bayVe(d: HTMLElement, nut: Element | null | undefined, xong: () => void) {
  if (itDong()) return xong()
  const o = { duration: nut ? 260 : 180, easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)', fill: 'forwards' } as const
  d.animate([{ transform: 'none', opacity: 1 }, { opacity: 0.9, offset: 0.5 }, { transform: diemDau(d, nut), opacity: 0 }], o)
  d.animate({ opacity: [1, 0] }, { ...o, pseudoElement: '::backdrop' })
  // Hẹn giờ thay vì chờ hiệu ứng, vì thẻ đang ẩn thì trình duyệt dừng hiệu ứng lại
  setTimeout(xong, o.duration)
}
