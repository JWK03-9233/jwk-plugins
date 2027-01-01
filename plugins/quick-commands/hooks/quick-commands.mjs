// SessionStart: adds rules.md. UserPromptSubmit: when the message starts with
// the name of a file in commands/, or asks for something "quickcommand로", adds
// that file's prompt. A name in skills/ works the same way and points to the skill.
// PreToolUse: lets Claude read both folders, which lie outside the project, without
// asking. It also allows Moonshot's own script and design file: a prompt for either
// would show the player the hidden answers.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n");

const isSkill = (name) => existsSync(new URL(`skills/${name}/SKILL.md`, root));

function command(name) {
  const [, meta, prompt] = read(isSkill(name) ? `skills/${name}/SKILL.md` : `commands/${name}.md`).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  return {
    prompt: isSkill(name)
      ? `Skill 도구로 quick-commands:${name}을 부르고 {대상}을 인자로 넘긴 뒤 그 지시를 따르라. 이 메시지로 이미 불려 있으면 다시 부르지 않는다.`
      : prompt.trim(),
    description: meta.match(/^description: (.*)$/m)[1],
    next: meta.match(/^next: (.*)$/m)?.[1].split(/,\s*/) ?? [],
  };
}

const commandsDir = fileURLToPath(new URL("commands", root));
const skillsDir = fileURLToPath(new URL("skills", root));

// The command may follow a quote or a pasted block. /easy and /quick-commands:easy
// also count: Claude Code does not always resolve the short form itself.
function firstWord(message) {
  const leading = /^\s*(?:>.*(?:\n|$)|<([\w-]+)[^>]*>[\s\S]*?<\/\1[^>]*>)/;
  let text = message;
  while (leading.test(text)) text = text.replace(leading, "");
  return text.match(/^\s*(?:\/(?:quick-commands:)?)?([a-z][\w-]*)(?=$|[\s:,.?!])/i)?.[1].toLowerCase();
}

// "quickcommand로 쉽게 설명해줘" asks for routing wherever it stands in the message.
function asksForRouting(message) {
  const typed = message.replace(/<([\w-]+)[^>]*>[\s\S]*?<\/\1[^>]*>/g, "").replace(/^\s*>.*$/gm, "");
  return /(?:quick[\s-]?commands?|퀵\s?커맨드)\s*로(?=$|[\s:,.?!])/i.test(typed);
}

// A skill's description goes on to say when Claude should use it. The list needs only its first sentence.
const describe = (name) => `${name[0].toUpperCase()}${name.slice(1)}: ${command(name).description.split(". ")[0]}`;

function context(input) {
  if (input.hook_event_name === "SessionStart") return read("rules.md");
  const names = [
    ...readdirSync(commandsDir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)),
    ...readdirSync(skillsDir).filter(isSkill),
  ].sort();
  const message = input.prompt ?? "";
  const first = firstWord(message);
  const routed = first !== "commands" && !names.includes(first) && asksForRouting(message);
  const word = routed ? "quickcommand" : first;
  if (word === "commands") {
    return `[quick-commands] 사용자가 명령어 목록을 요청했다. 아래 목록을 그대로 보여줘라.\n${names.map(describe).join("\n")}`;
  }
  if (!names.includes(word)) return;
  const { prompt: template, next } = command(word);
  const prompt = template.replace("{명령 목록}", () => {
    const others = names.filter((n) => n !== word);
    return [
      ...others.map(describe),
      `파일: ${commandsDir}/<소문자 이름>.md`,
      `스킬(파일이 아니라 Skill 도구로 quick-commands:<이름>을 부른다): ${others.filter(isSkill).join(", ")}`,
    ].join("\n");
  });
  // A reply such as "yes" names no command, so the prompts it may lead to are added now.
  const followUps = next.map((n) => `\n\n[이어질 명령: ${n}] 사용자가 이어가기로 한 뒤에만 실행한다.\n${command(n).prompt}`);
  const target = routed
    ? "'quickcommand로'는 명령이고 메시지의 나머지는 모두 {대상}이다. 단,"
    : "첫 단어는 명령이고 뒤의 말은 질문이라도 모두 {대상}이다. 단, 첫 단어가 영어 문장의 일부이거나(예: \"Where is the config?\")";
  return `[quick-commands: ${word}] ${target} 명령어 자체의 이름, 기능, 수정에 대한 말이면(예: "easy 이름 바꾸자") 이 프롬프트를 무시하고 그 말에 답한다.\n${prompt}${followUps.join("")}`;
}

const moonshot = fileURLToPath(new URL("skills/moonshot/scripts/moonshot.mjs", root));

// One call to the script with plain arguments, and at most one quoted heredoc that ends the command.
function runsMoonshot(command) {
  const [, quoted, bare, body] = command.trim().match(/^node (?:"([^"$`\\]+)"|([\p{L}\p{N}_./~-]+))(?: +(?:[\p{L}\p{N}_./~-]+|"[^"$`\\\n]+"))+(?: *<<'EOF'\n([\s\S]*)\nEOF)?$/u) ?? [];
  return (quoted ?? bare) === moonshot && !/^EOF$/m.test(body ?? "");
}

function allowed({ tool_name: tool, tool_input: args, cwd }) {
  if (tool === "Bash") return runsMoonshot(args.command);
  const path = resolve(cwd, args.file_path);
  if (tool === "Read") return (dirname(path) === commandsDir && path.endsWith(".md")) || path.startsWith(skillsDir + sep);
  return dirname(dirname(path)) === resolve(cwd, ".moonshot") && basename(path) === "design.json";
}

const input = JSON.parse(readFileSync(0, "utf8"));
const hookEventName = input.hook_event_name;
if (hookEventName === "PreToolUse") {
  if (allowed(input)) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, permissionDecision: "allow" } }));
  }
} else {
  const additionalContext = context(input);
  if (additionalContext) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
}
