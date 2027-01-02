// Keeps an /understand conversation from editing project files. The transcript is the
// record of whether the user typed the command, so resuming a conversation keeps the lock.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, isAbsolute, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));

function isUnderstandSession({ transcriptPath, conversationId, rootConversationId }) {
  const path = rootConversationId ? transcriptPath.replace(conversationId, rootConversationId) : transcriptPath;
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.includes('"USER_INPUT"'))
    .some((line) => /^\s*(?:<USER_REQUEST>\s*)?\/(?:pstack:)?understand(?![\w-])/.test(JSON.parse(line).content ?? ""));
}

const isInside = (folder, path) => {
  const rest = relative(folder, path);
  return !rest.startsWith("..") && !isAbsolute(rest);
};

function belongsToProject(path) {
  if (input.workspacePaths.some((folder) => isInside(folder, path))) return true;
  for (let dir = dirname(path); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return true;
    if (dir === dirname(dir)) return false;
  }
}

const target = resolve(input.cwd, input.toolCall.args.Path);
const isOwnArtifact = isInside(input.artifactDirectoryPath, target);
const locked = !isOwnArtifact && isUnderstandSession(input) && belongsToProject(target);
console.log(
  JSON.stringify(
    locked
      ? {
          decision: "deny",
          reason:
            "This is an /understand session, so project files stay unchanged. Keep discussing, or keep the change as a plan candidate that the user can send to a code session. A study page can go in a temp folder outside every project.",
        }
      : {},
  ),
);
