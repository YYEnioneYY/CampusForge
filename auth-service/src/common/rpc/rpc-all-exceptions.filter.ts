import {
  ArgumentsHost,
  Catch,
  Logger,
  RpcExceptionFilter,
} from '@nestjs/common';

import { RpcException } from '@nestjs/microservices';

import {
  Observable,
  throwError,
} from 'rxjs';

import {
  RpcErrorCode,
} from './rpc-error-code';

@Catch()
export class RpcAllExceptionsFilter
  implements RpcExceptionFilter<unknown>
{
  private readonly logger =
    new Logger(RpcAllExceptionsFilter.name);

  catch(
    exception: unknown,
    _host: ArgumentsHost,
  ): Observable<never> {
    if (exception instanceof RpcException) {
      return throwError(
        () => exception.getError(),
      );
    }

    this.logUnexpectedException(exception);

    return throwError(() => ({
      code:
        RpcErrorCode.INTERNAL_ERROR,

      message:
        'Internal server error',
    }));
  }

  private logUnexpectedException(
    exception: unknown,
  ): void {
    if (exception instanceof Error) {
      this.logger.error(
        exception.message,
        exception.stack,
      );

      return;
    }

    this.logger.error(
      `Unhandled non-Error RPC exception: ${String(exception)}`,
    );
  }
}