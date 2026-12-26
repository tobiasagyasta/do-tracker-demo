import {
  GridCellKind,
  type GridCell,
  type ProvideEditorCallback,
  type ProvideEditorComponent,
  type TextCell,
} from "@glideapps/glide-data-grid";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { key, type Entry } from "./domain";

type LookupCell = TextCell & { lookup: { label: string; options: Entry[] } };

function isLookup(cell: GridCell): cell is LookupCell {
  return cell.kind === GridCellKind.Text && "lookup" in cell && !!cell.lookup;
}

const LookupEditor: ProvideEditorComponent<GridCell> = ({
  value,
  target,
  initialValue,
  onChange,
  onFinishedEditing,
}) => {
  const [query, setQuery] = useState(initialValue ?? "");
  const [cursor, setCursor] = useState(-1);
  const listId = useId();
  const active = useRef<HTMLDivElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [cursor, query]);
  if (!isLookup(value)) return null;
  const { label, options } = value.lookup;
  const search = key(query).replaceAll(" ", "");
  const matches = options.filter((e) =>
    key(`${e.name} ${e.label}`).replaceAll(" ", "").includes(search),
  );
  const selected =
    cursor >= 0 ? cursor : search && matches.length === 1 ? 0 : -1;
  const above =
    target.y + target.height + 220 > window.innerHeight && target.y > 220;
  const commit = (name: string, direction: -1 | 1) => {
    onFinishedEditing({ ...value, data: name, displayData: name }, [
      direction,
      0,
    ]);
  };
  return (
    <div className="do-lookup">
      <Search size={15} />
      <input
        role="combobox"
        aria-label={label}
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          selected >= 0 ? `${listId}-${selected}` : undefined
        }
        autoFocus
        autoComplete="off"
        placeholder={`Cari ${label}…`}
        value={value.data}
        onFocus={(e) => {
          if (initialValue === undefined) e.target.select();
        }}
        onChange={(e) => {
          const text = e.target.value;
          setQuery(text);
          setCursor(-1);
          onChange({ ...value, data: text, displayData: text });
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            const n = matches.length;
            if (n)
              setCursor(
                e.key === "ArrowDown"
                  ? (selected + 1) % n
                  : selected <= 0
                    ? n - 1
                    : selected - 1,
              );
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            commit(matches[selected]?.name ?? value.data, e.shiftKey ? -1 : 1);
          }
        }}
      />
      <div role="listbox" id={listId} className={above ? "above" : ""}>
        {matches.map((entry, i) => (
          <div
            key={entry.id}
            id={`${listId}-${i}`}
            ref={i === selected ? active : undefined}
            role="option"
            aria-selected={i === selected}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commit(entry.name, 1)}
          >
            {entry.name}
            {entry.label && entry.label !== entry.name && (
              <small>{entry.label}</small>
            )}
          </div>
        ))}
        {!matches.length && <p>Tidak ditemukan di Master Data.</p>}
      </div>
    </div>
  );
};

export const provideLookup: ProvideEditorCallback<GridCell> = (cell) =>
  isLookup(cell)
    ? {
        editor: LookupEditor,
        disablePadding: true,
        styleOverride: { overflow: "visible", width: 250 },
      }
    : undefined;
