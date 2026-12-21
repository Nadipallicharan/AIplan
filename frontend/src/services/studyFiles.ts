export const studyTypes =
  ".pdf,.docx,.pptx,.xlsx,.odt,.ods,.odp,.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.xml,.yaml,.yml,.log,.tex,.py,.js,.jsx,.ts,.tsx,.java,.c,.cpp,.h,.hpp,.cs,.go,.rs,.rb,.sql,.css,.html,.ipynb,.srt,.vtt,.png,.jpg,.jpeg,.webp,.bmp,.mp3,.wav,.m4a,.ogg,.webm,.mp4,.flac";
export const fileHelp =
  "PDF, Office, OpenDocument, text, code, English photos or lecture recordings. Converted files are saved as searchable PDFs. Recordings use Groq for transcription.";
export async function prepareFile(f: File, wait: (message: string) => void) {
  const suffix = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
  if (!studyTypes.split(",").includes(suffix))
    throw Error("Unsupported file type. " + fileHelp);
  if (
    /^[.](mp3|wav|m4a|ogg|webm|mp4|flac)$/.test(suffix) &&
    !window.confirm(
      "Send this recording to Groq for speech transcription? Only upload recordings you have permission to share.",
    )
  )
    throw Error("Recording upload cancelled.");
  if (/^[.](png|jpg|jpeg|webp|bmp)$/.test(suffix)) {
    wait("Reading text from the image…");
    const { ocr } = await import("../pages/studio/shared");
    return new File([await ocr(f)], f.name + ".txt", { type: "text/plain" });
  }
  return f;
}
