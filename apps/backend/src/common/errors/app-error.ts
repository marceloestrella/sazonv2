import type { HttpException } from '@nestjs/common';

type HttpExceptionConstructor<T extends HttpException> = new (
  body: object,
) => T;

export function appError<T extends HttpException>(
  Ctor: HttpExceptionConstructor<T>,
  code: string,
  message: string,
  params?: Record<string, string | number>,
): T {
  const statusCode = new Ctor('x' as never).getStatus();
  return new Ctor({
    statusCode,
    code,
    message,
    ...(params ? { params } : {}),
  });
}
