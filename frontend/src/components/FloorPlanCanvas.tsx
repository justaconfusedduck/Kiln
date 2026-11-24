import { useRef, useState } from "react";
import { FloorPlanElement, TableStatus } from "../api";

interface Props {
  tables: TableStatus[];
  elements: FloorPlanElement[];
  adminMode: boolean;
  selectedTableId: number | null;
  selectedElementId: string | null;
  onSelectTable: (table: TableStatus) => void;
  onSelectElement: (el: FloorPlanElement) => void;
  onMoveTable: (id: number, x: number, y: number) => void;
  onMoveElement: (id: string, x: number, y: number) => void;
}

const STATUS_STYLE: Record<
  TableStatus["status"],
  { fill: string; stroke: string; text: string }
> = {
  available: { fill: "#d1fae5", stroke: "#059669", text: "#065f46" },
  too_small: { fill: "#f5f5f4", stroke: "#a8a29e", text: "#78716c" },
  booked: { fill: "#fee2e2", stroke: "#dc2626", text: "#991b1b" },
};

export default function FloorPlanCanvas({
  tables,
  elements,
  adminMode,
  selectedTableId,
  selectedElementId,
  onSelectTable,
  onSelectElement,
  onMoveTable,
  onMoveElement,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<
    | { type: "table"; id: number; dx: number; dy: number }
    | { type: "element"; id: string; dx: number; dy: number }
    | null
  >(null);

  const toSvgCoords = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 800,
      y: ((e.clientY - rect.top) / rect.height) * 500,
    };
  };

  const handleTableDown = (e: React.PointerEvent, t: TableStatus) => {
    e.stopPropagation();
    if (!adminMode) {
      if (t.status === "available") onSelectTable(t);
      return;
    }
    onSelectTable(t);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toSvgCoords(e);
    setDragging({ type: "table", id: t.id, dx: pt.x - t.x, dy: pt.y - t.y });
  };

  const handleElementDown = (e: React.PointerEvent, el: FloorPlanElement) => {
    if (!adminMode) return;
    e.stopPropagation();
    onSelectElement(el);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toSvgCoords(e);
    setDragging({
      type: "element",
      id: el.id,
      dx: pt.x - el.x,
      dy: pt.y - el.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !adminMode) return;
    const pt = toSvgCoords(e);
    if (dragging.type === "table") {
      const t = tables.find((x) => x.id === dragging.id);
      if (!t) return;
      const nx = Math.max(0, Math.min(800 - t.width, Math.round(pt.x - dragging.dx)));
      const ny = Math.max(0, Math.min(500 - t.height, Math.round(pt.y - dragging.dy)));
      onMoveTable(dragging.id, nx, ny);
    } else {
      const el = elements.find((x) => x.id === dragging.id);
      if (!el) return;
      const nx = Math.max(0, Math.min(800 - el.width, Math.round(pt.x - dragging.dx)));
      const ny = Math.max(0, Math.min(500 - el.height, Math.round(pt.y - dragging.dy)));
      onMoveElement(dragging.id, nx, ny);
    }
  };

  const handlePointerUp = () => setDragging(null);

  const zones = elements.filter(
    (e) => e.kind === "under_roof" || e.kind === "open_roof"
  );
  const fixtures = elements.filter(
    (e) => e.kind === "window" || e.kind === "door"
  );

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
      <svg
        ref={svgRef}
        viewBox="0 0 800 500"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full h-auto rounded-lg bg-stone-50 border border-stone-200 select-none touch-none"
      >
        <text x="16" y="20" fontSize="11" fill="#78716c">
          {adminMode
            ? "Admin Layout Editor — drag tables, zones, windows, or doors; click any item to edit"
            : "Click an available (green) table to reserve"}
        </text>

        {/* Layer 1: Under Roof & Open Roof Zones */}
        {zones.map((el) => {
          const isOpen = el.kind === "open_roof";
          const isSel = adminMode && selectedElementId === el.id;
          return (
            <g
              key={el.id}
              onPointerDown={(e) => handleElementDown(e, el)}
              style={{ cursor: adminMode ? "grab" : "default" }}
            >
              <rect
                x={el.x}
                y={el.y}
                width={el.width}
                height={el.height}
                rx={12}
                fill={isOpen ? "#f0f9ff" : "#fafaf9"}
                stroke={isSel ? "#111827" : isOpen ? "#38bdf8" : "#d6d3d1"}
                strokeWidth={isSel ? 3 : 2}
                strokeDasharray={isOpen ? "8 5" : undefined}
              />
              <text
                x={el.x + 12}
                y={el.y + 18}
                fontSize="11"
                fontWeight="600"
                fill={isOpen ? "#0369a1" : "#57534e"}
              >
                {isOpen ? "☀ " : "⌂ "}
                {el.label}
              </text>
            </g>
          );
        })}

        {/* Layer 2: Windows & Doors */}
        {fixtures.map((el) => {
          const isWin = el.kind === "window";
          const isSel = adminMode && selectedElementId === el.id;
          return (
            <g
              key={el.id}
              onPointerDown={(e) => handleElementDown(e, el)}
              style={{ cursor: adminMode ? "grab" : "default" }}
            >
              <rect
                x={el.x}
                y={el.y}
                width={el.width}
                height={el.height}
                rx={3}
                fill={isWin ? "#7dd3fc" : "#d97706"}
                stroke={isSel ? "#111827" : isWin ? "#0284c7" : "#92400e"}
                strokeWidth={isSel ? 2.5 : 1.5}
              />
              {!isWin && (
                <text
                  x={el.x + el.width / 2}
                  y={el.y + el.height + 12}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#92400e"
                >
                  {el.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Layer 3: Dining Tables */}
        {tables.map((t) => {
          const style = adminMode
            ? { fill: "#e0f2fe", stroke: "#0284c7", text: "#0c4a6e" }
            : STATUS_STYLE[t.status];
          const isSelected = selectedTableId === t.id;
          return (
            <g
              key={t.id}
              onPointerDown={(e) => handleTableDown(e, t)}
              style={{
                cursor: adminMode
                  ? "grab"
                  : t.status === "available"
                    ? "pointer"
                    : "not-allowed",
              }}
            >
              <rect
                x={t.x}
                y={t.y}
                width={t.width}
                height={t.height}
                rx={10}
                fill={style.fill}
                stroke={isSelected ? "#111827" : style.stroke}
                strokeWidth={isSelected ? 3 : 2}
              />
              <text
                x={t.x + t.width / 2}
                y={t.y + t.height / 2 - 4}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill={style.text}
              >
                {t.label}
              </text>
              <text
                x={t.x + t.width / 2}
                y={t.y + t.height / 2 + 14}
                textAnchor="middle"
                fontSize="11"
                fill={style.text}
              >
                Seats {t.capacity}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-600">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-200 border border-emerald-600" />
          Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-red-200 border border-red-600" />
          Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-stone-200 border border-stone-400" />
          Too small
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-stone-100 border border-stone-400" />
          Under Roof
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-sky-50 border border-dashed border-sky-400" />
          Open Roof
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm bg-sky-300 border border-sky-600" />
          Window
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm bg-amber-600 border border-amber-800" />
          Door
        </span>
      </div>
    </div>
  );
}
