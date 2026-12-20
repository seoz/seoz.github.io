import type { Project } from "@/src/types/content";

function validText(value: unknown) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === 2 && "en" in value && "ko" in value
    && [value.en, value.ko].every((text) =>
      typeof text === "string" && text.length <= 12000 && /\S/.test(text));
}

function optionalUrl(value: unknown, image = false) {
  return typeof value === "string" && value.length <= 2048 &&
    (value === "" || /^https?:\/\/[^\s]+$/.test(value)
      || (image && /^\/[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/.test(value)));
}

export function isValidProject(value: unknown, id: string): value is Project {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  return Object.keys(data).length === 7 && data.id === id && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
    && validText(data.title) && validText(data.description)
    && optionalUrl(data.image, true) && optionalUrl(data.demoUrl) && optionalUrl(data.sourceUrl)
    && typeof data.order === "number" && Number.isInteger(data.order) && data.order >= 0 && data.order <= 10000;
}
