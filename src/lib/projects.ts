import { projectCategories, type Project, type ProjectCategory } from "@/src/types/content";

// Defaults for projects published before categories were available.
const originalCategories = new Map<string, ProjectCategory[]>([
  ["mochi-shooter", ["games"]],
  ["mochi-defense", ["games"]],
  ["vocapros", ["education"]],
  ["earnit", ["ai", "education"]],
  ["skyvolt", ["games"]],
  ["desktag", ["productivity", "macos"]],
  ["receipts-scanner", ["ai", "productivity"]],
  ["focus-time", ["productivity", "macos"]],
  ["image-markup", ["productivity", "chrome"]],
  ["bookmark-smart", ["productivity", "chrome"]],
  ["quickpaste", ["productivity", "chrome"]],
]);

export function categoriesFor(project: Project): ProjectCategory[] {
  return project.categories ?? originalCategories.get(project.id) ?? [];
}

export function projectGroups(projects: Project[]) {
  return [...projectCategories, "uncategorized" as const].map((id) => ({
    id,
    items: projects.filter((project) => {
      const categories = categoriesFor(project);
      return id === "uncategorized" ? !categories.length : categories.includes(id);
    }),
  })).filter((group) => group.items.length > 0);
}

export function projectOrderUpdates(projects: Project[], fromId: string, toId: string) {
  const from = projects.findIndex((item) => item.id === fromId);
  const to = projects.findIndex((item) => item.id === toId);
  if (from === to || from < 0 || to < 0) return [];
  const next = [...projects];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next.flatMap(({ id, order }, index) =>
    order === index + 1 ? [] : [{ id, order: index + 1 }]);
}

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
  const { categories } = data;
  if ("categories" in data && (!Array.isArray(categories)
    || categories.length > projectCategories.length || new Set(categories).size !== categories.length
    || !categories.every((id) => projectCategories.includes(id)))) return false;
  return Object.keys(data).length === ("categories" in data ? 8 : 7) && data.id === id && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
    && validText(data.title) && validText(data.description)
    && optionalUrl(data.image, true) && optionalUrl(data.demoUrl) && optionalUrl(data.sourceUrl)
    && typeof data.order === "number" && Number.isInteger(data.order) && data.order >= 0 && data.order <= 10000;
}
