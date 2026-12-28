(() => {
  const SAVE = false; // false는 미리보기, true는 저장
  const SELECTOR = "";
  const FILENAME = "";

  // 본문만 담는 요소. 앞에 있는 것부터 찾는다.
  const POST = [
    ".se-main-container", "#postViewArea", ".se_component_wrap", // 네이버 블로그
    ".tt_article_useless_p_margin", // 티스토리
    "[itemprop=articleBody]", ".entry-content", ".post-content",
  ];

  const documents = (doc) => {
    const found = [doc];
    for (const frame of doc.querySelectorAll("iframe, frame")) {
      let inner = null;
      try { inner = frame.contentDocument; } catch {}
      if (inner?.body && frame.getClientRects().length) found.push(...documents(inner));
    }
    return found;
  };
  const docs = documents(document);

  const clean = (el) => (el?.innerText ?? "")
    .replace(/[\u200b\u2060\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const longest = (selector) => docs
    .flatMap((doc) => [...doc.querySelectorAll(selector)])
    .map(clean)
    .reduce((a, b) => (b.length > a.length ? b : a), "");

  const pick = () => {
    if (SELECTOR) return [SELECTOR, longest(SELECTOR)];
    for (const selector of POST) {
      const text = longest(selector);
      if (text) return [selector, text];
    }
    // article은 추천 글 카드일 수 있어, 페이지 글의 절반이 넘을 때만 본문으로 본다.
    const page = longest("body");
    for (const selector of ["article", "main, [role=main]"]) {
      const text = longest(selector);
      if (text.length > page.length / 2) return [selector, text];
    }
    return ["body", page];
  };

  const [source, text] = pick();
  const title = document.title.trim() || "page";
  if (!text) return { saveRequested: false, title, source, chars: 0 };

  const name = (FILENAME || title)
    .replace(/\.txt$/i, "")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, "") || "page";
  const file = `${name}.txt`;
  const report = { saveRequested: SAVE, file, title, source, chars: text.length, start: text.slice(0, 80), end: text.slice(-80) };
  if (!SAVE) return report;

  const body = `${title}\n${location.href}\n\n${text}\n`;

  // BOM이 있어야 오래된 Windows 프로그램도 한글을 UTF-8로 읽는다.
  const url = URL.createObjectURL(new Blob(["\ufeff", body], { type: "text/plain;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: file });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);

  return report;
})()
