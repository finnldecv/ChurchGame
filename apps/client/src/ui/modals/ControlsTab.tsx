import { controlRows } from "../../settings/controlLabels";

/**
 * The Controls tab: a read-only list of the keyboard and mouse bindings, built from
 * `inputBindings.ts` so it is never out of date. Nothing here changes a setting.
 */
export function ControlsTab() {
  const rows = controlRows();
  return (
    <ul aria-label="Keyboard and mouse controls" className="flex flex-col gap-2">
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
