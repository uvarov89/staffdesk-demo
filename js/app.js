(function () {
  const SEED = window.STAFFDESK_DEMO;
  const STORE_KEY = "staffdesk-demo-state-v1";
  const THEME_KEY = "staffdesk-demo-theme";
  const STAGE_LABELS = {
    pending: "На проверке",
    verified: "Подтверждён",
    contacted: "Связались",
    interview: "Интервью",
    offer: "Оффер",
    hired: "Нанят",
    rejected: "Отклонён",
  };
  const FUNNEL = ["pending", "verified", "contacted", "interview", "offer", "hired"];
  const REJECT_LABELS = {
    wrong_stack: "Не тот стек",
    too_expensive: "Дорого",
    weak_experience: "Слабый опыт",
    unavailable: "Недоступен",
    other: "Другое",
  };
  const STATUS_LABELS = {
    available: "Доступен",
    part_time: "Part time",
    on_project: "На проекте",
    archived: "Архив",
  };
  const NAV = [
    { href: "#/dashboard", label: "Dashboard" },
    { href: "#/parser", label: "Парсер" },
    { href: "#/requests", label: "Заявки" },
    { href: "#/candidates", label: "Кандидаты" },
    { href: "#/matches", label: "Матчи" },
    { href: "#/channels", label: "Каналы" },
  ];
  const STACK_ALIASES = {
    python: ["python", "питон", "fastapi", "django", "flask"],
    fastapi: ["fastapi"],
    django: ["django"],
    postgresql: ["postgresql", "postgres", "постгрес"],
    redis: ["redis"],
    celery: ["celery"],
    react: ["react", "реакт"],
    typescript: ["typescript", "ts"],
    nextjs: ["next.js", "nextjs", "next "],
    nodejs: ["node.js", "nodejs", "node "],
    java: ["java"],
    spring: ["spring"],
    kafka: ["kafka"],
    devops: ["devops"],
    kubernetes: ["kubernetes", "k8s"],
    terraform: ["terraform"],
    qa: ["qa", "тестиров"],
    playwright: ["playwright"],
  };

  const main = document.getElementById("main");
  const topbar = document.getElementById("topbar");
  const navLinks = document.getElementById("nav-links");
  const menuToggle = document.getElementById("menu-toggle");
  const themeToggle = document.getElementById("theme-toggle");

  let state = loadState();
  let parserUi = {
    sampleId: "s1",
    text: SEED.samples[0].text,
    channel: SEED.samples[0].channel,
    running: false,
    step: 0,
    result: null,
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      channels: clone(SEED.channels),
      candidates: clone(SEED.candidates),
      requests: clone(SEED.requests),
      matches: clone(SEED.matches),
    };
  }

  function saveState() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  function resetState() {
    state = {
      channels: clone(SEED.channels),
      candidates: clone(SEED.candidates),
      requests: clone(SEED.requests),
      matches: clone(SEED.matches),
    };
    saveState();
  }

  function $(html) {
    const box = document.createElement("div");
    box.innerHTML = html.trim();
    return box.firstElementChild;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "нет даты";
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  function badgeClass(status) {
    if (["available", "verified", "hired"].includes(status)) return "badge badge-success";
    if (["part_time", "pending", "interview"].includes(status)) return "badge badge-warning";
    if (["contacted", "offer"].includes(status)) return "badge badge-info";
    if (["archived", "rejected"].includes(status)) return "badge badge-danger";
    return "badge badge-neutral";
  }

  function scoreClass(score) {
    if (score >= 75) return "match-score high";
    if (score >= 50) return "match-score mid";
    return "match-score low";
  }

  function candidateById(id) {
    return state.candidates.find((item) => item.id === id);
  }

  function requestById(id) {
    return state.requests.find((item) => item.id === id);
  }

  function matchesForRequest(id) {
    return state.matches.filter((item) => item.request_id === id);
  }

  function eligibleCandidates() {
    return state.candidates.filter((item) => item.search_status !== "on_project" && item.search_status !== "archived");
  }

  function parseRoute() {
    const hash = location.hash.replace(/^#/, "") || "/";
    const parts = hash.split("/").filter(Boolean);
    return { path: "/" + parts.join("/"), parts };
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    themeToggle.innerHTML =
      theme === "dark"
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.5"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    themeToggle.setAttribute("aria-label", theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему");
  }

  function closeMenu() {
    document.querySelector(".nav-backdrop")?.remove();
    document.querySelector(".mobile-drawer")?.remove();
    menuToggle.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  function renderNav(route) {
    const isLanding = route.path === "/" || route.path === "/privacy" || route.path === "/terms";
    topbar.hidden = false;
    navLinks.innerHTML = NAV.map((item) => {
      const active = route.path === item.href.slice(1) || route.path.startsWith(item.href.slice(1) + "/");
      return `<a href="${item.href}" class="nav-link${active ? " active" : ""}">${item.label}</a>`;
    }).join("");
    if (isLanding && route.path === "/") {
      navLinks.innerHTML =
        `<a href="#/" class="nav-link active">О демо</a>` +
        NAV.map((item) => `<a href="${item.href}" class="nav-link">${item.label}</a>`).join("");
    }
  }

  function demoBanner() {
    return `<div class="demo-banner"><div><strong>Демо режим.</strong> Данные вымышленные, Telegram и боевая база не подключены. Можно разобрать заявку и пройти экраны платформы.</div><button type="button" class="btn secondary" data-reset>Сбросить демо</button></div>`;
  }

  function renderLanding() {
    return `
      <div class="page-stack">
        <section class="landing-hero">
          <p class="eyebrow">StaffDesk demo</p>
          <h1>Заявка из Telegram<br>становится карточкой<br>с готовыми матчами</h1>
          <p class="lead">StaffDesk читает каналы outstaff, достаёт стек и ставку, отсекает дубли и показывает рекрутеру кандидатов со score. Это публичный показ интерфейса на вымышленных данных.</p>
          <div class="hero-actions">
            <a class="btn primary" href="#/parser">Разобрать заявку</a>
            <a class="btn secondary" href="#/dashboard">Открыть дашборд</a>
          </div>
          <div class="hero-proof">
            <span class="badge badge-success">7 шагов пайплайна</span>
            <span class="badge">8 кандидатов в демо базе</span>
            <span class="badge">Без доступа к Telegram</span>
          </div>
        </section>
        <section class="card">
          <div class="section-head"><div><h2 class="section-title">Как проходит заявка</h2><p class="section-copy">Тот же путь, что в рабочей StaffDesk: от сообщения в канале до алерта команде.</p></div></div>
          <div class="steps-grid">
            <article class="step-card"><div class="step-index">Шаг 1</div><strong>Сообщение из канала</strong><p class="muted">Worker забирает текст из подключённых Telegram каналов.</p></article>
            <article class="step-card"><div class="step-index">Шаг 2</div><strong>Разбор полей</strong><p class="muted">Система достаёт стек, ставку, компанию, формат работы и уровень.</p></article>
            <article class="step-card"><div class="step-index">Шаг 3</div><strong>Дубли и ликвидность</strong><p class="muted">Повтор с меньшей ставкой не уходит в матчинг. Без стека заявка тоже отсекается.</p></article>
            <article class="step-card"><div class="step-index">Шаг 4</div><strong>Матчи и алерт</strong><p class="muted">Рекрутер видит score, сравнение стека и двигает кандидата по воронке.</p></article>
          </div>
        </section>
        <section class="benefit-grid">
          <article class="benefit-card"><strong>Меньше ручного чтения каналов</strong><p class="muted">Новые запросы попадают в список заявок с уже заполненными полями.</p></article>
          <article class="benefit-card"><strong>Повтор не плодит работу</strong><p class="muted">Похожие сообщения схлопываются, если ставка не выросла.</p></article>
          <article class="benefit-card"><strong>Подбор по правилам команды</strong><p class="muted">Кандидаты на проекте и в архиве не участвуют в матчинге.</p></article>
        </section>
        <section class="card">
          <div class="section-head"><div><h2 class="section-title">Частые вопросы</h2></div></div>
          <div class="faq-list">
            <article class="faq-item"><h3>Это живой парсер?</h3><p>Нет. Демо повторяет логику StaffDesk на заранее подготовленных сообщениях. Боевой контур читает Telegram через userbot и разбирает текст моделью.</p></article>
            <article class="faq-item"><h3>Можно вставить свой текст?</h3><p>Да. На экране парсера можно выбрать готовый пример или вставить своё сообщение. Разбор идёт в браузере.</p></article>
            <article class="faq-item"><h3>Откуда кандидаты?</h3><p>Все имена, ставки и каналы вымышлены. Реальные CV и заявки в демо не используются.</p></article>
            <article class="faq-item"><h3>Сохраняются ли мои действия?</h3><p>Статусы матчей хранятся только в этом браузере. Кнопка «Сбросить демо» возвращает исходные данные.</p></article>
            <article class="faq-item"><h3>Почему часть заявок без матчей?</h3><p>В StaffDesk в подбор идут ликвидные запросы: есть стек и ставка или понятное описание. Дубли с меньшей ставкой пропускаются.</p></article>
            <article class="faq-item"><h3>Можно ли открыть исходный код платформы?</h3><p>Рабочий репозиторий закрыт. Эта страница нужна, чтобы показать сценарий работы без доступа к серверу.</p></article>
          </div>
        </section>
      </div>`;
  }

  function stats() {
    const available = state.candidates.filter((c) => c.search_status === "available").length;
    const liquid = state.requests.filter((r) => r.is_liquid).length;
    const pending = state.matches.filter((m) => m.status === "pending").length;
    const withMatches = new Set(state.matches.map((m) => m.request_id)).size;
    const rejected = state.matches.filter((m) => m.status === "rejected");
    const positive = state.matches.filter((m) => m.status !== "pending" && m.status !== "rejected").length;
    const reasons = {};
    rejected.forEach((m) => {
      const key = m.reason || "other";
      reasons[key] = (reasons[key] || 0) + 1;
    });
    return {
      available,
      total: state.candidates.length,
      liquid,
      active: state.requests.length,
      pending,
      withoutStack: state.requests.filter((r) => !r.stack).length,
      withoutRate: state.requests.filter((r) => !r.rate_text).length,
      matchRate: state.requests.length ? Math.round((withMatches / state.requests.length) * 100) : 0,
      withMatches,
      positive,
      rejected: rejected.length,
      verifyRate: positive + rejected.length ? Math.round((positive / (positive + rejected.length)) * 100) : 0,
      reasons: Object.entries(reasons).map(([reason, count]) => ({ reason, count })),
      funnel: FUNNEL.concat(["rejected"]).reduce((acc, key) => {
        acc[key] = state.matches.filter((m) => m.status === key).length;
        return acc;
      }, {}),
    };
  }

  function renderDashboard() {
    const s = stats();
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Overview</p><h1 class="page-title">Дашборд <span class="accent-text">StaffDesk</span></h1><p class="page-subtitle">Объёмы, воронка и качество разбора заявок.</p></div></section>
        <section class="quick-actions">
          <a href="#/parser" class="quick-action glass-accent"><span class="quick-action-title">Парсер</span><span class="quick-action-copy">Разобрать сообщение из Telegram и увидеть поля, дубль и матчи.</span></a>
          <a href="#/requests" class="quick-action"><span class="quick-action-title">Заявки</span><span class="quick-action-copy">Открыть поток запросов и перейти к карточке.</span></a>
          <a href="#/matches" class="quick-action"><span class="quick-action-title">Матчи</span><span class="quick-action-copy">Проверить совпадения и сдвинуть кандидата по воронке.</span></a>
        </section>
        <section class="grid">
          <div class="card stat-card"><div><div class="section-title">Кандидаты</div><div class="stat-value">${s.available}</div></div><div class="stat-label">Сейчас доступны для подбора.</div></div>
          <div class="card stat-card"><div><div class="section-title">Всего в базе</div><div class="stat-value">${s.total}</div></div><div class="stat-label">Профили после загрузки CV.</div></div>
          <div class="card stat-card accent-violet"><div><div class="section-title">Ликвидные заявки</div><div class="stat-value">${s.liquid}</div></div><div class="stat-label">Запросы, по которым имеет смысл подбирать людей.</div></div>
          <div class="card stat-card accent-green"><div><div class="section-title">Все заявки</div><div class="stat-value">${s.active}</div></div><div class="stat-label">Весь поток, включая дубли и неликвид.</div></div>
          <div class="card stat-card accent-coral"><div><div class="section-title">Матчи на проверке</div><div class="stat-value">${s.pending}</div></div><div class="stat-label">Совпадения, которые ждут решения рекрутера.</div></div>
        </section>
        <section class="card">
          <div class="section-head"><div><h2 class="section-title">Качество разбора</h2><p class="section-copy">Пробелы в стеке и ставке, доля заявок с матчами.</p></div></div>
          <div class="funnel-grid">
            <div class="funnel-tile"><div class="funnel-tile-label">Без стека</div><div class="funnel-tile-value">${s.withoutStack}</div></div>
            <div class="funnel-tile"><div class="funnel-tile-label">Без ставки</div><div class="funnel-tile-value">${s.withoutRate}</div></div>
            <div class="funnel-tile"><div class="funnel-tile-label">Match rate</div><div class="funnel-tile-value">${s.matchRate}%</div><div class="muted">${s.withMatches} заявок с матчами</div></div>
            <div class="funnel-tile"><div class="funnel-tile-label">Verify rate</div><div class="funnel-tile-value">${s.verifyRate}%</div><div class="muted">${s.positive} ок / ${s.rejected} reject</div></div>
          </div>
        </section>
        <section class="card">
          <div class="section-head"><div><h2 class="section-title">Воронка матчей</h2></div><a class="inline-link" href="#/matches">Открыть матчи</a></div>
          <div class="funnel-grid">${FUNNEL.concat(["rejected"]).map((key) => `<div class="funnel-tile"><div class="funnel-tile-label">${STAGE_LABELS[key]}</div><div class="funnel-tile-value">${s.funnel[key]}</div></div>`).join("")}</div>
        </section>
      </div>`;
  }

  function extractTags(text) {
    const lower = text.toLowerCase();
    return Object.keys(STACK_ALIASES).filter((tag) => STACK_ALIASES[tag].some((alias) => lower.includes(alias)));
  }

  function extractRequest(text, channel) {
    const tags = extractTags(text);
    const rateMatch = text.match(/(\d[\d\s]{2,5})\s*(₽|руб|rub)/i);
    const rateValue = rateMatch ? Number(rateMatch[1].replace(/\s/g, "")) : null;
    const companyMatch =
      text.match(/(?:компания|заказчик)\s+([^\n.:]+)/i) ||
      text.match(/^([A-ЯЁA-Z][^\n.]{2,40})\s+ищет/m);
    const company = companyMatch ? companyMatch[1].replace(/\s+снова$/i, "").replace(/[.:]$/, "").trim() : null;
    const senior = /senior|сеньор/i.test(text);
    const middle = /middle|мидл/i.test(text);
    const remote = /удал|remote/i.test(text);
    const noise = /ищу работу|резюме в закрепе|open to work/i.test(text);
    return {
      noise,
      company,
      tags,
      stack: tags.length ? tags.join(", ") : null,
      rate_value: rateValue,
      rate_text: rateValue ? `${rateValue} руб/час` : null,
      experience_level_required: senior ? "senior" : middle ? "middle" : null,
      work_format: remote ? "remote" : null,
      summary: text.split("\n").filter(Boolean).slice(0, 2).join(" "),
      source_channel: channel,
      raw_text: text,
    };
  }

  function similarRequest(extracted) {
    const sameChannel = state.requests.filter((req) => req.source_channel === extracted.source_channel);
    if (extracted.company) {
      const byCompany = sameChannel.find(
        (req) => req.company && req.company.toLowerCase() === extracted.company.toLowerCase()
      );
      if (byCompany) return byCompany;
    }
    return sameChannel.find((req) => {
      const overlap = (req.required_stack_tags || []).filter((tag) => extracted.tags.includes(tag)).length;
      return !extracted.company && extracted.tags.length >= 2 && overlap >= 2;
    });
  }

  function scoreCandidate(candidate, extracted) {
    const required = extracted.tags;
    const matched = required.filter((tag) => candidate.main_stack_tags.includes(tag));
    const missing = required.filter((tag) => !candidate.main_stack_tags.includes(tag));
    const stackScore = required.length ? Math.round((matched.length / required.length) * 30) : 0;
    const expScore = !extracted.experience_level_required || candidate.experience_level === extracted.experience_level_required ? 18 : 10;
    const rateOk = !extracted.rate_value || candidate.hourly_rate <= extracted.rate_value;
    const rateScore = rateOk ? 12 : 4;
    const formatOk = !extracted.work_format || candidate.work_formats.includes(extracted.work_format);
    const score = Math.min(99, stackScore + expScore + rateScore + (formatOk ? 10 : 3) + (candidate.english === "C1" ? 10 : 7) + 8);
    return { candidate, score, matched, missing, rateOk, formatOk };
  }

  function buildPipeline(extracted) {
    if (extracted.noise) {
      return {
        kind: "noise",
        extracted,
        steps: ["ingest", "noise"],
        message: "Сообщение похоже на поиск работы, а не на заявку. В список запросов оно не попадает.",
      };
    }
    const dup = similarRequest(extracted);
    if (dup && extracted.rate_value && dup.rate_value && extracted.rate_value <= dup.rate_value) {
      return {
        kind: "duplicate",
        extracted,
        duplicate: dup,
        steps: ["ingest", "noise", "extract", "dedupe"],
        message: `Похоже на заявку «${dup.company || dup.source_channel}» со ставкой ${dup.rate_text}. Повтор с меньшей или той же ставкой в матчинг не идёт.`,
      };
    }
    const liquid = Boolean(extracted.stack && (extracted.rate_text || extracted.summary));
    const ranked = liquid
      ? eligibleCandidates()
          .map((candidate) => scoreCandidate(candidate, extracted))
          .filter((row) => row.score >= 40 && row.matched.length >= Math.min(2, extracted.tags.length))
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
      : [];
    return {
      kind: liquid ? "liquid" : "illiquid",
      extracted,
      duplicate: dup || null,
      ranked,
      steps: ["ingest", "noise", "extract", "dedupe", "liquid", "match", "alert"],
      message: liquid
        ? ranked.length
          ? `Ликвидная заявка. Нашлись ${ranked.length} кандидата.`
          : "Ликвидная заявка, но подходящих кандидатов нет."
        : "В заявке нет стека. В матчинг она не пойдёт, пока поля не заполнят вручную.",
    };
  }

  function persistParsed(result) {
    if (result.kind !== "liquid" && result.kind !== "illiquid") return null;
    const id = "r" + Date.now();
    const request = {
      id,
      source_channel: result.extracted.source_channel,
      source_url: null,
      company: result.extracted.company,
      stack: result.extracted.stack,
      required_stack_tags: result.extracted.tags,
      rate_text: result.extracted.rate_text,
      rate_value: result.extracted.rate_value,
      summary: result.extracted.summary,
      raw_text: result.extracted.raw_text,
      is_liquid: result.kind === "liquid",
      experience_level_required: result.extracted.experience_level_required,
      work_format: result.extracted.work_format,
      created_at: new Date().toISOString(),
      dedupe: result.duplicate ? "duplicate_higher" : "unique",
    };
    state.requests.unshift(request);
    result.ranked.forEach((row, index) => {
      state.matches.unshift({
        id: "m" + Date.now() + index,
        request_id: id,
        candidate_id: row.candidate.id,
        score: row.score,
        status: "pending",
        reason: null,
      });
    });
    saveState();
    return request;
  }

  function renderParser() {
    const steps = [
      ["ingest", "Сообщение принято"],
      ["noise", "Проверка на шум"],
      ["extract", "Разбор полей"],
      ["dedupe", "Поиск дубля"],
      ["liquid", "Фильтр ликвидности"],
      ["match", "Матчинг кандидатов"],
      ["alert", "Алерт команде"],
    ];
    const result = parserUi.result;
    const visible = result ? result.steps.length : parserUi.step;
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Telegram pipeline</p><h1 class="page-title">Разбор заявки</h1><p class="page-subtitle">Выберите пример или вставьте текст. Демо покажет те же развилки, что рабочий worker: шум, дубль, неликвид или матчи.</p></div></section>
        <section class="parser-layout">
          <div class="card">
            <div class="section-head"><div><h2 class="section-title">Входящее сообщение</h2></div></div>
            <div class="sample-list">
              ${SEED.samples.map((sample) => `<button type="button" class="sample-btn${parserUi.sampleId === sample.id ? " active" : ""}" data-sample="${sample.id}">${escapeHtml(sample.label)}</button>`).join("")}
            </div>
            <label class="field" style="display:grid;gap:8px;margin-top:16px"><span class="muted">Канал</span>
              <select id="parser-channel">${state.channels.map((ch) => `<option value="${escapeHtml(ch.channel_ref)}"${parserUi.channel === ch.channel_ref ? " selected" : ""}>${escapeHtml(ch.channel_ref)}</option>`).join("")}</select>
            </label>
            <label class="field" style="display:grid;gap:8px;margin-top:16px"><span class="muted">Текст сообщения</span>
              <textarea id="parser-text">${escapeHtml(parserUi.text)}</textarea>
            </label>
            <div class="hero-actions" style="margin-top:16px">
              <button type="button" class="primary" id="run-parser"${parserUi.running ? " disabled" : ""}>${parserUi.running ? "Разбираем…" : "Разобрать заявку"}</button>
            </div>
            <div class="tg-bubble" style="margin-top:16px">
              <div class="tg-meta"><span>${escapeHtml(parserUi.channel)}</span><span>демо канал</span></div>
              <div class="preserve-breaks">${escapeHtml(parserUi.text)}</div>
            </div>
          </div>
          <div class="card">
            <div class="section-head"><div><h2 class="section-title">Пайплайн</h2><p class="section-copy">Шаги появляются по мере разбора.</p></div></div>
            <div class="pipeline">
              ${steps.map((step, index) => {
                const done = visible > index;
                const active = parserUi.running && parserUi.step === index + 1;
                return `<div class="pipeline-step${done ? " done" : ""}${active ? " active" : ""}"><div class="pipeline-dot">${index + 1}</div><div><strong>${step[1]}</strong></div></div>`;
              }).join("")}
            </div>
          </div>
        </section>
        ${result ? renderParserResult(result) : ""}
      </div>`;
  }

  function renderParserResult(result) {
    const extracted = result.extracted;
    return `
      <section class="card">
        <div class="section-head"><div><h2 class="section-title">Результат</h2><p class="section-copy">${escapeHtml(result.message)}</p></div></div>
        <div class="extract-grid">
          <div class="extract-tile"><div class="muted">Компания</div><div>${escapeHtml(extracted.company || "не найдена")}</div></div>
          <div class="extract-tile"><div class="muted">Стек</div><div>${escapeHtml(extracted.stack || "нет стека")}</div></div>
          <div class="extract-tile"><div class="muted">Ставка</div><div>${escapeHtml(extracted.rate_text || "нет ставки")}</div></div>
          <div class="extract-tile"><div class="muted">Уровень</div><div>${escapeHtml(extracted.experience_level_required || "не указан")}</div></div>
          <div class="extract-tile"><div class="muted">Формат</div><div>${escapeHtml(extracted.work_format || "не указан")}</div></div>
        </div>
        ${
          result.ranked && result.ranked.length
            ? `<div class="match-card-list" style="padding:16px 0 0">${result.ranked
                .map(
                  (row) => `<article class="match-card"><div class="match-card-top"><div><a class="match-card-name" href="#/candidates/${row.candidate.id}">${escapeHtml(row.candidate.display_name)}</a><div class="muted">${escapeHtml(row.candidate.main_stack_tags.join(", "))}</div></div><span class="${scoreClass(row.score)}">${row.score}</span></div><div class="chips">${row.matched.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("")}${row.missing.map((tag) => `<span class="badge">${escapeHtml(tag)}</span>`).join("")}</div></article>`
                )
                .join("")}</div>
              <div class="alert-preview" style="margin-top:16px"><strong>Алерт в Telegram</strong><p class="muted" style="margin:8px 0 0">Новая ликвидная заявка: ${escapeHtml(extracted.company || extracted.source_channel)}. Топ кандидат: ${escapeHtml(result.ranked[0].candidate.display_name)}, score ${result.ranked[0].score}.</p></div>
              ${result.savedId ? `<p style="margin-top:16px"><a class="inline-link" href="#/requests/${result.savedId}">Открыть карточку заявки</a></p>` : ""}`
            : ""
        }
      </section>`;
  }

  function renderRequests() {
    const q = (renderRequests.query || "").toLowerCase();
    const rows = state.requests.filter((req) => {
      if (!q) return true;
      return [req.source_channel, req.stack, req.rate_text, req.company, req.raw_text].join(" ").toLowerCase().includes(q);
    });
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Telegram pipeline</p><h1 class="page-title">Заявки из Telegram</h1><p class="page-subtitle">Поток запросов после разбора. Дубли и неликвид остаются в списке, но не идут в подбор.</p></div><span class="badge badge-success">${rows.length} заявок</span></section>
        <section class="card list-toolbar">
          <form class="search-row" id="request-search"><input type="search" name="q" placeholder="Поиск: канал, стек, ставка, текст" value="${escapeHtml(renderRequests.query || "")}" /><button class="primary" type="submit">Найти</button></form>
        </section>
        <section class="card table-card"><div class="table-scroll"><table><thead><tr><th>Дата</th><th>Канал</th><th>Компания</th><th>Стек</th><th>Ставка</th><th>Ликвидная</th><th>Матчи</th></tr></thead><tbody>
          ${
            rows.length
              ? rows
                  .map((req) => `<tr><td class="nowrap">${formatDate(req.created_at)}</td><td>${escapeHtml(req.source_channel)}</td><td><a class="inline-link" href="#/requests/${req.id}">${escapeHtml(req.company || "Без компании")}</a></td><td>${escapeHtml(req.stack || "нет стека")}</td><td>${escapeHtml(req.rate_text || "нет ставки")}</td><td><span class="${req.is_liquid ? "badge badge-success" : "badge"}">${req.is_liquid ? "да" : "нет"}</span></td><td>${matchesForRequest(req.id).length}</td></tr>`)
                  .join("")
              : `<tr><td colspan="7"><div class="empty-panel"><div class="empty-mark"></div><p class="empty-title">Заявок нет</p><p class="empty-copy">Сбросьте поиск или разберите новое сообщение в парсере.</p></div></td></tr>`
          }
        </tbody></table></div></section>
      </div>`;
  }

  function renderRequestDetail(id) {
    const req = requestById(id);
    if (!req) return renderMissing("Заявка не найдена", "#/requests");
    const matches = matchesForRequest(id);
    return `
      <div class="page-stack">
        ${demoBanner()}
        <a class="page-link" href="#/requests">К списку заявок</a>
        <section class="page-hero"><div><p class="eyebrow">${escapeHtml(req.source_channel)}</p><h1 class="page-title">${escapeHtml(req.company || "Заявка без компании")}</h1><p class="page-subtitle">${escapeHtml(req.summary || "")}</p></div><span class="${req.is_liquid ? "badge badge-success" : "badge"}">${req.is_liquid ? "Ликвидная" : "Не в матчинге"}</span></section>
        <section class="request-detail-layout">
          <div class="card">
            <div class="section-title">Исходный текст</div>
            <p class="copy-block preserve-breaks">${escapeHtml(req.raw_text)}</p>
            <div class="extract-grid" style="margin-top:16px">
              <div class="extract-tile"><div class="muted">Стек</div><div>${escapeHtml(req.stack || "нет")}</div></div>
              <div class="extract-tile"><div class="muted">Ставка</div><div>${escapeHtml(req.rate_text || "нет")}</div></div>
              <div class="extract-tile"><div class="muted">Дедуп</div><div>${escapeHtml(req.dedupe)}</div></div>
              <div class="extract-tile"><div class="muted">Формат</div><div>${escapeHtml(req.work_format || "нет")}</div></div>
            </div>
          </div>
          <div class="card">
            <div class="section-title">Матчи</div>
            ${
              matches.length
                ? matches
                    .map((match) => {
                      const candidate = candidateById(match.candidate_id);
                      return `<article class="match-card" style="margin-top:12px"><div class="match-card-top"><a class="match-card-name" href="#/candidates/${candidate.id}">${escapeHtml(candidate.display_name)}</a><span class="${scoreClass(match.score)}">${match.score}</span></div><span class="${badgeClass(match.status)}">${STAGE_LABELS[match.status]}</span></article>`;
                    })
                    .join("")
                : `<div class="empty-panel"><p class="empty-copy">По этой заявке матчей нет.</p></div>`
            }
          </div>
        </section>
      </div>`;
  }

  function renderCandidates() {
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Bench</p><h1 class="page-title">Кандидаты</h1><p class="page-subtitle">Профили из демо базы. Статус «на проекте» исключает человека из матчинга.</p></div></section>
        <section class="card table-card"><div class="table-scroll"><table><thead><tr><th>Имя</th><th>Стек</th><th>Ставка</th><th>Уровень</th><th>Статус</th></tr></thead><tbody>
          ${state.candidates
            .map(
              (c) => `<tr><td><a class="inline-link" href="#/candidates/${c.id}">${escapeHtml(c.display_name)}</a></td><td>${escapeHtml(c.main_stack_tags.join(", "))}</td><td>${c.hourly_rate} руб/час</td><td>${escapeHtml(c.experience_level)}</td><td><span class="${badgeClass(c.search_status)}">${STATUS_LABELS[c.search_status]}</span></td></tr>`
            )
            .join("")}
        </tbody></table></div></section>
      </div>`;
  }

  function renderCandidateDetail(id) {
    const c = candidateById(id);
    if (!c) return renderMissing("Кандидат не найден", "#/candidates");
    const matches = state.matches.filter((m) => m.candidate_id === id);
    return `
      <div class="page-stack">
        ${demoBanner()}
        <a class="page-link" href="#/candidates">К списку кандидатов</a>
        <section class="page-hero"><div><p class="eyebrow">${escapeHtml(c.location)}</p><h1 class="page-title">${escapeHtml(c.display_name)}</h1><p class="page-subtitle">${escapeHtml(c.summary)}</p></div><span class="${badgeClass(c.search_status)}">${STATUS_LABELS[c.search_status]}</span></section>
        <section class="grid">
          <div class="card"><div class="section-title">Стек</div><div class="chips" style="margin-top:12px">${c.main_stack_tags.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("")}</div></div>
          <div class="card"><div class="section-title">Ставка</div><div class="stat-value">${c.hourly_rate}</div><div class="muted">руб/час</div></div>
          <div class="card"><div class="section-title">English</div><div class="stat-value">${escapeHtml(c.english)}</div></div>
        </section>
        <section class="card"><div class="section-title">Матчи кандидата</div>${
          matches.length
            ? matches
                .map((m) => {
                  const req = requestById(m.request_id);
                  return `<p style="margin:12px 0 0"><a class="inline-link" href="#/requests/${req.id}">${escapeHtml(req.company || req.source_channel)}</a> · score ${m.score} · ${STAGE_LABELS[m.status]}</p>`;
                })
                .join("")
            : `<p class="muted">Матчей пока нет.</p>`
        }</section>
      </div>`;
  }

  function nextStage(status) {
    const idx = FUNNEL.indexOf(status);
    if (idx < 0 || idx >= FUNNEL.length - 1) return null;
    return FUNNEL[idx + 1];
  }

  function renderMatches() {
    const filter = renderMatches.filter || "all";
    const rows = state.matches.filter((m) => filter === "all" || m.status === filter);
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Matching</p><h1 class="page-title">Матчи</h1><p class="page-subtitle">Проверьте совпадение и сдвиньте кандидата дальше по воронке.</p></div></section>
        <section class="card"><div class="chips">${["all"].concat(FUNNEL, ["rejected"]).map((key) => `<button type="button" class="sample-btn${filter === key ? " active" : ""}" data-match-filter="${key}">${key === "all" ? "Все этапы" : STAGE_LABELS[key]}</button>`).join("")}</div></section>
        <section class="match-card-list" style="padding:0">
          ${
            rows.length
              ? rows
                  .map((match) => {
                    const candidate = candidateById(match.candidate_id);
                    const req = requestById(match.request_id);
                    const next = nextStage(match.status);
                    return `<article class="card match-card"><div class="match-card-top"><div><a class="match-card-name" href="#/candidates/${candidate.id}">${escapeHtml(candidate.display_name)}</a><div class="muted"><a class="inline-link" href="#/requests/${req.id}">${escapeHtml(req.company || req.source_channel)}</a> · ${escapeHtml(req.stack || "")}</div></div><span class="${scoreClass(match.score)}">${match.score}</span></div><div class="chips"><span class="${badgeClass(match.status)}">${STAGE_LABELS[match.status]}</span>${(candidate.main_stack_tags || []).map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("")}</div><div class="actions-row">${
                      match.status === "pending" ? `<button type="button" class="primary" data-verify="${match.id}">Подтвердить</button>` : ""
                    }${next && match.status !== "pending" && match.status !== "rejected" ? `<button type="button" data-advance="${match.id}">Дальше: ${STAGE_LABELS[next]}</button>` : ""}${
                      match.status !== "rejected" && match.status !== "hired" ? `<button type="button" class="danger" data-reject="${match.id}">Отклонить</button>` : ""
                    }</div></article>`;
                  })
                  .join("")
              : `<div class="card empty-panel"><div class="empty-mark"></div><p class="empty-title">На этом этапе пусто</p><p class="empty-copy">Смените фильтр или разберите новую заявку в парсере.</p></div>`
          }
        </section>
      </div>`;
  }

  function renderChannels() {
    return `
      <div class="page-stack">
        ${demoBanner()}
        <section class="page-hero"><div><p class="eyebrow">Sources</p><h1 class="page-title">Каналы</h1><p class="page-subtitle">Источники заявок. Выключенный канал больше не читается worker.</p></div></section>
        <section class="card table-card"><div class="table-scroll"><table><thead><tr><th>Канал</th><th>Название</th><th>Заявки</th><th>Статус</th><th></th></tr></thead><tbody>
          ${state.channels
            .map(
              (ch) => `<tr><td>${escapeHtml(ch.channel_ref)}</td><td>${escapeHtml(ch.title)}</td><td>${ch.requests}</td><td><span class="${ch.is_active ? "badge badge-success" : "badge"}">${ch.is_active ? "активен" : "выключен"}</span></td><td><button type="button" data-channel="${ch.id}">${ch.is_active ? "Выключить" : "Включить"}</button></td></tr>`
            )
            .join("")}
        </tbody></table></div></section>
      </div>`;
  }

  function renderLegal(kind) {
    if (kind === "privacy") {
      return `<div class="page-stack"><section class="card"><h1 class="page-title">Конфиденциальность</h1><p class="page-subtitle">Демо не собирает заявки, CV и Telegram аккаунты. Состояние экранов хранится только в браузере посетителя.</p><p><a class="inline-link" href="#/">На главную демо</a></p></section></div>`;
    }
    return `<div class="page-stack"><section class="card"><h1 class="page-title">Условия демо</h1><p class="page-subtitle">Страница показывает сценарий StaffDesk на вымышленных данных. Это не рабочий контур и не доступ к чужим каналам.</p><p><a class="inline-link" href="#/">На главную демо</a></p></section></div>`;
  }

  function renderMissing(title, back) {
    return `<div class="page-stack"><section class="card empty-panel"><div class="empty-mark"></div><h1 class="empty-title">${escapeHtml(title)}</h1><p class="empty-action"><a class="btn primary" href="${back}">Вернуться</a></p></section></div>`;
  }

  function render() {
    const route = parseRoute();
    renderNav(route);
    closeMenu();
    let html = "";
    if (route.path === "/") html = renderLanding();
    else if (route.path === "/dashboard") html = renderDashboard();
    else if (route.path === "/parser") html = renderParser();
    else if (route.path === "/requests") html = renderRequests();
    else if (route.parts[0] === "requests" && route.parts[1]) html = renderRequestDetail(route.parts[1]);
    else if (route.path === "/candidates") html = renderCandidates();
    else if (route.parts[0] === "candidates" && route.parts[1]) html = renderCandidateDetail(route.parts[1]);
    else if (route.path === "/matches") html = renderMatches();
    else if (route.path === "/channels") html = renderChannels();
    else if (route.path === "/privacy") html = renderLegal("privacy");
    else if (route.path === "/terms") html = renderLegal("terms");
    else html = renderMissing("Такой страницы нет", "#/");
    main.innerHTML = html;
    bindPage();
  }

  function bindPage() {
    main.querySelector("[data-reset]")?.addEventListener("click", () => {
      resetState();
      parserUi.result = null;
      parserUi.step = 0;
      render();
    });
    main.querySelector("#request-search")?.addEventListener("submit", (event) => {
      event.preventDefault();
      renderRequests.query = new FormData(event.target).get("q") || "";
      render();
    });
    main.querySelectorAll("[data-sample]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sample = SEED.samples.find((item) => item.id === btn.getAttribute("data-sample"));
        parserUi.sampleId = sample.id;
        parserUi.text = sample.text;
        parserUi.channel = sample.channel;
        parserUi.result = null;
        parserUi.step = 0;
        render();
      });
    });
    main.querySelector("#parser-text")?.addEventListener("input", (event) => {
      parserUi.text = event.target.value;
      parserUi.sampleId = "";
    });
    main.querySelector("#parser-channel")?.addEventListener("change", (event) => {
      parserUi.channel = event.target.value;
    });
    main.querySelector("#run-parser")?.addEventListener("click", runParser);
    main.querySelectorAll("[data-match-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        renderMatches.filter = btn.getAttribute("data-match-filter");
        render();
      });
    });
    main.querySelectorAll("[data-verify]").forEach((btn) => {
      btn.addEventListener("click", () => updateMatch(btn.getAttribute("data-verify"), "verified"));
    });
    main.querySelectorAll("[data-advance]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const match = state.matches.find((item) => item.id === btn.getAttribute("data-advance"));
        const next = match && nextStage(match.status);
        if (next) updateMatch(match.id, next);
      });
    });
    main.querySelectorAll("[data-reject]").forEach((btn) => {
      btn.addEventListener("click", () => updateMatch(btn.getAttribute("data-reject"), "rejected", "other"));
    });
    main.querySelectorAll("[data-channel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const channel = state.channels.find((item) => item.id === btn.getAttribute("data-channel"));
        if (!channel) return;
        channel.is_active = !channel.is_active;
        saveState();
        render();
      });
    });
  }

  function updateMatch(id, status, reason) {
    const match = state.matches.find((item) => item.id === id);
    if (!match) return;
    match.status = status;
    match.reason = reason || null;
    saveState();
    render();
  }

  function runParser() {
    const text = (main.querySelector("#parser-text")?.value || parserUi.text).trim();
    if (!text) {
      parserUi.result = {
        kind: "empty",
        extracted: extractRequest("", parserUi.channel),
        steps: [],
        message: "Вставьте текст сообщения, затем запустите разбор.",
      };
      render();
      return;
    }
    parserUi.text = text;
    parserUi.channel = main.querySelector("#parser-channel")?.value || parserUi.channel;
    parserUi.running = true;
    parserUi.result = null;
    parserUi.step = 0;
    const extracted = extractRequest(parserUi.text, parserUi.channel);
    const result = buildPipeline(extracted);
    const total = result.steps.length;
    const tick = () => {
      parserUi.step += 1;
      render();
      if (parserUi.step < total) {
        setTimeout(tick, 280);
        return;
      }
      parserUi.running = false;
      if (result.kind === "liquid" || result.kind === "illiquid") {
        const saved = persistParsed(result);
        result.savedId = saved ? saved.id : null;
      }
      parserUi.result = result;
      render();
    };
    setTimeout(tick, 180);
  }

  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    setTheme(next);
  });

  menuToggle.addEventListener("click", () => {
    const open = menuToggle.classList.contains("open");
    if (open) {
      closeMenu();
      return;
    }
    menuToggle.classList.add("open");
    menuToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    const backdrop = document.createElement("button");
    backdrop.className = "nav-backdrop";
    backdrop.type = "button";
    backdrop.setAttribute("aria-label", "Закрыть меню");
    backdrop.addEventListener("click", closeMenu);
    const drawer = document.createElement("div");
    drawer.className = "mobile-drawer";
    drawer.innerHTML = `<div class="mobile-drawer-links">${NAV.map((item) => `<a class="mobile-drawer-link" href="${item.href}">${item.label}</a>`).join("")}</div>`;
    document.body.append(backdrop, drawer);
  });

  window.addEventListener("hashchange", render);
  setTheme(localStorage.getItem(THEME_KEY) || "dark");
  if (!location.hash) location.hash = "#/";
  render();
})();
