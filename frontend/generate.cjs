const fs = require("fs"),
  schema = require("./openapi.json");
const modules = {};
for (const [url, path] of Object.entries(schema.paths)) {
  if (!url.startsWith("/api/v1/")) continue;
  const route = url.slice(7),
    name = route.split("/")[1].replace(/-(.)/g, (_, c) => c.toUpperCase());
  if (["auth", "guardrails", "jobs"].includes(name)) continue;
  for (const [method, v] of Object.entries(path)) {
    const content = v.requestBody?.content || {};
    const body = Object.values(content)[0]?.schema.$ref.split("/").pop();
    (modules[name] ??= {})[method + " " + route] = {
      method,
      route,
      body,
      multipart: !!content["multipart/form-data"],
    };
  }
}
for (const [name, ops] of Object.entries(modules))
  fs.writeFileSync(
    "src/services/" + name + ".ts",
    "// Generated from FastAPI OpenAPI\nexport default " +
      JSON.stringify(ops, null, 2) +
      " as const\n",
  );
fs.writeFileSync(
  "src/services/contracts.ts",
  Object.keys(modules)
    .map((n) => "import " + n + " from './" + n + "'")
    .join("\n") +
    "\nexport const contracts={" +
    Object.keys(modules)
      .map((n) => "..." + n)
      .join(",") +
    "}\nexport type Operation=keyof typeof contracts\n",
);
function type(p) {
  if (p.$ref) return p.$ref.split("/").pop();
  if (p.anyOf) return p.anyOf.map(type).join("|");
  if (p.enum) return p.enum.map((x) => JSON.stringify(x)).join("|");
  if (p.type === "array") return "Array<" + type(p.items) + ">";
  if (p.format === "binary") return "File";
  return (
    { integer: "number", object: "Record<string,unknown>" }[p.type] ||
    p.type ||
    "unknown"
  );
}
fs.mkdirSync("src/types", { recursive: true });
fs.writeFileSync(
  "src/types/requests.ts",
  Object.entries(schema.components.schemas)
    .map(
      ([n, s]) =>
        "export type " +
        n +
        "=" +
        (!s.properties
          ? type(s)
          : "{" +
            Object.entries(s.properties)
              .map(
                ([k, p]) =>
                  k + (s.required?.includes(k) ? "" : "?") + ":" + type(p),
              )
              .join(",") +
            "}"),
    )
    .join("\n"),
);
