// Runs the Claude Code hook behind Antigravity's hook contract, so both share one implementation.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function claudeHook(input) {
  const script = fileURLToPath(new URL("quick-commands.mjs", import.meta.url));
  const out = execFileSync(process.execPath, [script], { input: JSON.stringify(input), encoding: "utf8", windowsHide: true });
  return out ? JSON.parse(out).hookSpecificOutput : undefined;
}

function answer({ hookEventName, invocationNum, lastUserInput, cwd, toolCall, conversationId, rootConversationId = conversationId }) {
  if (hookEventName === "PreToolUse") {
    const read = claudeHook({ hook_event_name: "PreToolUse", cwd, tool_input: { file_path: toolCall.args.Path } });
    return read?.permissionDecision === "allow" ? { decision: "auto_approve" } : {};
  }
  // The count restarts at 0 each turn, and an injected step stays in the conversation.
  // A subagent's prompt comes from an agent, so its first word is no command.
  if (invocationNum !== 0 || conversationId !== rootConversationId) return {};
  const added = claudeHook({ hook_event_name: "UserPromptSubmit", prompt: lastUserInput });
  return added ? { injectSteps: [{ systemMessage: { systemMessage: added.additionalContext } }] } : {};
}

console.log(JSON.stringify(answer(JSON.parse(readFileSync(0, "utf8")))));
