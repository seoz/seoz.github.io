import { useState } from "react";
import { categoriesFor, projectGroups } from "@/src/lib/projects";
import ReactMarkdown from "react-markdown";
import { ArrowUpRight, Code2 } from "lucide-react";
import { useProjects } from "@/src/hooks/useProjects";
import { localize, projectCategoryNames, uiCopy } from "@/src/lib/i18n";
import type { Language } from "@/src/types/content";

function projectDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function Projects({ language }: { language: Language }) {
  const { projects, status } = useProjects();
  const copy = uiCopy[language];
  const [selected, setSelected] = useState("all");
  const filters = [
    { id: "all", label: copy.all, items: projects },
    ...projectGroups(projects).map(({ id, items }) => ({
      id, items, label: localize(projectCategoryNames[id], language),
    })),
  ];
  const active = filters.find(({ id }) => id === selected) ?? filters[0];

  return (
    <section className="mx-auto max-w-[1480px] px-5 pb-16 pt-8 sm:px-8 lg:px-12 lg:pt-12">
      <p className="section-eyebrow">{copy.navPortfolio}</p>
      <h1 className="mt-3 text-[clamp(2.4rem,5vw,5rem)] font-black leading-tight tracking-[-0.055em]">{copy.projectsTitle}</h1>
      {projects.length > 0 && (
        <div role="group" aria-label={copy.filterProjects} className="mt-6 flex flex-wrap gap-2">
          {filters.map(({ id, label, items }) => (
            <button
              key={id}
              type="button"
              aria-pressed={active.id === id}
              className={`filter-button min-h-11 ${active.id === id ? "active" : ""}`}
              onClick={() => setSelected(id)}
            >
              {label} <span className="font-mono">{items.length}</span>
            </button>
          ))}
        </div>
      )}
      {projects.length === 0 && (
        <p role="status" className="mt-10 border-y border-[var(--line)] py-12 text-[var(--muted)]">
          {status === "loading" ? copy.projectsLoading : status === "error" ? copy.projectsError : copy.portfolioEmpty}
        </p>
      )}
      <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {active.items.map((project) => (
          <article key={project.id} className="flex min-w-0 flex-col overflow-hidden border border-[var(--line)] bg-[var(--surface)] [overflow-wrap:anywhere]">
            {/* eslint-disable-next-line @next/next/no-img-element -- Static export with user-provided cover URLs. */}
            {project.image && <img src={project.image} alt="" loading="lazy" className="aspect-video w-full bg-[var(--surface-soft)] object-contain" />}
            <div className="flex flex-1 flex-col p-6">
              <h2 className="text-2xl font-black tracking-tight">{localize(project.title, language)}</h2>
              {categoriesFor(project).length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {categoriesFor(project).map((id) => (
                    <li key={id} className="rounded-full bg-[var(--surface-soft)] px-3 py-1 text-xs font-bold">
                      {localize(projectCategoryNames[id], language)}
                    </li>
                  ))}
                </ul>
              )}
              <div className="prose-copy mt-4 text-sm leading-6 text-[var(--muted)]">
                <ReactMarkdown>{localize(project.description, language)}</ReactMarkdown>
              </div>
              {(project.demoUrl || project.sourceUrl) && (
                <div className="mt-auto flex flex-wrap gap-3 pt-6">
                  {project.demoUrl && (
                    <a className="social-link max-w-full" href={project.demoUrl} target="_blank" rel="noreferrer">
                      <span>{projectDomain(project.demoUrl) || copy.projectDemo}</span>
                      <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
                    </a>
                  )}
                  {project.sourceUrl && <a className="social-link" href={project.sourceUrl} target="_blank" rel="noreferrer"><Code2 size={16} /> {copy.projectSource}</a>}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
