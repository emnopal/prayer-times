/** A table as CSV text, by RFC 4180: lines end in CRLF, and a field with a comma, quote or line break is quoted. */
export const toCsv = (rows: string[][]) =>
  rows.map((row) => row.map((f) => (/[",\r\n]/.test(f) ? `"${f.replaceAll('"', '""')}"` : f)).join(',') + '\r\n').join('')

/** Joins the parts of a file name, without the characters that Windows, macOS or Linux don't allow. */
export const fileName = (parts: (string | number)[], extension: string) =>
  `${parts.join(' ').replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').trim().replace(/\s+/g, '-')}.${extension}`

/** Saves text as a file. The browser makes the file itself, so nothing leaves the device. */
export function saveFile(name: string, text: string, type: string) {
  // Without the byte order mark, Excel reads UTF-8 as the wrong alphabet.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Some browsers start reading only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
