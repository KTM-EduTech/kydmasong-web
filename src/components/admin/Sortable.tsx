"use client";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  KeyboardCode,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, hasSortableData, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import { GripVertical } from "@/components/icons";

/**
 * Closest row by vertical distance only. Every list here is a single vertical column, but some rows are
 * indented (navigation levels), which shifts their centre sideways; the default closestCenter then
 * sometimes picked a row two places away, so keyboard moves (Space, arrow, Space) skipped or stuck.
 */
const closestVertical: CollisionDetection = ({ collisionRect, droppableRects, droppableContainers }) => {
  const y = collisionRect.top + collisionRect.height / 2;
  return droppableContainers
    .flatMap((c) => {
      const r = droppableRects.get(c.id);
      return r ? [{ id: c.id, data: { droppableContainer: c, value: Math.abs(r.top + r.height / 2 - y) } }] : [];
    })
    .sort((a, b) => a.data.value - b.data.value);
};

/**
 * Keyboard: each Arrow Up / Arrow Down moves exactly one place, by list position rather than by
 * on-screen distance (which indented rows threw off). The position is tracked here instead of being
 * read back from dnd-kit's `over`, which lags behind quick repeated key presses. Other keys are ignored.
 */
function makeOneStepKeyboard(): { coordinateGetter: KeyboardCoordinateGetter; reset: () => void } {
  const pos: { current: { id: string | number; index: number } | null } = { current: null };
  const reset = () => {
    pos.current = null;
  };
  const coordinateGetter: KeyboardCoordinateGetter = (event, { context: { active, collisionRect, droppableRects, droppableContainers } }) => {
    if (event.code !== KeyboardCode.Up && event.code !== KeyboardCode.Down) return undefined;
    event.preventDefault();
    if (!active || !collisionRect) return undefined;
    const indexOf = (id: string | number) => {
      const c = droppableContainers.get(id);
      return c && hasSortableData(c) ? c.data.current.sortable.index : -1;
    };
    const activeIndex = indexOf(active.id);
    if (pos.current?.id !== active.id) pos.current = { id: active.id, index: activeIndex };
    const to = pos.current.index + (event.code === KeyboardCode.Down ? 1 : -1);
    const target = droppableContainers.getEnabled().find((c) => indexOf(c.id) === to);
    const rect = target ? droppableRects.get(target.id) : undefined;
    if (!rect) return undefined;
    pos.current = { id: active.id, index: to };
    // Line the dragged row up with the target row (bottom edges when moving below the active row).
    const y = to > activeIndex ? rect.top + rect.height - collisionRect.height : rect.top;
    return { x: collisionRect.left, y };
  };
  return { coordinateGetter, reset };
}

/** Drag-and-drop (and keyboard: Space, arrows, Space) sortable list. */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  render,
}: {
  items: T[];
  onReorder: (items: T[]) => void;
  render: (item: T, handle: React.ReactNode, index: number) => React.ReactNode;
}) {
  // One position tracker per list, kept for the component's lifetime.
  const [{ coordinateGetter, reset }] = useState(makeOneStepKeyboard);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    reset();
    if (!e.over || e.active.id === e.over.id) return;
    const from = items.findIndex((i) => i.id === e.active.id);
    const to = items.findIndex((i) => i.id === e.over!.id);
    onReorder(arrayMove(items, from, to));
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestVertical}
      onDragStart={reset}
      onDragCancel={reset}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <SortableRow key={item.id} id={item.id}>
              {(handle) => render(item, handle, idx)}
            </SortableRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, children }: { id: string; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      className="cursor-grab touch-none rounded-md p-1.5 text-muted hover:bg-bg-alt active:cursor-grabbing"
      aria-label="Drag to reorder"
      {...attributes}
      {...listeners}
    >
      <GripVertical size={18} />
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: "relative" }}
      className={isDragging ? "opacity-80 shadow-xl" : ""}
    >
      {children(handle)}
    </li>
  );
}
