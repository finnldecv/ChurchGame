import { controlRows, touchControlRows, type ControlRow } from "../../settings/controlLabels";
import { useInputModeStore } from "../../stores/inputModeStore";

function RowList({ label, rows }: { label: string; rows: ControlRow[] }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {rows.map((row) => (
        <li
          key={row.id}
          className="border-border-default flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border px-3 py-2"
        >
          <span className="font-semibold">{row.action}</span>
          <span className="flex flex-wrap items-center justify-end gap-1">
            {row.keys.map((key) => (
              <kbd
                key={key}
                className="bg-bg-surface-muted text-text-primary border-border-default min-w-7 rounded-lg border px-2 py-0.5 text-center font-sans text-sm font-bold"
              >
                {key}
              </kbd>
            ))}
            {row.hint && <span className="text-text-muted text-sm">{row.hint}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Controls tab: a read-only list of the touch controls and of the keyboard and mouse
 * bindings (built from `inputBindings.ts` so it is never out of date). The list for the device in
 * use comes first. Nothing here changes a setting.
 */
export function ControlsTab() {
  const touch = useInputModeStore((state) => state.mode === "touch");
  const sections = [
    { id: "touch", title: "Touch", rows: touchControlRows() },
    { id: "keys", title: "Keyboard and mouse", rows: controlRows() },
  ];
  if (!touch) sections.reverse();
  return (
    <div className="flex flex-col gap-4">
      {sections.map((section) => (
        <section key={section.id} className="flex flex-col gap-2">
          <h3 className="text-text-muted text-sm font-semibold">{section.title}</h3>
          <RowList label={`${section.title} controls`} rows={section.rows} />
        </section>
      ))}
    </div>
  );
}
