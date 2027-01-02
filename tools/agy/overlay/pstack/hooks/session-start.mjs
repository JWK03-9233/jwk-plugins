// Injects the poteto-mode mandate, plus the role lines of the user's model sheet.
// Antigravity keeps agents out of ~/.gemini/config, so only this hook can read the sheet.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ALIAS = /^(?:inherit|inherit-parent|auto|flash_lite|flash|pro)$/;
const TOKEN = String.raw`(?:[A-Z][A-Za-z0-9-]*|\d[\d.]*[A-Za-z]?)`;
const DISPLAY_NAME = new RegExp(
  String.raw`^(?:(?:Gemini|Claude)(?: ${TOKEN}){1,3}|GPT-[A-Z0-9][A-Za-z0-9.-]*(?: ${TOKEN}){0,2})(?: \((?:Low|Medium|High|XHigh|Extra|Max|Minimal|Thinking)\))?$|^Orchestrator \(${TOKEN}(?: ${TOKEN}){0,3}\)$`,
);

const pluginFile = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

function readSheet() {
  let bytes;
  try {
    bytes = readFileSync(join(homedir(), ".gemini", "config", "pstack-models.md"));
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
  // Windows PowerShell 5.1 redirects write UTF-16LE.
  return bytes.toString(bytes[0] === 0xff && bytes[1] === 0xfe ? "utf16le" : "utf8").replace(/^\uFEFF/, "");
}

const roles = new Set(JSON.parse(pluginFile("../models.json")).roles.map(({ role }) => role));
const accepted = [];
const ignored = [];
let mandate = process.env.PSTACK_SESSION_HOOK !== "off";
for (const line of readSheet().split(/\r?\n/)) {
  const [, key, value] = line.match(/^([a-z][a-z, -]*?):\s*(.*?)\s*$/) ?? [];
  if (key === "session hook" && value === "off") mandate = false;
  if (!roles.has(key)) continue;
  const models = value.split(",").map((model) => model.trim().replace(/\s*@[a-z]+$/, ""));
  if (models.every((model) => ALIAS.test(model) || DISPLAY_NAME.test(model))) accepted.push(`${key}: ${models.join(", ")}`);
  else ignored.push(key);
}

const parts = [];
if (mandate) parts.push(pluginFile("session-start.md").trim());
if (accepted.length)
  parts.push(
    `The user's saved pstack model choices. Pass each as \`invoke_subagent\`'s \`Model\` when this session's enum lists it. For \`inherit\`, \`inherit-parent\` or \`auto\`, omit \`Model\`. Tell the user when a saved value is not in the enum, and omit \`Model\` for it.\n${accepted.join("\n")}`,
  );
if (ignored.length)
  parts.push(`These roles have a saved line that names no Antigravity model. Omit \`Model\` for them and tell the user:\n${ignored.join("\n")}`);

const text = parts.join("\n\n");
console.log(JSON.stringify(text ? { injectSteps: [{ systemMessage: { systemMessage: text } }] } : {}));
