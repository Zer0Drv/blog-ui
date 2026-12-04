export type DateMask = 'date' | 'datetime' | 'time'

const patterns = {
  date: '####-##-##',
  datetime: '####-##-##T##:##:##',
  time: '##:##:##'
}
const digits = (text: string) => text.normalize('NFKC').replace(/\D/g, '')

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
