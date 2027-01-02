// Generates agy/<plugin>/, the Antigravity form of each plugin under plugins/.
//   node tools/agy/build.mjs           rewrite agy/
//   node tools/agy/build.mjs --check   fail when agy/ differs from a fresh build
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const committed = join(repo, "agy");

const PLUGINS = {
  "deep-research-skills": { copy: ["LICENSE", "modules", "skills"], agents: true },
  "html-visualizer": { copy: ["skills"], agents: true },
  // Antigravity runs pstack's roles on its built-in agents, as agy-tools.md describes.
  pstack: { copy: ["LICENSE", "assets", "models.json", "skills"], manifest: { logo: "assets/pstack-icon.png" } },
  "quick-commands": { copy: ["commands", "hooks/quick-commands.mjs"], commandSkills: true, rules: "rules.md" },
  "youtube-scripts": { copy: ["skills"] },
};

const MANIFEST_FIELDS = ["name", "displayName", "version", "description", "author", "homepage", "repository"];
const CLAUDE_ONLY_FIELDS = new Set(["allowed-tools", "argument-hint", "user-invocable"]);

const AGENT_TOOLS = {
  Read: ["read_file"],
  Write: ["write_file"],
  WebSearch: ["search_web"],
  WebFetch: ["search_web", "run_command"],
};
const ALL_AGENT_TOOLS = ["read_file", "edit_file", "write_file", "run_command", "manage_task", "search_web"];
const AGENT_MODELS = { haiku: "flash" };

const TOOL_NOTE =
  "Claude tool names below mean these Antigravity tools: `Read` `read_file`, `Write` `write_file`, `Edit` `edit_file`, `Bash` `run_command`, `Glob` `rg --files` through `run_command`, `WebSearch` `search_web`, `WebFetch` `search_web` or `curl` through `run_command`, `AskUserQuestion` `ask_question`.";
const SKILL_NOTE = `> On Antigravity, \`<plugin-root>\` is the folder that holds this skill's \`skills/\` folder. Write its absolute path in every command. ${TOOL_NOTE} To start an agent this skill names, call \`invoke_subagent\` with the matching \`TypeName\` from \`<subagents>\`, put the absolute \`<plugin-root>\` in its \`Prompt\`, and omit \`Model\`.`;
const AGENT_NOTE = `On Antigravity, \`<plugin-root>\` is the absolute path your prompt gives. ${TOOL_NOTE}`;

function parse(text, file) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${file}: no frontmatter`);
  const fields = match[1].split("\n").map((line) => {
    const field = line.match(/^([\w-]+): (.*)$/);
    if (!field) throw new Error(`${file}: frontmatter line is not "key: value": ${line}`);
    return [field[1], field[2]];
  });
  return { fields, body: match[2] };
}

const render = (fields, body) => `---\n${fields.map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n${body}`;
const portable = (text) => text.replaceAll("${CLAUDE_PLUGIN_ROOT}", "<plugin-root>");

function addAfterTitle(body, note) {
  const title = body.match(/^\s*# .*\n/);
  const at = title ? title[0].length : 0;
  return `${body.slice(0, at)}\n${note}\n${body.slice(at)}`;
}

function files(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .sort();
}

function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function convertSkill(text, file, note) {
  const { fields, body } = parse(text, file);
  const kept = fields.filter(([key]) => !CLAUDE_ONLY_FIELDS.has(key));
  return render(kept, note ? addAfterTitle(portable(body), note) : portable(body));
}

function convertAgent(text, file) {
  const { fields, body } = parse(text, file);
  const { name, description, tools, model } = Object.fromEntries(fields);
  const mapped = tools
    ? tools.split(", ").flatMap((tool) => {
        if (!AGENT_TOOLS[tool]) throw new Error(`${file}: no Antigravity tool for ${tool}`);
        return AGENT_TOOLS[tool];
      })
    : ALL_AGENT_TOOLS;
  const converted = [
    ["name", name],
    ["description", description],
    ["tools", `[${[...new Set(mapped)].join(", ")}]`],
    ["subagent", "true"],
    ["mainAgent", "false"],
    ["model", AGENT_MODELS[model] ?? "inherit"],
  ];
  return render(converted, `\n${AGENT_NOTE}\n${portable(body)}`);
}

// pstack skills that need the platform mapping are the ones it has a note for.
function pstackNote(skill, mapping) {
  const link = "On Antigravity, read the [platform mapping]";
  if (skill === "poteto-mode") return `${link}(references/agy-tools.md) before following this skill.`;
  const notes = mapping.slice(mapping.indexOf("## Per-skill notes"));
  if (!notes.includes(`\n| \`${skill}\` |`)) return undefined;
  return `${link}(../poteto-mode/references/agy-tools.md), including its per-skill notes, before following this skill.`;
}

function buildPlugin(name, out) {
  const { copy, agents, commandSkills, rules, manifest } = PLUGINS[name];
  const source = join(repo, "plugins", name);
  const overlay = join(repo, "tools", "agy", "overlay", name);
  for (const path of copy) cpSync(join(source, path), join(out, path), { recursive: true });
  if (existsSync(overlay)) cpSync(overlay, out, { recursive: true });

  const claudeManifest = JSON.parse(readFileSync(join(source, ".claude-plugin", "plugin.json"), "utf8"));
  const fields = MANIFEST_FIELDS.filter((key) => key in claudeManifest).map((key) => [key, claudeManifest[key]]);
  write(join(out, "plugin.json"), `${JSON.stringify({ ...Object.fromEntries(fields), ...manifest }, null, 2)}\n`);

  const mapping = name === "pstack" && readFileSync(join(out, "skills/poteto-mode/references/agy-tools.md"), "utf8");
  for (const file of existsSync(join(out, "skills")) ? files(join(out, "skills")) : []) {
    const path = join(out, "skills", file);
    if (/^[^/]+\/SKILL\.md$/.test(file)) {
      const note = mapping ? pstackNote(file.split("/")[0], mapping) : SKILL_NOTE;
      write(path, convertSkill(readFileSync(path, "utf8"), path, note));
    }
  }
  if (agents) {
    for (const file of files(join(source, "agents")))
      write(join(out, "agents", file), convertAgent(readFileSync(join(source, "agents", file), "utf8"), file));
  }
  if (rules) write(join(out, "rules", "AGENTS.md"), readFileSync(join(source, rules), "utf8"));
  if (commandSkills) {
    for (const file of files(join(source, "commands"))) {
      const { fields: meta, body } = parse(readFileSync(join(source, "commands", file), "utf8"), file);
      const { description, ...rest } = Object.fromEntries(meta);
      if (rest["disable-model-invocation"] === "true") continue;
      const command = file.replace(/\.md$/, "");
      write(join(out, "skills", command, "SKILL.md"), render([["name", command], ["description", description]], body));
    }
  }
}

function build(out) {
  rmSync(out, { recursive: true, force: true });
  for (const name of Object.keys(PLUGINS)) buildPlugin(name, join(out, name));
}

function differences(expected, actual) {
  const wanted = new Set(files(expected));
  const found = new Set(existsSync(actual) ? files(actual) : []);
  return [...new Set([...wanted, ...found])].filter(
    (file) => !wanted.has(file) || !found.has(file) || !readFileSync(join(expected, file)).equals(readFileSync(join(actual, file))),
  );
}

if (process.argv.includes("--check")) {
  const fresh = mkdtempSync(join(tmpdir(), "agy-build-"));
  try {
    build(fresh);
    const stale = differences(fresh, committed);
    if (stale.length) {
      console.error(`agy/ is out of date. Run node tools/agy/build.mjs\n${stale.join("\n")}`);
      process.exitCode = 1;
    }
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
} else {
  build(committed);
  console.log(`Built ${Object.keys(PLUGINS).join(", ")} in agy/`);
}
