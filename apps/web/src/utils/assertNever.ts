export function assertNever(value: never): never {
  throw new Error(`未处理的类型：${String(value)}`);
}
