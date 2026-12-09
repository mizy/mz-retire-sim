/** 结构化输入错误：UI 内联提示 / CLI 退出码 2 共用。 */
export type SimErrorCode = 'INVALID_INPUT' | 'UNSUPPORTED_OPTION'

export class SimInputError extends Error {
  readonly code: SimErrorCode
  readonly field: string

  constructor(field: string, message: string, code: SimErrorCode = 'INVALID_INPUT') {
    super(message)
    this.name = 'SimInputError'
    this.code = code
    this.field = field
  }
}
