export type DateMask = 'year' | 'month' | 'date' | 'datetime' | 'time'

const patterns = {
  year: '####', month: '####-##',
  date: '####-##-##',
  datetime: '####-##-##T##:##:##',
  time: '##:##:##'
}
const digits = (text: string) => text.normalize('NFKC').replace(/\D/g, '')
const segments = {
  year: [[0,4]], month: [[0,4],[5,7]],
  date: [[0,4],[5,7],[8,10]],
  datetime: [[0,4],[5,7],[8,10],[11,13],[14,16],[17,19]],
  time: [[0,2],[3,5],[6,8]]
}

function monthLength(year: number, month: number) {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  return [4,6,9,11].includes(month) ? 30 : 31
}

// Align only a complete civil day. Invalid months and incomplete segments must not roll into another year.
export function alignCalendarDay(text: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(text)
  if (!match) return text
  const [year, month, day] = match.slice(1).map(Number)
  if (!year || month < 1 || month > 12 || day === 0) return text
  return text.slice(0, 8) + String(Math.min(day, monthLength(year, month))).padStart(2, '0') + text.slice(10)
}

export function navigateDateSegment(event: KeyboardEvent, mask: DateMask, current: string, today: string): string | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return
  const input = event.currentTarget as HTMLInputElement
  const ranges = segments[mask]
  const caret = input.selectionStart ?? 0
  let index = ranges.findIndex(([, end]) => caret < end)
  if (index < 0) index = ranges.length - 1
  event.preventDefault()
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    index = Math.max(0, Math.min(ranges.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)))
    input.setSelectionRange(ranges[index][0], ranges[index][1])
    return
  }
  const baseline = (mask === 'time' ? '00:00:00' : mask === 'datetime' ? today + 'T00:00:00' : today).slice(0, patterns[mask].length)
  const complete = current + baseline.slice(current.length)
  const unit = mask === 'time' ? index + 3 : index
  const lower = unit < 3 ? 1 : 0
  const maximum = [9999, 12, monthLength(Number(complete.slice(0, 4)), Number(complete.slice(5, 7))), 23, 59, 59][unit]
  const [start, end] = ranges[index]
  const increment = event.key === 'ArrowUp' ? 1 : -1
  const next = Math.min(maximum, Math.max(lower, Number(complete.slice(start, end)) + increment))
  let text = complete.slice(0, start) + String(next).padStart(end - start, '0') + complete.slice(end)
  if (mask !== 'time') text = alignCalendarDay(text)
  input.value = text
  input.setSelectionRange(start, end)
  return text
}

// Keep the caret attached to the same digit when a literal is inserted or removed.
export function formatEntry(input: HTMLInputElement, mask: DateMask) {
  const raw = input.value
  const countBeforeCaret = digits(raw.slice(0, input.selectionStart ?? raw.length)).length
  const numbers = digits(raw)
  let value = '', used = 0, caret = 0
  for (const slot of patterns[mask]) {
    if (used === numbers.length) break
    value += slot === '#' ? numbers[used++] : slot
    if (used === countBeforeCaret && slot === '#') caret = value.length
  }
  if (raw !== value) {
    input.value = value
    const offset = countBeforeCaret >= used ? value.length : caret
    input.setSelectionRange(offset, offset)
  }
  return value
}

// Native deletion of just a separator would have no effect after reformatting.
// Include its neighbouring digit, and overwrite the digit under a full mask.
export function prepareDateEdit(event: InputEvent, mask: DateMask) {
  if (event.isComposing) return
  const input = event.currentTarget as HTMLInputElement
  const start = input.selectionStart
  if (start === null || start !== input.selectionEnd) return
  const text = input.value
  if (event.inputType === 'deleteContentBackward' && start > 1 && /\D/.test(text[start - 1])) {
    input.setSelectionRange(start - 2, start)
  } else if (event.inputType === 'deleteContentForward' && start + 1 < text.length && /\D/.test(text[start])) {
    input.setSelectionRange(start, start + 2)
  } else if (event.inputType === 'insertText' && digits(event.data || '').length === 1 && text.length === patterns[mask].length) {
    if (start === text.length) return
    input.setSelectionRange(start, start + (/\d/.test(text[start]) ? 1 : 2))
  }
}
