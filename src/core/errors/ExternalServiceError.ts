import AppError from './AppError';

export class ExternalServiceError extends AppError {
  constructor(message: string = 'External service error', public serviceName?: string) {
    super(message, 502, true);
  }
}

export default ExternalServiceError;
