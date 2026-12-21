import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/editor";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
import "monaco-editor/languages/definitions/python/register.js";
import "monaco-editor/languages/definitions/java/register.js";
import "monaco-editor/languages/definitions/cpp/register.js";
import "monaco-editor/editor/browser/coreCommands.js";
import "monaco-editor/editor/contrib/dropOrPasteInto/browser/copyPasteContribution.js";
import "monaco-editor/editor/contrib/find/browser/findController.js";
import "monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js";

Object.assign(self, {
  MonacoEnvironment: { getWorker: () => new EditorWorker() },
});
loader.config({ monaco: monaco as typeof import("monaco-editor") });
export { default, DiffEditor } from "@monaco-editor/react";
