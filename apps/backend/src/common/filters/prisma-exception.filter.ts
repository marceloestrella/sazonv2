import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  Catch,
  ExceptionFilter,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

import { appError } from '../errors/app-error';
// Converts Prisma's database errors into the same JSON error shape as every
// other thrown HttpException, instead of a bare 500 "Internal server error"
// leaking a raw stack trace to the client. Every unique-constraint violation
// in the app (duplicate table number, email, gift-card code, ...) used to
// crash the request this way — this is the global safety net for all of
// them, with a couple of fields worded specifically for a clearer message.
@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const httpException = this.toHttpException(exception);
    const body = httpException.getResponse();
    response
      .status(httpException.getStatus())
      .json(
        typeof body === 'string'
          ? { statusCode: httpException.getStatus(), message: body }
          : body,
      );
  }

  private toHttpException(exception: unknown): HttpException {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return this.uniqueConstraintError(exception);
        case 'P2025':
          return appError(
            NotFoundException,
            'COMMON_RECORD_NO_LONGER_EXISTS_IT_MAY',
            'That record no longer exists — it may have just been changed or removed by someone else.',
          );
        case 'P2003':
          return appError(
            BadRequestException,
            'COMMON_ACTION_REFERENCES_SOMETHING_DOES_NOT_EXIST',
            'This action references something that does not exist or was already removed.',
          );
        default:
          return appError(
            InternalServerErrorException,
            'COMMON_SOMETHING_WENT_WRONG_PLEASE_TRY_AGAIN',
            'Something went wrong. Please try again.',
          );
      }
    }
    return appError(
      BadRequestException,
      'COMMON_REQUEST_COULD_NOT_BE_PROCESSED',
      'The request could not be processed.',
    );
  }

  private uniqueConstraintError(
    exception: Prisma.PrismaClientKnownRequestError,
  ): HttpException {
    const target = (exception.meta?.target as string[] | undefined) ?? [];

    if (target.includes('number') && target.includes('floorId')) {
      return appError(
        ConflictException,
        'COMMON_TABLE_NUMBER_TAKEN',
        'That table number is already used on this floor. Choose a different number.',
      );
    }
    if (target.includes('qrToken')) {
      return appError(
        ConflictException,
        'COMMON_QR_ALREADY_ASSIGNED',
        'That QR code is already assigned to another table.',
      );
    }
    if (target.includes('email')) {
      return appError(
        ConflictException,
        'COMMON_EMAIL_IN_USE',
        'That email address is already in use.',
      );
    }
    if (target.includes('code')) {
      return appError(
        ConflictException,
        'COMMON_CODE_IN_USE',
        'That code is already in use.',
      );
    }
    if (target.includes('name')) {
      return appError(
        ConflictException,
        'COMMON_NAME_IN_USE',
        'That name is already in use. Choose a different one.',
      );
    }

    const fields = target.join(', ') || 'value';
    return appError(
      ConflictException,
      'COMMON_RECORD_EXISTS',
      `A record with this ${fields} already exists.`,
      { fields },
    );
  }
}
