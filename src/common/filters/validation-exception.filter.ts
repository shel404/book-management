import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';

@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    // const exceptionResponse = exception.getResponse();

    // Handle validation errors specifically
    // if (
    //   typeof exceptionResponse === 'object' &&
    //   'message' in exceptionResponse
    // ) {
    //   const message = exceptionResponse.message;

    //   if (Array.isArray(message)) {
    //     // This is a validation error from class-validator
    //     return response.status(status).json({
    //       statusCode: status,
    //       error: 'Bad Request',
    //       message: 'Validation failed',
    //       details: message,
    //     });
    //   }
    // }

    // Handle other BadRequestExceptions
    response.status(status).json({
      statusCode: status,
      error: 'Bad Request',
      message: exception.message,
    });
  }
}
