import hinh from '@/app/icon.svg'

/** Biểu tượng của app, lấy thẳng file favicon nên hai nơi luôn giống nhau */
// eslint-disable-next-line @next/next/no-img-element
export const BieuTuong = ({ co = 28 }: { co?: number }) => <img src={hinh.src} width={co} height={co} alt="" />
