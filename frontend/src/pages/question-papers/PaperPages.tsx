import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown, X, Images } from "lucide-react";
import { studyTypes } from "../../services/studyFiles";
import { readPhotos } from "../studio/shared";
import "./paper.css";

const photo = (f: File) => /\.(png|jpeg|jpg|bmp|webp)$/i.test(f.name);
export async function preparePaper(
  files: File[],
  wait: (message: string) => void,
) {
  if (!files?.length) throw Error("Choose a paper first.");
  if (files.length === 1 && !photo(files[0])) return files[0];
  if (!files.every(photo))
    throw Error("Choose photos of one paper or a single document.");
  const pages = await readPhotos(files, (i) =>
    wait("Reading photo " + i + " of " + files.length + "…"),
  );
  const text = pages.map((p, i) => "[Page " + (i + 1) + "]\n" + p).join("\n\n");
  if (text.length > 34000)
    throw Error(
      "These pages exceed the analysis limit. Split the paper into smaller groups and compare the results.",
    );
  return new File(
    [text],
    files[0].name.replace(/\.[^.]+$/, "") + "-" + pages.length + "-pages.txt",
    { type: "text/plain" },
  );
}
function Preview({ file }: { file: File }) {
  const [src, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return <img src={src || undefined} alt="" />;
}
export function PaperPages({
  files,
  change,
  disabled,
}: {
  files: File[];
  change: (files: File[]) => void;
  disabled: boolean;
}) {
  const [notice, note] = useState("");
  function add(list: FileList | null) {
    if (!list || disabled || !list.length) return;
    const next = [...files];
    let duplicates = 0;
    for (const f of Array.from(list)) {
      if (
        next.some(
          (v) =>
            v.name === f.name &&
            v.size === f.size &&
            v.lastModified === f.lastModified,
        )
      ) {
        duplicates++;
        continue;
      }
      next.push(f);
    }
    if (next.length > 1 && !next.every(photo)) {
      note("Use photos together, or upload one document separately.");
      return;
    }
    change(next);
    note(duplicates ? "Duplicate selection skipped." : "");
  }
  function move(i: number, j: number) {
    const next = files.slice();
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  }
  return (
    <fieldset disabled={disabled} className="paper-pages">
      <legend>Question paper</legend>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <Images />
        <b>
          {files.length ? "Add more pages" : "Choose photos or one document"}
        </b>
        <span>
          Select pages together or add them one at a time. English photos up to
          12 MB each.
        </span>
        <input
          aria-label="Select paper pages"
          type="file"
          multiple
          accept={studyTypes}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {notice && <small role="status">{notice}</small>}
      {files.length > 0 && (
        <p>
          {files.length} {files.length === 1 ? "file" : "files"} · One combined
          analysis
        </p>
      )}
      {files.map((f, i) => (
        <div
          className="paper-page"
          key={f.name + ":" + f.size + ":" + f.lastModified}
        >
          {photo(f) && <Preview file={f} />}
          <span>
            {i + 1}. {f.name}
          </span>
          {files.length > 1 && (
            <>
              <button
                type="button"
                aria-label={"Move page " + (i + 1) + " up"}
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                aria-label={"Move page " + (i + 1) + " down"}
                disabled={i === files.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={16} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={"Remove page " + (i + 1)}
            onClick={() => {
              note("");
              change(files.filter((_, n) => n !== i));
            }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <small>
        For separate exams, upload each paper individually and use Compare past
        papers. Recordings are sent to Groq only after confirmation.
      </small>
    </fieldset>
  );
}
