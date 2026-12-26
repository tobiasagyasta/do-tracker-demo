import {
  GridCellKind,
  type GridCell,
  type ProvideEditorCallback,
  type ProvideEditorComponent,
  type TextCell,
} from "@glideapps/glide-data-grid";
import {
  addDays,
  addMonths,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { id } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { date } from "./domain";

type DateCell = TextCell & {
  calendar: { label: string; fallback: string; min: string };
};
function isDateCell(cell: GridCell): cell is DateCell {
  return (
    cell.kind === GridCellKind.Text && "calendar" in cell && !!cell.calendar
  );
}
const DateEditor: ProvideEditorComponent<GridCell> = ({
  value,
  target,
  initialValue,
  onChange,
  onFinishedEditing,
}) => {
  const [month, setMonth] = useState(() => {
    if (!isDateCell(value)) return startOfMonth(new Date());
    const { min, fallback } = value.calendar;
    const selected = [value.data, fallback, min].find(date);
    const anchor = date(min) && selected && selected < min ? min : selected;
    return startOfMonth(anchor ? parseISO(anchor) : new Date());
  });
  if (!isDateCell(value)) return null;
  const { label, min } = value.calendar;
  const first = startOfWeek(month, { weekStartsOn: 1 });
  const above =
    target.y + target.height + 282 > window.innerHeight && target.y > 282;
  const commit = (day: string) =>
    onFinishedEditing({ ...value, data: day, displayData: day }, [1, 0]);
  return (
    <div className="do-lookup">
      <CalendarDays size={15} />
      <input
        autoFocus
        aria-label={label}
        placeholder="YYYY-MM-DD"
        value={value.data}
        onFocus={(e) => {
          if (initialValue === undefined) e.target.select();
        }}
        onChange={(e) =>
          onChange({
            ...value,
            data: e.target.value,
            displayData: e.target.value,
          })
        }
      />
      <div
        role="dialog"
        aria-label={`Pilih ${label}`}
        className={`do-calendar ${above ? "above" : ""}`}
        onMouseDown={(e) => e.preventDefault()}
      >
        <div>
          <button
            aria-label="Bulan sebelumnya"
            onClick={() => setMonth(addMonths(month, -1))}
          >
            <ChevronLeft size={16} />
          </button>
          <strong aria-live="polite">
            {format(month, "MMMM yyyy", { locale: id })}
          </strong>
          <button
            aria-label="Bulan berikutnya"
            onClick={() => setMonth(addMonths(month, 1))}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((s) => (
          <small key={s}>{s}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const day = addDays(first, i);
          const iso = format(day, "yyyy-MM-dd");
          return (
            <button
              key={iso}
              aria-label={format(day, "d MMMM yyyy", { locale: id })}
              aria-pressed={iso === value.data}
              disabled={date(min) && iso < min}
              className={day.getMonth() !== month.getMonth() ? "outside" : ""}
              onClick={() => commit(iso)}
            >
              {day.getDate()}
            </button>
          );
        })}
        <button className="clear" onClick={() => commit("")}>
          Kosongkan
        </button>
      </div>
    </div>
  );
};
export const provideDate: ProvideEditorCallback<GridCell> = (cell) =>
  isDateCell(cell)
    ? {
        editor: DateEditor,
        disablePadding: true,
        styleOverride: { overflow: "visible", width: 256 },
      }
    : undefined;
