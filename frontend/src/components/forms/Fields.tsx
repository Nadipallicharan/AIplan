import { studyTypes, fileHelp } from "../../services/studyFiles";
import { lazy, Suspense, useEffect, useState } from "react";
import schema from "../../../openapi.json";
import type { RecordData as Row } from "../../services/api";
const Editor = lazy(() => import("./LocalEditor"));
const models: Row = schema.components.schemas;
export const label = (k: string) =>
  k.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase());
const ref = (p: Row) => p.$ref?.split("/").pop();
export function defaults(name: string, seed: Row = {}): Row {
  const result: Row = {};
  for (const [k, field] of Object.entries<Row>(
    models[name]?.properties || {},
  )) {
    const p = field.anyOf?.[0] || field;
    const value =
      seed[k] ?? field.default ?? (ref(p) ? defaults(ref(p)) : undefined);
    if (value !== undefined) result[k] = value;
  }
  return result;
}
function Upload({
  change,
  required,
}: {
  change: (f: File) => void;
  required: boolean;
}) {
  const [url, set] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <div
      className="drop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const input = e.currentTarget.querySelector("input")!;
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }}
    >
      Drop a file or browse <small>{fileHelp}</small>
      <input
        type="file"
        required={required}
        accept={studyTypes}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            change(f);
            set(
              f.type === "application/pdf" && /\.pdf$/i.test(f.name)
                ? URL.createObjectURL(f)
                : "",
            );
          }
        }}
      />
      {url && (
        <iframe
          sandbox=""
          title="PDF preview"
          src={url}
          width="100%"
          height="300"
        />
      )}
    </div>
  );
}
export function Fields({
  name,
  data,
  update,
  hiddenKeys = [],
}: {
  name: string;
  data: Row;
  update: (v: Row) => void;
  hiddenKeys?: string[];
}) {
  const model = models[name];
  const start =
    name === "SemesterGenerateRequest" ? data.start_date : undefined;
  const maxEnd =
    start && Number.isFinite(Date.parse(start))
      ? new Date(Date.parse(start) + 365 * 86400000).toISOString().split("T")[0]
      : undefined;
  return (
    <div className="fields">
      {Object.entries<Row>(model?.properties || {}).map(([k, field]) => {
        if (hiddenKeys.includes(k)) return null;
        if (["syllabus_ids", "syllabus_id", "document_id"].includes(k))
          return (
            <details key={k} className="wide">
              <summary>
                Link a saved{" "}
                {k.startsWith("syllabus") ? "syllabus" : "document"} by
                reference
              </summary>
              <label>
                {label(k)}
                <input
                  defaultValue={
                    Array.isArray(data[k]) ? data[k].join(", ") : data[k] || ""
                  }
                  onChange={(e) =>
                    update({
                      ...data,
                      [k]: k.endsWith("_ids")
                        ? e.target.value
                            .split(",")
                            .map((x) => x.trim())
                            .filter(Boolean)
                        : e.target.value.trim() || undefined,
                    })
                  }
                />
              </label>
            </details>
          );
        const p = field.anyOf?.[0] || field,
          v = data[k],
          required = model.required?.includes(k);
        function change(value: any) {
          const next = { ...data, [k]: value };
          if (value === undefined) delete next[k];
          update(next);
        }
        const props = {
          required,
          value: v ?? "",
          minLength: p.minLength,
          maxLength: p.maxLength,
          placeholder: p.description || field.description,
        };
        const nested = ref(p.items || {});
        if (ref(p))
          return (
            <fieldset key={k}>
              <legend>{label(k)} (hours)</legend>
              <Fields name={ref(p)} data={v || {}} update={change} />
            </fieldset>
          );
        if (nested || p.items?.type === "object")
          return (
            <fieldset key={k}>
              <legend>{label(k)}</legend>
              {v?.map((item: Row, i: number) => {
                const edit = (x: Row) =>
                  change(v.map((a: Row, j: number) => (i === j ? x : a)));
                return (
                  <section key={i}>
                    {nested ? (
                      <Fields name={nested} data={item} update={edit} />
                    ) : (
                      <Assignment item={item} edit={edit} />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        change(v.filter((_: unknown, j: number) => i !== j))
                      }
                    >
                      Remove
                    </button>
                  </section>
                );
              })}
              <button
                type="button"
                onClick={() => change([...(v || []), defaults(nested)])}
              >
                + Add {label(k)}
              </button>
            </fieldset>
          );
        if (k === "weekly_revision_day")
          return (
            <label key={k}>
              Weekly revision day
              <select
                value={v}
                onChange={(e) => change(Number(e.target.value))}
              >
                {[
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                  "Sunday",
                ].map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          );
        if (k === "source_code")
          return (
            <fieldset key={k}>
              <legend>Source code</legend>
              <Suspense fallback="Loading editor…">
                <Editor
                  height="360px"
                  theme="vs-dark"
                  language={data.language || "python"}
                  value={v || ""}
                  onChange={change}
                  options={{
                    automaticLayout: true,
                    minimap: { enabled: false },
                  }}
                />
              </Suspense>
            </fieldset>
          );
        const numeric = ["integer", "number"].includes(p.type);
        return (
          <label
            key={k}
            className={p.format === "binary" || k === "message" ? "wide" : ""}
          >
            {label(k)}
            {required ? " *" : ""}
            {p.format === "binary" ? (
              <Upload required={required} change={change} />
            ) : p.enum ? (
              <select {...props} onChange={(e) => change(e.target.value)}>
                <option value="" disabled>
                  Choose…
                </option>
                {p.enum.map((x: string) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : p.type === "boolean" ? (
              <input
                type="checkbox"
                checked={!!v}
                onChange={(e) => change(e.target.checked)}
              />
            ) : p.type === "array" ? (
              <>
                <input
                  required={required}
                  defaultValue={v?.join(", ")}
                  placeholder="Separate with commas"
                  onChange={(e) =>
                    change(
                      e.target.value
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean),
                    )
                  }
                />
              </>
            ) : [
                "message",
                "source_text",
                "raw_text",
                "compiler_output",
                "description",
                "bio",
              ].includes(k) ? (
              <textarea
                {...props}
                onChange={(e) => change(e.target.value || undefined)}
              />
            ) : (
              <input
                {...props}
                type={
                  numeric
                    ? "number"
                    : p.format === "date"
                      ? "date"
                      : k === "preferred_start_time"
                        ? "time"
                        : "text"
                }
                min={k === "end_date" && start ? start : p.minimum}
                max={k === "end_date" && maxEnd ? maxEnd : p.maximum}
                step={p.type === "number" ? "any" : undefined}
                onChange={(e) =>
                  change(
                    e.target.value === ""
                      ? undefined
                      : numeric
                        ? e.target.valueAsNumber
                        : e.target.value,
                  )
                }
              />
            )}
            {k === "end_date" &&
              start &&
              v &&
              (v < start ? (
                <small role="alert">
                  Choose {start} or later. Check the year.
                </small>
              ) : maxEnd && v > maxEnd ? (
                <small role="alert">
                  Choose {maxEnd} or earlier to stay within 365 days.
                </small>
              ) : null)}
          </label>
        );
      })}
    </div>
  );
}

function Assignment({ item, edit }: { item: Row; edit: (row: Row) => void }) {
  const rows = Object.entries(item);
  if (!rows.length) rows.push(["", ""]);
  return (
    <div className="assignment">
      {rows.map(([name, value], i) => (
        <div className="line" key={i}>
          <label>
            Field name
            <input
              placeholder="e.g. Course"
              required
              pattern=".*\S.*"
              value={name}
              onChange={(e) => {
                const key = e.target.value;
                if (key !== name && Object.hasOwn(item, key)) return;
                rows[i] = [key, value];
                edit(Object.fromEntries(rows));
              }}
            />
          </label>
          <label>
            Value
            {typeof value === "string" ? (
              <input
                placeholder="e.g. Calculus"
                required
                value={value}
                onChange={(e) => edit({ ...item, [name]: e.target.value })}
              />
            ) : (
              <span>{String(value)}</span>
            )}
          </label>
          {rows.length > 1 && (
            <button
              type="button"
              onClick={() =>
                edit(Object.fromEntries(rows.filter((_, j) => i !== j)))
              }
            >
              Remove field
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => edit({ ...item, "": "" })}
        disabled={rows.some(([k]) => !k.trim())}
      >
        Add field
      </button>
    </div>
  );
}
