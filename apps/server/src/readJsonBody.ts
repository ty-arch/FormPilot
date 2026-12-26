export type JsonBodyResult =
  { ok: true; data: unknown } | { ok: false; code: 'INVALID_JSON' | 'PAYLOAD_TOO_LARGE' };

/** 只处理字节上限和 JSON 语法。读取流时发生的异常交给调用方处理。 */
export async function readJsonBody(
  req: AsyncIterable<Buffer>,
  maxBytes: number,
): Promise<JsonBodyResult> {
  const chunks: Buffer<ArrayBufferLike>[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      return {
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
      };
    }
    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks).toString('utf8');

  try {
    const data = JSON.parse(body);
    return {
      ok: true,
      data,
    };
  } catch {
    return {
      ok: false,
      code: 'INVALID_JSON',
    };
  }
}
