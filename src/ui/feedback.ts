import { computed, shallowReactive } from 'vue'

type FeedbackType = 'success' | 'info' | 'warning' | 'error'
type NotificationOptions = string | { message: string; duration?: number; showClose?: boolean }
type DialogDismissal = 'cancel' | 'close'

interface ActionOptions {
  type?: FeedbackType
  confirmButtonText?: string
  cancelButtonText?: string
  showClose?: boolean
  closeOnClickModal?: boolean
}

interface PromptOptions extends ActionOptions {
  inputValue?: string
  inputPattern?: RegExp
  inputErrorMessage?: string
  inputValidator?: (value: string) => boolean | string | undefined
  inputPlaceholder?: string
}

interface Notification {
  id: number
  type: FeedbackType
  message: string
}

interface DialogRequest {
  id: number
  kind: 'confirm' | 'prompt'
  message: string
  title?: string
  options: PromptOptions
  confirm: (value: string) => void
  reject: (reason: DialogDismissal) => void
}

const notificationQueue = shallowReactive<Notification[]>([])
const dialogQueue = shallowReactive<DialogRequest[]>([])
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 0

export const notifications = computed(() => notificationQueue)
export const activeDialog = computed(() => dialogQueue[0])

export function removeNotification(id: number) {
  const timer = timers.get(id)
  if (timer !== undefined) clearTimeout(timer)
  timers.delete(id)
  const index = notificationQueue.findIndex(item => item.id === id)
  if (index >= 0) notificationQueue.splice(index, 1)
}

function show(type: FeedbackType, input: NotificationOptions) {
  const { message, duration = 4500 } = typeof input === 'string' ? { message: input } : input
  if (!message) return
  const id = ++nextId
  notificationQueue.push({ id, type, message })
  if (duration > 0) timers.set(id, setTimeout(() => removeNotification(id), duration))
}

export const notify = {
  success: (input: NotificationOptions) => show('success', input),
  info: (input: NotificationOptions) => show('info', input),
  warning: (input: NotificationOptions) => show('warning', input),
  error: (input: NotificationOptions) => show('error', input)
}

export function confirmAction(message: string, title?: string, options: ActionOptions = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    dialogQueue.push({ id: ++nextId, kind: 'confirm', message, title, options, confirm: () => resolve(), reject })
  })
}

export function promptAction(message: string, title?: string, options: PromptOptions = {}): Promise<{ value: string; action: 'confirm' }> {
  return new Promise((resolve, reject) => {
    dialogQueue.push({ id: ++nextId, kind: 'prompt', message, title, options, confirm: value => resolve({ value, action: 'confirm' }), reject })
  })
}

export function resolveDialog(id: number, value: string) {
  const request = activeDialog.value
  if (!request || request.id !== id) return
  dialogQueue.shift()
  request.confirm(value)
}

export function dismissDialog(id: number, reason: DialogDismissal) {
  const request = activeDialog.value
  if (!request || request.id !== id) return
  dialogQueue.shift()
  request.reject(reason)
}
