export class BusinessException extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message)
    this.name = 'BusinessException'
  }
}

export const CODE = {
  OK: 0,
  UNAUTHORIZED: 401,
  BAD_CREDENTIALS: 1001,
  DUPLICATE_CODE: 1002,
  DUPLICATE_PATH: 1003,
  INVALID_PARENT: 1004,
  HAS_CHILDREN: 1005,
  INVALID_BUTTON: 1006,
  DUPLICATE_PERMISSION: 1009,
  SCREEN_ERROR: 2001,
  VERSION_NOT_PUBLISHED: 2002,
  DUPLICATE_VERSION: 2003,
} as const
