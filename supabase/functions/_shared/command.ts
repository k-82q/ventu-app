import { requireAuthenticatedUser } from "./auth.ts";
import type { JwtVerifier } from "./auth.ts";
import { errorResponse, HttpError, internalErrorResponse, preflightResponse, successResponse } from "./http.ts";
import { readIdempotencyKey, requireIdempotencyKey } from "./idempotency.ts";
import { createLogger, resolveCorrelationId } from "./logger.ts";
type CommandContext = {
  request: Request;
  userId: string;
  token: string;
  correlationId: string;
  idempotencyKey: string | null;
  logger: ReturnType<typeof createLogger>;
};
type CommandOptions = {
  verifyJwt: JwtVerifier;
  requireIdempotency?: boolean;
  loggerSink?: (line: string) => void;
  handler: (ctx: CommandContext) => Promise<{ data: unknown; status?: number }>;
};
export function createCommandHandler(options: CommandOptions) {
  return async (request: Request): Promise<Response> =>{
    const correlationId = resolveCorrelationId(request);
    const logger = createLogger(correlationId, options.loggerSink);
    logger.info("command.received", {
      method: request.method,
      path: new URL(request.url).pathname
    });
    if (request.method === "OPTIONS") {
      return preflightResponse(correlationId);
    }
    try {
      const auth = await requireAuthenticatedUser(request, options.verifyJwt);
      const idempotencyKey = options.requireIdempotency ? requireIdempotencyKey(request) : readIdempotencyKey(request);
      const result = await options.handler({
        request,
        ...auth,
        correlationId,
        idempotencyKey,
        logger
      });
      const status = result.status ?? 200;
      logger.info("command.completed", {
        status
      });
      return successResponse(result.data, correlationId, status);
    } catch (error) {
      if (error instanceof HttpError) {
        logger.error("command.failed", {
          status: error.status,
          code: error.code
        });
        return errorResponse(error, correlationId);
      }
      logger.error("command.failed", {
        status: 500,
        code: "INTERNAL_ERROR"
      });
      return internalErrorResponse(correlationId);
    }
  };
}
