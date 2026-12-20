export function isWebUrl(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2048 && /^https?:\/\/[^\s]+$/.test(value);
}

export function isImagePath(value: unknown): value is string {
  return isWebUrl(value) || (typeof value === "string" && value.length <= 2048
    && /^\/[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/.test(value));
}
