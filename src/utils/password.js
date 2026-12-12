// 与后端 RegisterDTO.PASSWORD_PATTERN 保持一致，仅用于设置新密码。
export const passwordHint = '8~64 位，须含字母和数字，不能有空白字符'
export const passwordRules = [
  { required: true, message: '请输入密码', trigger: 'blur' },
  { pattern: /^(?=.*[A-Za-z])(?=.*\d)\S{8,64}$/u, message: passwordHint, trigger: 'blur' }
]
