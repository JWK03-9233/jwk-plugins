#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const errors = [];
const fail = (path, message) => errors.push(`${path}: ${message}`);
const list = (v) => (Array.isArray(v) ? v : []);

function text(v, path) {
  if (typeof v !== "string" || !v.trim()) fail(path, "비어 있지 않은 문자열이어야 한다");
  else if (/<\/?[a-z][^>]*>/i.test(v)) fail(path, "HTML 태그를 넣을 수 없다");
}
function items(v, path, min = 1) {
  if (!Array.isArray(v) || v.length < min) fail(path, `${min}개 이상의 배열이어야 한다`);
  return list(v);
}
function only(obj, path, keys) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    fail(path, "객체여야 한다");
    return {};
  }
  for (const k of Object.keys(obj)) if (!keys.includes(k)) fail(`${path}.${k}`, `모르는 필드다. 허용: ${keys.join(", ")}`);
  return obj;
}
function refs(v, path, known, what) {
  for (const id of items(v, path)) if (!known.has(id)) fail(path, `없는 ${what} id "${id}"`);
}
function unique(id, path, seen) {
  text(id, path);
  if (seen.has(id)) fail(path, `중복된 값 "${id}"`);
  seen.add(id);
}

const FIGURES = {
  steps: {
    keys: ["items"],
    check: (f, p) => items(f.items, `${p}.items`, 2).forEach((x, i) => text(x, `${p}.items[${i}]`)),
  },
  timeline: {
    keys: ["items"],
    check: (f, p) =>
      items(f.items, `${p}.items`, 2).forEach((x, i) => {
        const it = only(x, `${p}.items[${i}]`, ["when", "what"]);
        text(it.when, `${p}.items[${i}].when`);
        text(it.what, `${p}.items[${i}].what`);
      }),
  },
  table: {
    keys: ["columns", "rows"],
    check: (f, p) => {
      const cols = items(f.columns, `${p}.columns`, 2);
      cols.forEach((c, i) => text(c, `${p}.columns[${i}]`));
      items(f.rows, `${p}.rows`).forEach((r, i) => {
        if (list(r).length !== cols.length) fail(`${p}.rows[${i}]`, `칸이 ${cols.length}개여야 한다`);
        list(r).forEach((c, j) => text(c, `${p}.rows[${i}][${j}]`));
      });
    },
  },
};

const QUESTIONS = {
  choice: {
    keys: ["answer", "distractors"],
    check: (q, p) => {
      text(q.answer, `${p}.answer`);
      const seen = new Set([q.answer]);
      const ds = items(q.distractors, `${p}.distractors`, 2);
      if (ds.length > 4) fail(`${p}.distractors`, "4개 이하여야 한다");
      ds.forEach((d, i) => {
        const x = only(d, `${p}.distractors[${i}]`, ["text", "why"]);
        unique(x.text, `${p}.distractors[${i}].text`, seen);
        text(x.why, `${p}.distractors[${i}].why`);
      });
    },
  },
  ox: {
    keys: ["answer"],
    check: (q, p) => {
      if (typeof q.answer !== "boolean") fail(`${p}.answer`, "true 또는 false여야 한다");
    },
  },
  order: {
    keys: ["steps"],
    check: (q, p) => {
      const seen = new Set();
      items(q.steps, `${p}.steps`, 3).forEach((s, i) => unique(s, `${p}.steps[${i}]`, seen));
    },
  },
};

function variant(v, path, kinds, common) {
  const kind = Object.hasOwn(kinds, v?.type) ? kinds[v.type] : null;
  if (!kind) {
    fail(`${path}.type`, `${Object.keys(kinds).join(", ")} 중 하나여야 한다`);
    return v ?? {};
  }
  only(v, path, ["type", ...common, ...kind.keys]);
  kind.check(v, path);
  return v;
}

function checkResearch(raw) {
  const r = only(raw, "research", ["topic", "question", "level", "sections", "sources", "gaps"]);
  for (const k of ["topic", "question", "level"]) text(r[k], `research.${k}`);
  items(r.gaps, "research.gaps", 0).forEach((g, i) => text(g, `research.gaps[${i}]`));

  const sources = new Set();
  const sections = new Set();
  const facts = new Map();
  items(r.sources, "research.sources").forEach((s, i) => {
    const p = `research.sources[${i}]`;
    const x = only(s, p, ["id", "title", "url"]);
    unique(x.id, `${p}.id`, sources);
    text(x.title, `${p}.title`);
    if (!/^https?:\/\//.test(x.url ?? "")) fail(`${p}.url`, "http(s) 주소여야 한다");
  });
  items(r.sections, "research.sections", 2).forEach((s, i) => {
    const p = `research.sections[${i}]`;
    const x = only(s, p, ["id", "title", "lead", "facts", "figure"]);
    unique(x.id, `${p}.id`, sections);
    text(x.title, `${p}.title`);
    text(x.lead, `${p}.lead`);
    items(x.facts, `${p}.facts`).forEach((f, j) => {
      const fp = `${p}.facts[${j}]`;
      const y = only(f, fp, ["id", "text", "sources"]);
      text(y.id, `${fp}.id`);
      text(y.text, `${fp}.text`);
      refs(y.sources, `${fp}.sources`, sources, "출처");
      if (facts.has(y.id)) fail(`${fp}.id`, `중복된 값 "${y.id}"`);
      facts.set(y.id, x.id);
    });
    if (x.figure !== undefined) {
      const f = variant(x.figure, `${p}.figure`, FIGURES, ["caption", "sources"]);
      text(f.caption, `${p}.figure.caption`);
      refs(f.sources, `${p}.figure.sources`, sources, "출처");
    }
  });
  return { sections, facts };
}

function checkQuiz(raw, { sections, facts }) {
  const seen = new Set();
  const covered = new Set();
  items(only(raw, "quiz", ["questions"]).questions, "quiz.questions").forEach((v, i) => {
    const p = `quiz.questions[${i}]`;
    const q = variant(v, p, QUESTIONS, ["id", "facts", "prompt", "explain"]);
    unique(q.id, `${p}.id`, seen);
    text(q.prompt, `${p}.prompt`);
    text(q.explain, `${p}.explain`);
    refs(q.facts, `${p}.facts`, facts, "사실");
    list(q.facts).forEach((id) => covered.add(facts.get(id)));
  });
  for (const s of sections) if (!covered.has(s)) fail("quiz", `섹션 "${s}"에서 낸 문제가 없다`);
}

function load(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    console.error(`${path}: 읽을 수 없다. ${e.message}`);
    process.exit(1);
  }
}
function stopOnErrors(file) {
  if (!errors.length) return;
  console.error([`${file} 오류 ${errors.length}개`, ...errors.map((e) => `- ${e}`)].join("\n"));
  process.exit(1);
}

if (!process.argv[2]) {
  console.error("사용법: node build.mjs <작업 폴더>");
  process.exit(2);
}
const dir = resolve(process.argv[2]);
const research = load(join(dir, "research.json"));
const index = checkResearch(research);
stopOnErrors("research.json");

if (!existsSync(join(dir, "quiz.json"))) {
  console.log(`research.json 통과. 섹션 ${index.sections.size}개, 사실 ${index.facts.size}개. quiz.json은 아직 없다.`);
} else {
  const quiz = load(join(dir, "quiz.json"));
  checkQuiz(quiz, index);
  stopOnErrors("quiz.json");
  const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../assets/template.html"), "utf8");
  const data = JSON.stringify({ research, quiz }).replace(/</g, "\\u003c");
  const out = join(dir, "index.html");
  writeFileSync(out, template.replace("__DATA__", () => data));
  console.log(`${out} 생성. 섹션 ${index.sections.size}개, 문항 ${quiz.questions.length}개.`);
}
