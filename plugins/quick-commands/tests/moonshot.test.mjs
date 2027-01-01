import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const skill = fileURLToPath(new URL("../skills/moonshot/", import.meta.url));
const example = () => JSON.parse(readFileSync(join(skill, "references/design.example.json"), "utf8"));

function game(design = example(), { shown = true } = {}) {
  const dir = join(mkdtempSync(join(tmpdir(), "moonshot-")), ".moonshot", "game");
  const run = (cmd, arg, input) => {
    const args = [join(skill, "scripts/moonshot.mjs"), cmd, dir, ...(typeof arg === "string" ? [arg] : [])];
    const r = spawnSync("node", args, { input: JSON.stringify(typeof arg === "object" ? arg : input ?? {}), encoding: "utf8" });
    return { ok: r.status === 0, out: r.stdout + r.stderr };
  };
  const ok = (...a) => { const r = run(...a); assert.ok(r.ok, r.out); return r.out; };
  const no = (pattern, ...a) => { const r = run(...a); assert.ok(!r.ok, `accepted: ${r.out}`); assert.match(r.out, pattern); };
  ok("new");
  writeFileSync(join(dir, "design.json"), JSON.stringify(design));
  if (shown) ok("brief");
  return { ok, no, dir };
}

const C1 = "점검해야 한다. 표준편차가 14회인데 예상보다 40회 적어서 2.9배나 벗어났다.";
const answer = (text, criterion = "c1", route = "r1") => ({ criterion, route, text });
const c1 = (...marks) => ({ criterion: "c1", items: ["c1-end", "c1-sd", "c1-why"].map((id, i) => ({ id, ...marks[i] })) });
const END = { mark: "ok", quote: "점검해야 한다" }, SD = { mark: "ok", quote: "표준편차가 14회" }, WHY = { mark: "ok", quote: "40회 적어서 2.9배" };
const passC1 = (g) => { g.ok("answer", answer(C1)); return g.ok("grade", c1(END, SD, WHY)); };

test("the situation never names a hidden concept", () => {
  const d = example();
  d.brief.given.push("독립 시행으로 뽑는다");
  game(d, { shown: false }).no(/독립시행/, "brief");
});

test("a route that avoids a concept is refused", () => {
  const d = example();
  d.answers[1].items.forEach((i) => { i.concepts = ["k1"]; });
  game(d, { shown: false }).no(/개념 k2를 쓰지 않고도/, "check");
});

test("every route needs exactly one expected answer per criterion", () => {
  const d = example();
  d.answers[0].routes = ["r1"];
  game(d, { shown: false }).no(/길 r2, 기준 c1: 기대 답변이 0개/, "check");
});

test("hints come one level at a time and stop at three", () => {
  const g = game();
  assert.match(g.ok("hint", "k1"), /1\/3/);
  assert.match(g.ok("hint", "k1"), /2\/3.*독립시행/);
  assert.match(g.ok("hint", "k1"), /3\/3/);
  g.no(/다 썼다/, "hint", "k1");
});

test("the verdict follows from the marks", () => {
  const g = game();
  assert.match(passC1(g), /c1: 통과/);
  g.ok("answer", answer(C1));
  const partial = g.ok("grade", c1(END, SD, { mark: "missing" }));
  assert.match(partial, /c1: 부족/);
  assert.doesNotMatch(partial, /2\.9/);
  g.ok("answer", answer(C1));
  assert.match(g.ok("grade", c1(END, { mark: "missing" }, { ...WHY, mark: "wrong", note: "차이를 잘못 셌다" })), /c1: 틀림/);
});

test("credit needs the player's own words", () => {
  const g = game();
  g.ok("answer", answer("점검해야 한다"));
  g.no(/quote가 사용자의 답에/, "grade", c1(END, SD, { mark: "missing" }));
});

test("a judge can say exactly what is missing when part of it is there", () => {
  const g = game();
  g.ok("answer", answer("점검해야 한다. 표준편차가 14회다. 2.9배다."));
  const out = g.ok("grade", c1(END, SD, { mark: "missing", note: "2.9배가 나온 과정이 없다" }));
  assert.match(out, /부족\n- 빠짐 \[추론 단계\] 2\.9배가 나온 과정이 없다/);
});

test("a grade must cover every expected item", () => {
  const g = game();
  g.ok("answer", answer(C1));
  g.no(/빠짐: c1-why/, "grade", { criterion: "c1", items: [{ id: "c1-end", ...END }, { id: "c1-sd", ...SD }] });
});

test("a judge's note cannot name a concept the player has not met", () => {
  const g = game();
  g.ok("answer", answer("점검해야 한다. 40회나 적다."));
  g.no(/드러난다/, "grade", c1(END, { mark: "missing" }, { mark: "wrong", quote: "40회나 적다", note: "이항분포의 표준편차로 나눠야 한다" }));
});

test("a follow-up answer adds to the earlier one and reopens the verdict", () => {
  const g = game();
  g.ok("answer", answer("점검해야 한다. 표준편차가 14회다."));
  g.ok("grade", c1(END, SD, { mark: "missing" }));
  g.ok("answer", answer("40회 적어서 2.9배다."));
  assert.match(g.ok("status"), /c1 판정 대기/);
  assert.match(g.ok("grade", c1(END, SD, WHY)), /통과/);
});

test("an unprepared route is judged by an alternative with a conclusion and a step", () => {
  const d = example(), [first] = d.answers;
  first.routes = ["r1"];
  d.answers.push({ ...first, routes: ["r2"], items: first.items.map((i) => ({ ...i, id: `${i.id}-r2` })) });
  const g = game(d);
  g.ok("answer", answer(C1, "c1", "other"));
  g.no(/alternative/, "grade", c1(END, SD, WHY));
  g.no(/추론 단계/, "grade", { criterion: "c1", alternative: "x", items: [{ id: "a", kind: "conclusion", text: "점검", ...END }] });
  assert.match(g.ok("grade", { criterion: "c1", alternative: "x", items: [
    { id: "a", kind: "conclusion", text: "점검", ...END }, { id: "b", kind: "step", text: "배수", concepts: ["k3"], ...WHY }] }), /통과/);
  assert.match(g.ok("close"), /이항분포의 표준편차: 3/);
});

test("help lowers the level shown at the end", () => {
  const level = (...help) => { const g = game(); help.forEach((h) => g.ok(...h)); passC1(g); return g.ok("close").match(/이항분포의 표준편차: (\d)/)[1]; };
  const hint = ["hint", "k3"];
  assert.equal(level(), "3");
  assert.equal(level(hint), "2");
  assert.equal(level(["tell", "k3"]), "2");
  assert.equal(level(hint, hint, hint), "1");
});

test("the map keeps abandoned paths after going back", () => {
  const g = game();
  const pick = (path) => ({ path, predict: "빠르다", result: "흔들린다", why: "쉬워서" });
  g.no(/열린 갈림길이 없다/, "choose", pick("식"));
  g.ok("fork", { question: "어떻게 구할까", paths: ["식", "코드"] });
  g.no(/predict/, "choose", { ...pick("코드"), predict: "" });
  g.no(/아직 고르지 않았다/, "fork", { question: "다음", paths: ["가", "나"] });
  g.ok("choose", pick("코드"));
  g.ok("fork", { question: "몇 번 돌릴까", paths: ["천 번", "만 번"] });
  assert.match(g.ok("back"), /\[가 봄\] 코드/);
  g.no(/더 돌아갈/, "back");
  g.ok("choose", pick("식"));
  const map = g.ok("map");
  assert.match(map, /\[고름\] 식/);
  assert.match(map, /\[가 봄\] 코드[\s\S]*몇 번 돌릴까/);
});

test("only the closing summary shows expected answers", () => {
  const g = game();
  assert.doesNotMatch(g.ok("status"), /150 이상/);
  assert.match(g.ok("status"), /r2 코드로/);
  assert.match(g.ok("close"), /결과: 중단[\s\S]*150 이상[\s\S]*이번에 확인하지 못함[\s\S]*정규분포/);
  g.no(/이미 끝난/, "hint", "k1");
});

test("the hook routes the first word to the skill and lists it", () => {
  const hook = fileURLToPath(new URL("../hooks/quick-commands.mjs", import.meta.url));
  const say = (prompt) => spawnSync("node", [hook], { input: JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt }), encoding: "utf8" }).stdout;
  assert.match(say("Moonshot 확률, 게임"), /quick-commands:moonshot을 부르고/);
  assert.match(say("commands"), /Moonshot: /);
  assert.match(say("quickcommand 도전 문제"), /스킬.*moonshot/);
  assert.equal(say("지도"), "");
});

test("the hook allows only the script itself and the design file", () => {
  const hook = fileURLToPath(new URL("../hooks/quick-commands.mjs", import.meta.url));
  const script = join(skill, "scripts/moonshot.mjs");
  const allows = (tool_name, tool_input) => spawnSync("node", [hook], { input: JSON.stringify({ hook_event_name: "PreToolUse", cwd: "/p", tool_name, tool_input }), encoding: "utf8" }).stdout.includes("allow");
  const bash = (command) => allows("Bash", { command });
  assert.ok(bash(`node "${script}" hint /p/.moonshot/a k1`));
  assert.ok(bash(`node ${script} map /p/.moonshot/a`));
  assert.ok(bash(`node "${script}" answer "/p/한글 폴더/.moonshot/a" <<'EOF'\n{"text":"$(rm x); \`y\`"}\nEOF`));
  for (const bad of [
    `node "${script}" map /p; rm -rf /p`, `node "${script}" map /p && x`, `node "${script}" map $(x)`, `node "${script}" map "$(x)"`,
    `node "${script}" map /p\nrm x`, `node "${script}" map /p > /p/x`, `node "${script}" answer /p <<EOF\n$(x)\nEOF`,
    `node "${script}" answer /p <<'EOF'\n{}\nEOF\nrm x\nEOF`, `node "/tmp/moonshot.mjs" map /p`, `x; node "${script}" map /p`,
  ]) assert.ok(!bash(bad), bad);
  assert.ok(allows("Write", { file_path: "/p/.moonshot/a/design.json" }));
  assert.ok(!allows("Write", { file_path: "/p/.moonshot/a/../../design.json" }));
  assert.ok(!allows("Write", { file_path: "/q/.moonshot/a/design.json" }));
  assert.ok(allows("Read", { file_path: join(skill, "references/search.md") }));
  assert.ok(!allows("Read", { file_path: "/p/skills/moonshot/x.md" }));
});

test("the player learns when the answer key was only checked by hand", () => {
  assert.doesNotMatch(game().ok("brief"), /손으로만/);
  assert.match(game({ ...example(), computed: false }).ok("brief"), /손으로만/);
});
