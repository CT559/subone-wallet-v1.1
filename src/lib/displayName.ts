/** Remove Vietnamese diacritics: "Trần Bình Minh" -> "Tran Binh Minh". */
export function asciiName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}
