import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import type { Request } from 'express';
import { Observable } from 'rxjs';

/**
 * Names the request after its route (`POST /api/wallet/redeem`), so Application Insights groups requests by
 * endpoint instead of showing every one as `POST`. Does nothing when telemetry is off.
 */
@Injectable()
export class HttpRouteInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const span = trace.getActiveSpan();

    if (span && context.getType() === 'http') {
      const req = context.switchToHttp().getRequest<Request>();
      const route = `${req.baseUrl}${(req.route as { path: string }).path}`;

      span.setAttribute('http.route', route);
      span.updateName(`${req.method} ${route}`);
    }

    return next.handle();
  }
}
