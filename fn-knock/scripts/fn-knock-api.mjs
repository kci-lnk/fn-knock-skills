#!/usr/bin/env node
import { createHmac, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const DEFAULT_ADMIN_BASE_URL = "http://127.0.0.1:7998";
const DEFAULT_AUTH_BASE_URL = "http://127.0.0.1:7997";

process.stdout.on("error", (error) => {
  if (error && error.code === "EPIPE") process.exit(0);
  throw error;
});

const adminBaseUrl =
  process.env.FN_KNOCK_ADMIN_BASE_URL || DEFAULT_ADMIN_BASE_URL;
const authBaseUrl = process.env.FN_KNOCK_AUTH_BASE_URL || DEFAULT_AUTH_BASE_URL;
const adminOpenApiUrl =
  process.env.FN_KNOCK_ADMIN_OPENAPI_URL || `${adminBaseUrl}/docs/json`;
const docsDir = process.env.FN_KNOCK_DOCS_DIR;

const OPENAPI_METHODS = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
]);

const usage = () => {
  console.error(`Usage:
  node scripts/fn-knock-api.mjs spec
  node scripts/fn-knock-api.mjs tags
  node scripts/fn-knock-api.mjs paths [keyword]
  node scripts/fn-knock-api.mjs find <keyword>
  node scripts/fn-knock-api.mjs docs-list
  node scripts/fn-knock-api.mjs docs-find <keyword>
  node scripts/fn-knock-api.mjs schema <path>          # show expected request body schema
  node scripts/fn-knock-api.mjs get <path-or-url>
  node scripts/fn-knock-api.mjs post <path-or-url> [json-body]
  node scripts/fn-knock-api.mjs put <path-or-url> [json-body]
  node scripts/fn-knock-api.mjs patch <path-or-url> [json-body]
  node scripts/fn-knock-api.mjs delete <path-or-url> [json-body]
  node scripts/fn-knock-api.mjs post-file <path> <json-file>   # read body from file
  node scripts/fn-knock-api.mjs put-file <path> <json-file>    # read body from file
  node scripts/fn-knock-api.mjs patch-file <path> <json-file>  # read body from file`);
};

const isAbsoluteUrl = (value) => /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value);

const buildUrl = (pathOrUrl) => {
  if (isAbsoluteUrl(pathOrUrl)) return new URL(pathOrUrl);
  const baseUrl = pathOrUrl.startsWith("/api/auth")
    ? authBaseUrl
    : adminBaseUrl;
  return new URL(pathOrUrl, baseUrl);
};

const buildAuthSignatureHeaders = () => {
  const secret = process.env.FN_KNOCK_HMAC_SECRET;
  if (!secret) return {};

  const timestamp = Date.now().toString();
  const nonce = randomUUID().replace(/-/g, "");
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}:${nonce}`)
    .digest("hex");

  return {
    "x-timestamp": timestamp,
    "x-nonce": nonce,
    "x-signature": signature,
  };
};

const parseBody = (value) => {
  if (value == null || value === "") return undefined;
  try {
    return JSON.stringify(JSON.parse(value));
  } catch {
    throw new Error("Body must be valid JSON.");
  }
};

const printResponse = async (response) => {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  if (!response.ok) {
    console.error(`HTTP ${response.status} ${response.statusText}`);
  }

  if (contentType.includes("application/json") && text) {
    console.log(JSON.stringify(JSON.parse(text), null, 2));
  } else {
    console.log(text);
  }

  if (!response.ok) process.exitCode = 1;
};

const fetchJson = async (url) => {
  let response;
  try {
    response = await fetch(url, { headers: { accept: "application/json" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Request failed for ${url.href}: ${message}\nConfirm fn-knock is running and the relevant FN_KNOCK_*_URL value is correct.`,
    );
  }

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} for ${url.href}\n${text}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Expected JSON from ${url.href}.`);
  }
};

const readSpec = async () => fetchJson(buildUrl(adminOpenApiUrl));

const operationRows = (spec) => {
  const paths = spec && typeof spec === "object" ? spec.paths : undefined;
  if (!paths || typeof paths !== "object") return [];

  return Object.entries(paths).flatMap(([path, pathItem]) => {
    if (!pathItem || typeof pathItem !== "object") return [];

    return Object.entries(pathItem)
      .filter(([method]) => OPENAPI_METHODS.has(method.toLowerCase()))
      .map(([method, operation]) => ({
        method: method.toUpperCase(),
        path,
        operation:
          operation && typeof operation === "object" ? operation : {},
      }));
  });
};

const operationText = ({ method, path, operation }) =>
  [
    method,
    path,
    operation.operationId,
    operation.summary,
    operation.description,
    ...(Array.isArray(operation.tags) ? operation.tags : []),
  ]
    .filter(Boolean)
    .join(" ");

const printOperation = ({ method, path, operation }) => {
  const tags = Array.isArray(operation.tags) ? operation.tags.join(", ") : "";
  const summary = operation.summary || operation.operationId || "";
  const suffix = [summary, tags && `[${tags}]`].filter(Boolean).join(" ");
  console.log(`${method} ${path}${suffix ? ` - ${suffix}` : ""}`);
};

const printTags = async () => {
  const spec = await readSpec();
  const tags = Array.isArray(spec.tags) ? spec.tags : [];
  for (const tag of tags) {
    if (tag && typeof tag === "object") {
      console.log(
        [tag.name, tag.description ? `- ${tag.description}` : ""]
          .filter(Boolean)
          .join(" "),
      );
    }
  }
};

const printPaths = async (keyword) => {
  const spec = await readSpec();
  const normalized = keyword?.toLowerCase();
  for (const row of operationRows(spec)) {
    if (
      normalized &&
      !operationText(row).toLowerCase().includes(normalized)
    ) {
      continue;
    }
    printOperation(row);
  }
};

const findInSpec = async (keyword) => {
  if (!keyword) throw new Error("find requires a keyword.");
  await printPaths(keyword);
};

const requireDocsDir = () => {
  if (!docsDir) {
    throw new Error("Set FN_KNOCK_DOCS_DIR to a local fn-knock docs directory first.");
  }
  return docsDir;
};

const walkMarkdownFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return walkMarkdownFiles(path);
      if (entry.isFile() && entry.name.endsWith(".md")) return [path];
      return [];
    }),
  );
  return nested.flat();
};

const listDocs = async () => {
  const root = requireDocsDir();
  const files = await walkMarkdownFiles(root);
  for (const file of files.sort()) console.log(relative(root, file));
};

const printSchema = async (path) => {
  const spec = await readSpec();
  const paths = spec && typeof spec === "object" ? spec.paths : undefined;
  if (!paths || typeof paths !== "object") {
    console.error("No paths in spec.");
    process.exitCode = 1;
    return;
  }
  // Find matching path item (exact or startsWith)
  const exact = paths[path];
  const candidates = exact ? [[path, exact]] : Object.entries(paths).filter(([k]) => k.startsWith(path));
  if (candidates.length === 0) {
    console.error(`No path matching "${path}" found in spec.`);
    process.exitCode = 1;
    return;
  }
  for (const [matchedPath, pathItem] of candidates) {
    console.error(`Path: ${matchedPath}`);
    for (const [method, op] of Object.entries(pathItem)) {
      if (!OPENAPI_METHODS.has(method.toLowerCase())) continue;
      console.log(`\n${method.toUpperCase()} ${matchedPath} — ${op.summary || op.operationId || ""}`);
      if (op.description) console.log(`  Description: ${op.description}`);
      const reqBody = op.requestBody;
      if (!reqBody) { console.log("  Request body: none"); continue; }
      const content = reqBody.content && reqBody.content["application/json"];
      if (!content || !content.schema) { console.log("  Request body: (no JSON schema)"); continue; }
      const schema = content.schema;
      const required = Array.isArray(schema.required) ? schema.required : [];
      const props = schema.properties || schema.items?.properties;
      if (props) {
        console.log(`  Required: ${required.length ? required.join(", ") : "(none)"}`);
        for (const [k, v] of Object.entries(props)) {
          const req = required.includes(k) ? " [required]" : "";
          const type = v.type || (v.anyOf ? v.anyOf.map(x => x.type || x.const).join("|") : "?");
          const desc = v.description ? ` — ${v.description}` : "";
          console.log(`    ${k}: ${type}${req}${desc}`);
        }
      } else {
        console.log(`  Body: ${JSON.stringify(schema, null, 4).slice(0, 500)}`);
      }
    }
  }
};

const readJsonFile = async (filePath) => {
  const text = await readFile(filePath, "utf8");
  try { JSON.parse(text); return text; }
  catch { throw new Error(`File "${filePath}" is not valid JSON.`); }
};

const findDocs = async (keyword) => {
  if (!keyword) throw new Error("docs-find requires a keyword.");
  const root = requireDocsDir();
  const normalized = keyword.toLowerCase();
  const files = await walkMarkdownFiles(root);
  for (const file of files.sort()) {
    const text = await readFile(file, "utf8");
    text.split(/\r?\n/).forEach((line, index) => {
      if (line.toLowerCase().includes(normalized)) {
        console.log(`${relative(root, file)}:${index + 1}: ${line}`);
      }
    });
  }
};

const request = async (method, pathOrUrl, bodyArg) => {
  const url = buildUrl(pathOrUrl);
  const headers = {
    accept: "application/json",
  };
  const cookie = process.env.FN_KNOCK_COOKIE;
  if (cookie) headers.cookie = cookie;
  if (url.pathname.startsWith("/api/auth")) {
    Object.assign(headers, buildAuthSignatureHeaders());
  }

  const body = parseBody(bodyArg);
  if (body !== undefined) headers["content-type"] = "application/json";

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Request failed for ${method} ${url.href}: ${message}\nConfirm fn-knock is running and the relevant FN_KNOCK_*_URL value is correct.`,
    );
  }
  await printResponse(response);
};

const main = async () => {
  const [command, pathOrUrl, ...bodyParts] = process.argv.slice(2);
  if (!command) {
    usage();
    process.exitCode = 1;
    return;
  }

  if (command === "spec") {
    await request("GET", adminOpenApiUrl);
    return;
  }
  if (command === "tags") {
    await printTags();
    return;
  }
  if (command === "paths") {
    await printPaths(pathOrUrl);
    return;
  }
  if (command === "find") {
    await findInSpec(pathOrUrl);
    return;
  }
  if (command === "docs-list") {
    await listDocs();
    return;
  }
  if (command === "docs-find") {
    await findDocs(pathOrUrl);
    return;
  }
  if (command === "schema") {
    if (!pathOrUrl) throw new Error("schema requires a path (e.g. '/api/admin/config/host_mappings').");
    await printSchema(pathOrUrl);
    return;
  }
  if (command === "post-file" || command === "put-file" || command === "patch-file") {
    if (!pathOrUrl || !bodyParts.length) throw new Error(command + " requires <path> <json-file>.");
    const httpMethod = command.split("-")[0].toUpperCase();
    const fileBody = await readJsonFile(bodyParts.join(" "));
    await request(httpMethod, pathOrUrl, fileBody);
    return;
  }

  const method = command.toUpperCase();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    usage();
    process.exitCode = 1;
    return;
  }
  if (!pathOrUrl) {
    usage();
    process.exitCode = 1;
    return;
  }

  await request(method, pathOrUrl, bodyParts.join(" "));
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
