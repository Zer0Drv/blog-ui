export interface UiOption<T = string | number | boolean | null> {
  label: string
  value: T
  disabled?: boolean
}
