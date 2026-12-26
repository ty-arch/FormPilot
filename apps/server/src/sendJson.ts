import type { ServerResponse } from 'node:http';

export interface JsonOptions {
  status?: number;
  headers?: Record<string, string>;
}

/** 默认 200。仅处理有 JSON 响应体的请求，额外响应头由调用方提供。 */
export function sendJson(res: ServerResponse, data: unknown, options: JsonOptions = {}): void {
  if (res.headersSent || res.writableEnded || res.destroyed) {
    return;
  }
  const { status = 200, headers = {} } = options;
  const newHeaders = { 'Content-Type': 'application/json; charset=utf-8', ...headers };
  const body = JSON.stringify(data);
  for (const [name, value] of Object.entries(newHeaders)) {
    res.setHeader(name, value);
  }
  res.statusCode = status;
  res.end(body);
}
