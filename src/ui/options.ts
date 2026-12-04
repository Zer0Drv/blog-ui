export interface UiOption<T = string | number | boolean | null> {
  label: string
  lang?: string
  value: T
  disabled?: boolean
}
