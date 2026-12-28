import { ApiErrorSchema, type ApiError } from '@formpilot/shared';
import type { z } from 'zod';

export type RequestError =
  | { type: 'NETWORK_ERROR'; message: string }
  | { type: 'HTTP_ERROR'; status: number; code?: ApiError['code']; message: string }
  | { type: 'PARSE_ERROR'; message: string }
  | { type: 'VALIDATION_ERROR'; message: string }
  | { type: 'ABORT_ERROR'; message: string };

export type RequestResult<T> = { success: true; data: T } | { success: false; error: RequestError };

function httpError(status: number, body: unknown): RequestError {
  const result = ApiErrorSchema.safeParse(body);
  if (result.success) {
    return { type: 'HTTP_ERROR', status, ...result.data };
  }

  // 网关可能返回 HTML，旧版客户端也可能无法识别新的业务错误码。
  return { type: 'HTTP_ERROR', status, message: `请求失败（HTTP ${status}）` };
}

/** 用于成功时返回 JSON 的接口。schema 描述完整响应，包括业务成功码。 */
export async function request<T extends z.ZodType>(
  url: string,
  schema: T,
  options?: RequestInit,
): Promise<RequestResult<z.output<T>>> {
  let response: Response | undefined;
  let body: unknown;

  try {
    response = await fetch(url, options);
    body = await response.json();
  } catch (error) {
    // 收到响应头后，读取响应体期间仍然可能被取消。
    if (options?.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) {
      return { success: false, error: { type: 'ABORT_ERROR', message: '请求已取消' } };
    }
    if (response && !response.ok) {
      return { success: false, error: httpError(response.status, undefined) };
    }
    if (response && error instanceof SyntaxError) {
      return { success: false, error: { type: 'PARSE_ERROR', message: '响应不是有效的 JSON' } };
    }
    return { success: false, error: { type: 'NETWORK_ERROR', message: '请求或响应读取失败' } };
  }

  if (!response.ok) {
    return { success: false, error: httpError(response.status, body) };
  }

  const result = await schema.safeParseAsync(body);
  if (!result.success) {
    return {
      success: false,
      error: { type: 'VALIDATION_ERROR', message: '响应数据不符合接口约定' },
    };
  }
  return { success: true, data: result.data };
}
