import type { ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { projectCategoryNames } from "@/src/lib/i18n";
import { categoriesFor } from "@/src/lib/projects";
import type { Project } from "@/src/types/content";

type ListProps = {
  projects: Project[];
  disabled: boolean;
  onMove: (from: string, to: string) => void;
  actions: (project: Project) => ReactNode;
};

function ProjectRow({ project, index, projects, disabled, onMove, actions }: ListProps & {
  project: Project;
  index: number;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: project.id, disabled });
  const labels = categoriesFor(project).map((id) => projectCategoryNames[id].en);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative flex flex-wrap items-center gap-3 border-b border-[var(--line)] py-4 ${isDragging ? "z-10 bg-[var(--surface)] shadow-lg" : ""}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        ref={setActivatorNodeRef}
        className="flex h-11 w-11 touch-none cursor-grab items-center justify-center rounded-lg border border-[var(--line)] hover:bg-[var(--surface-soft)] active:cursor-grabbing"
        disabled={disabled}
        aria-label={`Reorder ${project.title.en}`}
      >
        <GripVertical size={20} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <h2 className="font-black">{project.order} · {project.title.en}</h2>
        <p lang="ko" className="text-sm text-[var(--muted)]">{project.title.ko}</p>
        <p className="mt-1 text-xs font-bold">{labels.join(" · ") || projectCategoryNames.uncategorized.en}</p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <button type="button" className="row-action" aria-label={`Move ${project.title.en} up`}
          disabled={disabled || index === 0} onClick={() => onMove(project.id, projects[index - 1].id)}>
          <ArrowUp size={16} />
        </button>
        <button type="button" className="row-action" aria-label={`Move ${project.title.en} down`}
          disabled={disabled || index === projects.length - 1} onClick={() => onMove(project.id, projects[index + 1].id)}>
          <ArrowDown size={16} />
        </button>
        {actions(project)}
      </div>
    </li>
  );
}

export function ProjectList(props: ListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) props.onMove(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={props.projects} strategy={verticalListSortingStrategy}>
        <ol className="mt-3">
          {props.projects.map((project, index) => (
            <ProjectRow key={project.id} {...props} project={project} index={index} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
