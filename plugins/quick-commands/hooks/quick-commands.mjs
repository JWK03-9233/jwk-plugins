// SessionStart: adds rules.md. UserPromptSubmit: when the message starts with
// the name of a file in commands/, adds that file's prompt.
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n");

function command(name) {
  const [, meta, prompt] = read(`commands/${name}.md`).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  return {
    prompt: prompt.trim(),
    description: meta.match(/^description: (.*)$/m)[1],
    next: meta.match(/^next: (.*)$/m)?.[1].split(/,\s*/) ?? [],
  };
}

// The command may follow a quote or a pasted block. /easy and /quick-commands:easy
// also count: Claude Code does not always resolve the short form itself.
function firstWord(message) {
  const leading = /^\s*(?:>.*(?:\n|$)|<([\w-]+)[^>]*>[\s\S]*?<\/\1[^>]*>)/;
  let text = message;
  while (leading.test(text)) text = text.replace(leading, "");
  return text.match(/^\s*(?:\/(?:quick-commands:)?)?([a-z][\w-]*)(?=$|[\s:,.?!])/i)?.[1].toLowerCase();
}

function context(input) {
  if (input.hook_event_name === "SessionStart") return read("rules.md");
  const names = readdirSync(new URL("commands/", root)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
  const word = firstWord(input.prompt ?? "");
  if (word === "commands") {
    const list = names.map((n) => `${n[0].toUpperCase()}${n.slice(1)}: ${command(n).description}`);
    return `[quick-commands] 사용자가 명령어 목록을 요청했다. 아래 목록을 그대로 보여줘라.\n${list.join("\n")}`;
  }
  if (!names.includes(word)) return;
  const { prompt, next } = command(word);
  // A reply such as "yes" names no command, so the prompts it may lead to are added now.
  const followUps = next.map((n) => `\n\n[이어질 명령: ${n}] 사용자가 이어가기로 한 뒤에만 실행한다.\n${command(n).prompt}`);
  return `[quick-commands: ${word}] 첫 단어는 명령이고 뒤의 말은 질문이라도 모두 {대상}이다. 첫 단어가 영어 문장의 일부일 때만(예: "Where is the config?") 이 프롬프트를 무시한다.\n${prompt}${followUps.join("")}`;
}

const input = JSON.parse(readFileSync(0, "utf8"));
const additionalContext = context(input);
if (additionalContext) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext } }));
}
