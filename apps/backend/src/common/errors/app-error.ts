import {
  BadRequestException,
  HttpException,
  type HttpStatus,
} from '@nestjs/common';

type HttpExceptionConstructor<T extends HttpException> = new (
  body: object,
) => T;

export function appError<T extends HttpException>(
  Ctor: HttpExceptionConstructor<T>,
  code: string,
  message: string,
  params?: Record<string, string | number>,
  extra?: Record<string, unknown>,
): T {
  const statusCode = new Ctor('x' as never).getStatus();
  return new Ctor({
    statusCode,
    code,
    message,
    ...(params ? { params } : {}),
    ...(extra ?? {}),
  });
}

/** Same body shape as appError, for statuses without a dedicated Nest exception class. */
export function appHttpError(
  status: HttpStatus,
  code: string,
  message: string,
  params?: Record<string, string | number>,
): HttpException {
  return new HttpException(
    { statusCode: status, code, message, ...(params ? { params } : {}) },
    status,
  );
}

/** A zod validation failure: a stable code for clients, with the raw issues kept in the body. */
export function validationError(issues: unknown): BadRequestException {
  return appError(
    BadRequestException,
    'VALIDATION_FAILED',
    'Validation failed',
    undefined,
    { issues },
  );
}
