#!/usr/bin/env node
// Keeps one Moonshot game on disk so the tutor does not rely on memory.
// design.json: hidden situation and expected answers, written by the designer.
// log.jsonl:   what happened, appended only by this script. State is replayed from it.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const USAGE = `사용법: moonshot.mjs <명령> <작업 폴더> [id]   (JSON은 표준 입력으로 준다)
  list [프로젝트 폴더]   진행 중인 판
  new <폴더>             작업 폴더 생성
  check <폴더>           설계 검사
  brief <폴더>           사용자에게 보여줄 상황
  status <폴더>          지금 위치와 다음 할 일
  fork <폴더>            {"question","paths":[2~4개]}
  choose <폴더>          {"path","predict","result","why"}
  back <폴더>            이전 갈림길로
  map <폴더>             지나온 길
  hint <폴더> <개념 id>  힌트를 한 단계만 꺼낸다
  tell <폴더> <개념 id>  사용자가 물어 개념을 설명했음을 남긴다
  source <폴더>          {"name","query","use","checked":true|false}
  answer <폴더>          {"criterion","route","text"}
  sheet <폴더> <기준 id> 채점표 (판정자용)
  grade <폴더>           {"criterion","items":[{"id","mark","quote","note"}]}
  close <폴더>           끝내고 마무리 자료를 낸다`;

const MARKS = ["ok", "missing", "wrong"];
const KINDS = { conclusion: "결론", value: "값", step: "추론 단계" };
const LEVELS = ["", "1 도움을 받아 지나감", "2 스스로 설명함", "3 도움 없이 적용함"];

class Refusal extends Error {}
const refuse = (message) => { throw new Refusal(message); };
const filled = (v) => typeof v === "string" && v.trim() !== "";
const list = (v) => (Array.isArray(v) ? v : []);
const squash = (s) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();
const need = (data, ...keys) => {
  const empty = keys.filter((k) => !filled(data?.[k]));
  if (empty.length) refuse(`비어 있는 항목: ${empty.join(", ")}`);
};

function readJson(text, where) {
  try { return JSON.parse(text); } catch (e) { refuse(`${where}: JSON 오류: ${e.message}`); }
}
const stdin = () => readJson(readFileSync(0, "utf8"), "표준 입력");

// ---- design ----

const fits = (answer, route) => !list(answer.routes).length || answer.routes.includes(route);

function problems(d) {
  const out = [];
  const say = (m) => out.push(m);
  const ids = (items, where) => {
    const seen = new Set();
    for (const x of items) {
      if (!filled(x.id)) say(`${where}: id가 없다`);
      else if (seen.has(x.id)) say(`${where}: id ${x.id}가 겹친다`);
      seen.add(x.id);
    }
    return seen;
  };
  const text = (o, where, ...keys) => keys.forEach((k) => filled(o?.[k]) || say(`${where}.${k}가 비었다`));

  const concepts = list(d.concepts), routes = list(d.routes), answers = list(d.answers);
  const brief = d.brief ?? {}, criteria = list(brief.criteria);
  text(d, "design", "scope", "proof");
  text(brief, "brief", "situation", "mission", "opening");
  if (!list(brief.given).length) say("brief.given이 비었다");
  if (!list(brief.constraints).length) say("brief.constraints가 비었다");
  if (!concepts.length) say("concepts가 비었다");
  if (routes.length < 2) say("routes가 둘 이상이어야 한다");
  if (criteria.length < 2 || criteria.length > 3) say("brief.criteria는 2~3개여야 한다");
  for (const o of list(d.omitted)) text(o, "omitted", "name", "why");

  const conceptIds = ids(concepts, "concepts"), routeIds = ids(routes, "routes"), criterionIds = ids(criteria, "criteria");
  for (const c of concepts) {
    text(c, `concepts.${c.id}`, "name", "without");
    if (list(c.hints).length !== 3 || !c.hints.every(filled)) say(`concepts.${c.id}.hints는 방향, 이름, 방법 세 단계여야 한다`);
  }
  for (const r of routes) text(r, `routes.${r.id}`, "name", "gain", "lose", "stuck");
  for (const c of criteria) text(c, `criteria.${c.id}`, "text", "form");

  const itemIds = ids(answers.flatMap((a) => list(a.items)), "answers.items");
  for (const a of answers) {
    const where = `answers.${a.criterion}`;
    if (!criterionIds.has(a.criterion)) say(`${where}: 없는 성공 기준이다`);
    for (const r of list(a.routes)) if (!routeIds.has(r)) say(`${where}: 없는 길 ${r}`);
    if (!list(a.wrong).length) say(`${where}.wrong(흔한 오답)이 비었다`);
    for (const kind of ["conclusion", "step"]) {
      if (!list(a.items).some((i) => i.kind === kind)) say(`${where}: ${KINDS[kind]} 항목이 없다`);
    }
    for (const i of list(a.items)) {
      text(i, `items.${i.id}`, "text", "ask");
      if (!KINDS[i.kind]) say(`items.${i.id}.kind는 ${Object.keys(KINDS).join(", ")} 중 하나다`);
      if (i.kind === "value") text(i, `items.${i.id}`, "range");
      for (const c of list(i.concepts)) if (!conceptIds.has(c)) say(`items.${i.id}: 없는 개념 ${c}`);
    }
  }
  for (const r of routes) {
    const used = new Set();
    for (const c of criteria) {
      const match = answers.filter((a) => a.criterion === c.id && fits(a, r.id));
      if (match.length !== 1) say(`길 ${r.id}, 기준 ${c.id}: 기대 답변이 ${match.length}개다. 정확히 하나여야 한다`);
      match.flatMap((a) => list(a.items)).flatMap((i) => list(i.concepts)).forEach((x) => used.add(x));
    }
    for (const c of concepts) if (!used.has(c.id)) say(`길 ${r.id}로 가면 개념 ${c.id}를 쓰지 않고도 통과한다`);
  }

  // Nothing the player sees before asking may name a hidden concept.
  const shown = [
    ...[brief.situation, brief.mission, brief.opening, ...list(brief.given), ...list(brief.constraints)].map((t) => ["brief", t]),
    ...criteria.flatMap((c) => [[`criteria.${c.id}`, c.text], [`criteria.${c.id}`, c.form]]),
    ...answers.flatMap((a) => list(a.items)).map((i) => [`items.${i.id}.ask`, i.ask]),
    ...concepts.map((c) => [`concepts.${c.id}.hints[0]`, list(c.hints)[0]]),
  ].filter(([, t]) => filled(t));
  for (const c of concepts) {
    for (const name of [c.name, ...list(c.aliases)].filter(filled)) {
      for (const [where, t] of shown) if (squash(t).includes(squash(name))) say(`${where}에 숨은 개념 "${name}"이 드러난다`);
    }
  }
  return [...new Set(out)];
}

function loadDesign(dir) {
  const path = join(dir, "design.json");
  if (!existsSync(path)) refuse(`${path}가 없다. 설계자가 먼저 써야 한다`);
  const design = readJson(readFileSync(path, "utf8"), "design.json");
  const found = problems(design);
  if (found.length) refuse(`설계 오류 ${found.length}개\n${found.map((p) => `- ${p}`).join("\n")}`);
  return design;
}

// ---- log ----

const readLog = (dir) => {
  const path = join(dir, "log.jsonl");
  return existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
};

function replay(design, events) {
  const s = {
    shown: false, closed: false, forks: [], at: null, sources: [],
    hints: {}, told: new Set(), credit: {},
    criteria: Object.fromEntries(design.brief.criteria.map((c) => [c.id, { answers: [], verdict: null, gaps: [], tries: 0 }])),
  };
  const fork = (id) => s.forks.find((f) => f.id === id);
  for (const e of events) {
    if (e.type === "brief") s.shown = true;
    if (e.type === "close") s.closed = true;
    if (e.type === "source") s.sources.push(e);
    if (e.type === "hint") s.hints[e.concept] = e.level;
    if (e.type === "tell") s.told.add(e.concept);
    if (e.type === "fork") {
      const parent = fork(s.at);
      s.forks.push({ id: s.forks.length + 1, question: e.question, paths: e.paths, tried: [], chosen: null, parent: parent?.id ?? null, via: parent?.chosen ?? null });
      s.at = s.forks.length;
    }
    if (e.type === "choose") {
      const f = fork(s.at);
      if (!f.paths.includes(e.path)) f.paths = [...f.paths, e.path];
      f.tried.push(e);
      f.chosen = e.path;
    }
    if (e.type === "back") {
      const f = fork(s.at);
      if (f.chosen === null) s.at = f.parent;
      fork(s.at).chosen = null;
    }
    if (e.type === "answer") {
      const c = s.criteria[e.criterion];
      c.answers.push(e);
      Object.assign(c, { verdict: null, gaps: [] });
    }
    if (e.type === "grade") {
      const c = s.criteria[e.criterion];
      Object.assign(c, { verdict: e.verdict, gaps: e.gaps, tries: c.tries + 1 });
      if (e.verdict === "통과") {
        for (const id of e.concepts) {
          const help = Math.max(s.hints[id] ?? 0, s.told.has(id) ? 2 : 0);
          s.credit[id] = Math.max(s.credit[id] ?? 0, help === 0 ? 3 : help < 3 ? 2 : 1);
        }
      }
    }
  }
  return s;
}

function open(dir) {
  const design = loadDesign(dir);
  return { design, state: replay(design, readLog(dir)) };
}
const append = (dir, type, data = {}) => appendFileSync(join(dir, "log.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), ...data, type })}\n`);

function playing(dir) {
  const game = open(dir);
  if (!game.state.shown) refuse("아직 상황을 보여주지 않았다. brief부터 한다");
  if (game.state.closed) refuse("이미 끝난 판이다");
  return game;
}
const conceptOf = (design, id) => design.concepts.find((c) => c.id === id)
  ?? refuse(`없는 개념이다: ${id}. 있는 개념: ${design.concepts.map((c) => c.id).join(", ")}`);
const criterionOf = (design, id) => design.brief.criteria.find((c) => c.id === id)
  ?? refuse(`없는 성공 기준이다: ${id}. 있는 기준: ${design.brief.criteria.map((c) => c.id).join(", ")}`);

// ---- views ----

function briefText({ brief, concepts, fictional, computed }) {
  const bullets = (xs) => xs.map((x) => `- ${x}`).join("\n");
  return [
    `**상황**\n${brief.situation}`,
    `**주어진 것**${fictional === false ? "" : " (가상 자료)"}\n${bullets(brief.given)}`,
    `**제약**\n${bullets(brief.constraints)}`,
    `**임무**\n${brief.mission}`,
    `**성공 기준**\n${brief.criteria.map((c, i) => `${i + 1}. ${c.text} (답에 쓸 것: ${c.form})`).join("\n")}`,
    `숨은 개념은 ${concepts.length}개다. \`다른 상황\` \`더 어렵게\` \`더 쉽게\`로 바꿀 수 있고, 도중에 \`힌트\` \`지도\` \`되돌리기\`를 쓸 수 있다.`,
    ...(computed === true ? [] : ["정답은 실행해 보지 못하고 손으로만 검산했다. 판정이 이상하면 따져 달라."]),
    brief.opening,
  ].join("\n\n");
}

function mapText({ forks, at }) {
  if (!forks.length) return "아직 지나온 갈림길이 없다";
  const lines = [];
  const draw = (f, depth) => {
    const pad = "  ".repeat(depth);
    lines.push(`${pad}갈림길 ${f.id}: ${f.question}${f.id === at ? "  ← 지금" : ""}`);
    for (const p of f.paths) {
      const tried = f.tried.filter((t) => t.path === p).at(-1);
      const sign = f.chosen === p ? "[고름]" : tried ? "[가 봄]" : "[안 감]";
      lines.push(`${pad}  ${sign} ${p}${tried ? `: ${tried.why} → ${tried.result}` : ""}`);
      forks.filter((c) => c.parent === f.id && c.via === p).forEach((c) => draw(c, depth + 2));
    }
  };
  forks.filter((f) => f.parent === null).forEach((f) => draw(f, 0));
  return lines.join("\n");
}

function nextStep(s) {
  if (!s.shown) return "brief로 상황을 보여주고 첫 수를 기다린다";
  if (s.closed) return "끝난 판이다";
  const waiting = Object.entries(s.criteria).filter(([, c]) => c.answers.length && !c.verdict).map(([id]) => id);
  if (waiting.length) return `판정자에게 ${waiting.join(", ")} 판정을 맡긴다`;
  if (Object.values(s.criteria).every((c) => c.verdict === "통과")) return "모두 통과했다. close로 마무리한다";
  const f = s.forks.find((x) => x.id === s.at);
  if (f && f.chosen === null) return `갈림길 ${f.id}: 조사하고, 예측을 받고, 시뮬레이션한 뒤 choose`;
  return "다음 갈림길을 fork로 열거나, 성공 기준에 대한 답을 받는다";
}

function statusText({ design, state: s }) {
  const criteria = design.brief.criteria.map((c) => {
    const { verdict, gaps, answers, tries } = s.criteria[c.id];
    const now = verdict ?? (answers.length ? "판정 대기" : "답 없음");
    return `- ${c.id} ${now}${tries ? ` (판정 ${tries}회)` : ""}: ${c.text}${gaps.map((g) => `\n    ${g}`).join("")}`;
  });
  const help = design.concepts.map((c) => `- ${c.id} ${c.name}: 힌트 ${s.hints[c.id] ?? 0}/3${s.told.has(c.id) ? ", 설명함" : ""}`);
  return [`다음: ${nextStep(s)}`, `성공 기준\n${criteria.join("\n")}`, `숨은 개념 (사용자에게 말하지 않는다)\n${help.join("\n")}`, `준비한 길 (answer의 route)\n${design.routes.map((r) => `- ${r.id} ${r.name}`).join("\n")}`, `지도\n${mapText(s)}`].join("\n\n");
}

function expectedFor(design, criterion, route) {
  const fit = design.answers.filter((a) => a.criterion === criterion && fits(a, route));
  return fit.length === 1 ? fit[0] : null;
}

function sheetText(design, state, id) {
  const criterion = criterionOf(design, id);
  const { answers } = state.criteria[id];
  if (!answers.length) refuse(`${id}에 대한 답이 아직 없다`);
  const expected = expectedFor(design, id, answers.at(-1).route);
  const items = expected?.items.map((i) => `- ${i.id} [${KINDS[i.kind]}] ${i.text}${i.range ? ` (허용: ${i.range})` : ""}`) ?? ["- 준비한 길이 아니다. alternative로 직접 검산해 판정한다"];
  return [
    `기준 ${id}: ${criterion.text}\n답에 쓸 것: ${criterion.form}`,
    `상황\n${design.brief.situation}\n${[...design.brief.given, ...design.brief.constraints].map((g) => `- ${g}`).join("\n")}`,
    `기대 항목\n${items.join("\n")}`,
    `흔한 오답\n${(expected?.wrong ?? ["없음"]).map((w) => `- ${w}`).join("\n")}`,
    `개념 id: ${design.concepts.map((c) => `${c.id}=${c.name}`).join(", ")}`,
    `사용자의 답 (나중 것이 앞선 것을 고친다)\n${answers.map((a, i) => `--- ${i + 1}\n${a.text}`).join("\n")}`,
  ].join("\n\n");
}

// The judge marks items. The verdict follows from the marks, so it cannot be softened.
function judge(design, state, data) {
  const { brief, concepts } = design;
  criterionOf(design, data.criterion);
  const { answers, verdict } = state.criteria[data.criterion];
  if (!answers.length || verdict) refuse(`${data.criterion}: 판정할 새 답이 없다`);
  const marks = list(data.items);
  const expected = expectedFor(design, data.criterion, answers.at(-1).route);
  let items;
  if (filled(data.alternative)) {
    items = marks;
    for (const kind of ["conclusion", "step"]) if (!items.some((i) => i.kind === kind)) refuse(`alternative에는 ${KINDS[kind]} 항목이 있어야 한다`);
    const known = new Set(concepts.map((c) => c.id));
    for (const i of items) {
      need(i, "id", "text");
      if (i.mark === "missing") need(i, "note");
      for (const c of list(i.concepts)) if (!known.has(c)) refuse(`${i.id}: 없는 개념 ${c}`);
    }
  } else {
    if (!expected) refuse("이 길에는 준비한 기대 답변이 없다. alternative로 판정한다");
    const want = expected.items.map((i) => i.id), got = marks.map((m) => m.id);
    const lost = want.filter((id) => !got.includes(id)), extra = got.filter((id, n) => !want.includes(id) || got.indexOf(id) !== n);
    if (lost.length || extra.length) refuse(`채점 항목이 맞지 않는다. 빠짐: ${lost.join(", ") || "없음"} / 없거나 겹침: ${extra.join(", ") || "없음"}`);
    items = expected.items.map((i) => ({ ...i, ...marks.find((m) => m.id === i.id), kind: i.kind, text: i.text, concepts: i.concepts }));
  }
  const said = answers.map((a) => squash(a.text));
  for (const i of items) {
    if (!MARKS.includes(i.mark)) refuse(`${i.id}.mark는 ${MARKS.join(", ")} 중 하나다`);
    if (i.mark !== "missing" && !(filled(i.quote) && said.some((t) => t.includes(squash(i.quote))))) {
      refuse(`${i.id}: quote가 사용자의 답에 그대로 있지 않다. 답에 없으면 missing이다`);
    }
    if (i.mark === "wrong") need(i, "note");
  }
  const gaps = items.filter((i) => i.mark !== "ok").map((i) => `${i.mark === "wrong" ? "틀림" : "빠짐"} [${KINDS[i.kind]}] ${i.mark === "wrong" ? i.note : i.ask ?? i.note}`);
  const shown = squash(`${said.join("")}${JSON.stringify(brief)}`);
  for (const c of concepts) {
    if ((state.hints[c.id] ?? 0) >= 2 || state.told.has(c.id) || shown.includes(squash(c.name))) continue;
    if (gaps.some((g) => squash(g).includes(squash(c.name)))) refuse(`note에 숨은 개념 "${c.name}"이 드러난다. 어디가 문제인지만 쓴다`);
  }
  return {
    criterion: data.criterion,
    verdict: items.some((i) => i.mark === "wrong") ? "틀림" : gaps.length ? "부족" : "통과",
    gaps,
    concepts: [...new Set(items.filter((i) => i.mark === "ok").flatMap((i) => list(i.concepts)))],
    alternative: data.alternative,
    items: items.map(({ id, mark, quote, note }) => ({ id, mark, quote, note })),
  };
}

function summaryText({ design, state: s }) {
  const quotes = (id) => [...new Set(s.grades.filter((g) => g.verdict === "통과" && g.concepts.includes(id))
    .flatMap((g) => g.items.filter((i) => i.mark === "ok" && conceptsOfItem(design, g, i.id).includes(id)).map((i) => i.quote)))];
  const level = (c) => s.credit[c.id] ?? ((s.hints[c.id] || s.told.has(c.id)) ? 1 : 0);
  const touched = design.concepts.filter((c) => level(c)), missed = design.concepts.filter((c) => !level(c));
  const won = Object.values(s.criteria).every((c) => c.verdict === "통과");
  const bullets = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : "- 없음");
  return [
    `결과: ${won ? "성공" : "중단"}`,
    `성공 기준\n${bullets(design.brief.criteria.map((c) => `${c.text}: ${s.criteria[c.id].verdict ?? "판정 안 함"}`))}`,
    `기대 답변\n${bullets(design.answers.map((a) => `${a.criterion}${list(a.routes).length ? ` (길 ${a.routes.join(", ")})` : ""}: ${a.items.map((i) => i.text).join(" / ")}`))}`,
    `다룬 개념\n${bullets(touched.map((c) => `${c.name}: ${LEVELS[level(c)]}. 근거: ${quotes(c.id).map((q) => `"${q}"`).join(", ") || "통과한 답 없음"}`))}`,
    `지나온 길\n${mapText(s)}`,
    `정보 창고\n${bullets(s.sources.map((x) => `${x.name} (검색어: ${x.query}): ${x.use}${x.checked ? "" : " [확인 못 함]"}`))}`,
    `범위 밖 선수지식\n${bullets(list(design.prereqs))}`,
    `빠진 개념 (공부할 순서)\n${bullets([...missed.map((c) => `${c.name}: 이번에 확인하지 못함`), ...list(design.omitted).map((o) => `${o.name}: ${o.why}`)])}`,
  ].join("\n\n");
}
const conceptsOfItem = (design, grade, id) => grade.alternative ? grade.concepts : list(design.answers.flatMap((a) => a.items).find((i) => i.id === id)?.concepts);

// ---- commands ----

const commands = {
  list(dir) {
    const root = join(dir, ".moonshot");
    const games = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(root, e.name)) : [];
    const lines = games.flatMap((g) => {
      try {
        const { design, state } = open(g);
        return state.closed ? [] : [`${g}\n  ${design.scope}. 다음: ${nextStep(state)}`];
      } catch (e) {
        if (!(e instanceof Refusal)) throw e;
        return [`${g}\n  설계가 끝나지 않았다`];
      }
    });
    return lines.join("\n") || "진행 중인 판이 없다";
  },
  new(dir) {
    if (basename(dirname(dir)) !== ".moonshot") refuse("작업 폴더는 <프로젝트>/.moonshot/<이름>이어야 한다");
    if (existsSync(dir)) refuse(`${dir}가 이미 있다. 이어서 하려면 status, 새로 하려면 다른 이름을 쓴다`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dirname(dir), ".gitignore"), "*\n");
    return dir;
  },
  check(dir) {
    const d = loadDesign(dir);
    return `설계 통과: 개념 ${d.concepts.length}개, 길 ${d.routes.length}개, 성공 기준 ${d.brief.criteria.length}개`;
  },
  brief(dir) {
    const { design, state } = open(dir);
    if (!state.shown) append(dir, "brief");
    return briefText(design);
  },
  status: (dir) => statusText(open(dir)),
  map: (dir) => mapText(open(dir).state),
  fork(dir) {
    const { state } = playing(dir), e = stdin();
    need(e, "question");
    const paths = list(e.paths).filter(filled);
    if (paths.length < 2 || paths.length > 4 || new Set(paths).size !== paths.length) refuse("paths는 서로 다른 길 2~4개여야 한다");
    const f = state.forks.find((x) => x.id === state.at);
    if (f && f.chosen === null) refuse(`갈림길 ${f.id}에서 아직 고르지 않았다`);
    append(dir, "fork", { question: e.question, paths });
    return `갈림길 ${state.forks.length + 1}을 열었다. 예측을 받고 시뮬레이션한 뒤 choose한다`;
  },
  choose(dir) {
    const { state } = playing(dir), e = stdin();
    const f = state.forks.find((x) => x.id === state.at);
    if (!f || f.chosen !== null) refuse("열린 갈림길이 없다. fork부터 한다");
    need(e, "path", "predict", "result", "why");
    append(dir, "choose", { path: e.path, predict: e.predict, result: e.result, why: e.why });
    return `갈림길 ${f.id}: "${e.path}"를 골랐다`;
  },
  back(dir) {
    const { design, state } = playing(dir);
    const f = state.forks.find((x) => x.id === state.at);
    if (!f || (f.chosen === null && f.parent === null)) refuse("더 돌아갈 갈림길이 없다");
    append(dir, "back");
    return mapText(replay(design, readLog(dir)));
  },
  hint(dir, id) {
    const { design, state } = playing(dir), c = conceptOf(design, id);
    const level = (state.hints[id] ?? 0) + 1;
    if (level > 3) refuse("이 개념의 힌트는 다 썼다. 마지막 힌트를 다른 말로 풀어 준다");
    append(dir, "hint", { concept: id, level });
    return `힌트 ${level}/3 (${["볼 방향", "개념 이름", "푸는 방법"][level - 1]}): ${c.hints[level - 1]}`;
  },
  tell(dir, id) {
    const { design } = playing(dir), c = conceptOf(design, id);
    append(dir, "tell", { concept: id });
    return `${c.name}을 설명한 것으로 남겼다. 상황에 적용하는 일은 사용자에게 남긴다`;
  },
  source(dir) {
    playing(dir);
    const e = stdin();
    need(e, "name", "query", "use");
    append(dir, "source", { name: e.name, query: e.query, use: e.use, checked: e.checked === true });
    return `정보 창고에 넣었다: ${e.name}`;
  },
  answer(dir) {
    const { design } = playing(dir), e = stdin();
    need(e, "criterion", "text");
    criterionOf(design, e.criterion);
    const routes = design.routes.map((r) => r.id);
    if (e.route !== "other" && !routes.includes(e.route)) refuse(`route는 ${routes.join(", ")} 중 하나다. 준비한 길이 아니면 other`);
    append(dir, "answer", { criterion: e.criterion, route: e.route, text: e.text });
    return `${e.criterion}의 답을 저장했다. 판정자에게 맡긴다`;
  },
  sheet(dir, id) {
    const { design, state } = playing(dir);
    return sheetText(design, state, id);
  },
  grade(dir) {
    const { design, state } = playing(dir);
    const result = judge(design, state, stdin());
    append(dir, "grade", result);
    return [`${result.criterion}: ${result.verdict}`, ...result.gaps.map((g) => `- ${g}`)].join("\n");
  },
  close(dir) {
    const { design, state } = open(dir);
    if (!state.shown) refuse("아직 상황을 보여주지 않았다");
    if (!state.closed) append(dir, "close");
    const grades = readLog(dir).filter((e) => e.type === "grade");
    return summaryText({ design, state: { ...state, grades } });
  },
};

const [name, dir, id] = process.argv.slice(2);
try {
  if (!Object.hasOwn(commands, name ?? "") || (!dir && name !== "list")) refuse(USAGE);
  console.log(commands[name](resolve(dir ?? "."), id));
} catch (e) {
  if (!(e instanceof Refusal)) throw e;
  console.error(e.message);
  process.exit(1);
}
