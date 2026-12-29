import type { Sql } from 'postgres'
import { BANG, type BanSao } from '../src/server/sao-luu'

/** Đổ bản sao lưu vào một database đã có bảng nhưng chưa có dữ liệu. Hoặc vào hết, hoặc không vào dòng nào */
export async function doVao(sql: Sql, b: BanSao) {
  if (b.phien_ban !== 1) throw new Error('Không đọc được kiểu bản sao lưu này.')
  return sql.begin(async tx => {
    for (const t of BANG) if ((await tx`select 1 from ${tx(t)} limit 1`).length) throw new Error(`Bảng ${t} đã có dữ liệu. Chỉ khôi phục vào database trống, để không đè lên dữ liệu đang có.`)
    const dem: Record<string, number> = {}
    for (const t of BANG) {
      const dong = b.bang[t] ?? []
      dem[t] = dong.length
      if (dong.length) {
        // Bản cũ có thể thiếu cột mới thêm sau này, cột đó lấy giá trị mặc định. Cột tự tính thì để database tự tính
        const cot = (await tx<{ c: string }[]>`
          select column_name as c from information_schema.columns
          where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER' and column_name = any(${Object.keys(dong[0])})`).map(x => x.c)
        await tx`insert into ${tx(t)} (${tx(cot)}) overriding system value select ${tx(cot)} from jsonb_populate_recordset(null::${tx(t)}, ${JSON.stringify(dong)}::text::jsonb)`
      }
      if ((b.dem[t] ?? 0) !== dong.length) throw new Error(`Bản sao lưu bị thiếu dòng ở bảng ${t}.`)
      // Dòng thêm sau này phải nhận số tiếp theo, không trùng số đã có
      const [i] = await tx`select 1 from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_identity = 'YES'`
      if (i) await tx`select setval(pg_get_serial_sequence(${t}, 'id'), greatest((select coalesce(max(id), 0) from ${tx(t)}), 1), exists (select 1 from ${tx(t)}))`
    }
    return dem
  }) as Promise<Record<string, number>>
}
