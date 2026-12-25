console.log("ZAD Quran v18 EVERYAYAH + WBW + TAFSIR + RANGE + MULTI-SURAH loaded");
const DATA_URL = window.location.pathname;

//DOM ELEMENTS
const surahSelect = document.getElementById("surahSelect");
const surahName = document.getElementById("surahName");
const quranText = document.getElementById("quranText");

const prevSurah = document.getElementById("prevSurah");
const nextSurah = document.getElementById("nextSurah");

const previousPage = document.getElementById("previousPage");
const nextPage = document.getElementById("nextPage");

const readingPosition = document.getElementById("readingPosition");
const currentPosition = document.getElementById("currentPosition");

const startReading = document.getElementById("startReading");
const restartReading = document.getElementById("restartReading");
const finishReading = document.getElementById("finishReading");

const sessionStatus = document.getElementById("sessionStatus");
const sessionTimer = document.getElementById("sessionTimer");
const sessionDot = document.getElementById("sessionDot");

const editGoal = document.getElementById("editGoal");
const goalText = document.getElementById("goalText");
const goalProgress = document.getElementById("goalProgress");
const goalMessage = document.getElementById("goalMessage");

const totalPages = document.getElementById("totalPages");
const completedSurahs = document.getElementById("completedSurahs");
const readingStreak = document.getElementById("readingStreak");
const totalReadingTime = document.getElementById("totalReadingTime");

const recentSessions = document.getElementById("recentSessions");

/* =========================================
   STORAGE
========================================= */

const USER_KEY = window.currentUserId ? `u${window.currentUserId}_` : "guest_";
const STORAGE = {
    goal: `zad_quran_${USER_KEY}goal`,
    pages: `zad_quran_${USER_KEY}pages`,
    sessions: `zad_quran_${USER_KEY}sessions`,
    position: `zad_quran_${USER_KEY}position_v2`,
    completed: `zad_quran_${USER_KEY}completed`
};

// Clear old shared keys so previous users' data never leaks
[
    "zad_quran_goal",
    "zad_quran_pages",
    "zad_quran_sessions",
    "zad_quran_position_v2",
    "zad_quran_completed"
].forEach(k => localStorage.removeItem(k));

function getData(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function saveData(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function getToday() {
    const date = new Date();
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

/* =========================================
   DATA (loaded from the database)
========================================= */

let chapters = [];
let versesByChapter = {};
let chapterByNum = {};

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
}

function toArabicDigits(value) {
    return String(value).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
}

function getChapterVerses(chapterNum) {
    const list = versesByChapter[chapterNum] || [];
    return list.map((item, idx) => {
        if (typeof item === "string") {
            return { num: idx + 1, text: item, page: null };
        }
        return {
            num: Number(item.num),
            text: String(item.text || ""),
            page: item.page !== null && item.page !== undefined ? Number(item.page) : null
        };
    });
}

function getVerseText(chapterNum, verseNum) {
    const verses = getChapterVerses(chapterNum);
    const match = verses.find(v => v.num === Number(verseNum));
    return match ? match.text : "";
}

async function fetchJson(handler) {
    const url = `${DATA_URL}?handler=${handler}`;
    const response = await fetch(url, { credentials: "same-origin" });

    if (!response.ok) {
        throw new Error(`${url} returned HTTP ${response.status}`);
    }

    const type = response.headers.get("content-type") || "";
    if (!type.includes("json")) {
        throw new Error(`${url} did not return JSON (got "${type || "unknown"}").`);
    }

    return response.json();
}

async function loadQuranData() {
    chapters = await fetchJson("Chapters");
    versesByChapter = await fetchJson("Verses");

    if (!Array.isArray(chapters) || chapters.length === 0) {
        throw new Error("QURAN_CHAPTER is empty in the database.");
    }

    if (Object.keys(versesByChapter).length === 0) {
        throw new Error("QURAN_VERSE is empty in the database.");
    }

    chapterByNum = {};
    chapters.forEach(chapter => { chapterByNum[chapter.num] = chapter; });
}

/* =========================================
   MUSHAF LAYOUT
========================================= */

const LINES_PER_PAGE = 15;
const CHARS_PER_LINE = 40;
const BANNER_COST = 2.2;
const BASMALA_COST = 1.3;

const LETTER_RE = /[\u0621-\u063F\u0641-\u064A\u0671-\u06D3]/;

let pages = [];
let chapterFirstPage = {};
const tokenCache = new Map();

function getTokens(chapterNum, verseNum) {
    const key = `${chapterNum}:${verseNum}`;
    if (tokenCache.has(key)) return tokenCache.get(key);

    const text = getVerseText(chapterNum, verseNum);
    const tokens = [];

    text.trim().split(/\s+/).forEach(word => {
        if (!word) return;
        if (tokens.length && !LETTER_RE.test(word)) {
            tokens[tokens.length - 1] += " " + word;
        } else {
            tokens.push(word);
        }
    });

    tokenCache.set(key, tokens);
    return tokens;
}

function visualLength(token) {
    return token.replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").length + 1;
}

function hasDatabasePages() {
    return chapters.some(ch =>
        getChapterVerses(ch.num).some(v => v.page && v.page > 0)
    );
}

function buildPagesFromDatabase() {
    pages = [];
    chapterFirstPage = {};
    tokenCache.clear();

    const byPage = new Map();

    chapters.forEach(chapter => {
        getChapterVerses(chapter.num).forEach(verse => {
            if (!verse.page || verse.page <= 0) return;

            if (!byPage.has(verse.page)) byPage.set(verse.page, []);
            byPage.get(verse.page).push({ ch: chapter.num, verse });
        });
    });

    const pageNumbers = [...byPage.keys()].sort((a, b) => a - b);

    pageNumbers.forEach(pageNum => {
        const items = byPage.get(pageNum)
            .sort((a, b) => a.ch - b.ch || a.verse.num - b.verse.num);

        const blocks = [];

        items.forEach(({ ch, verse }) => {
            if (verse.num === 1) {
                blocks.push({ t: "banner", ch });
                // Bismillah centered before every surah except Al-Fatihah (1) and At-Tawbah (9)
                if (ch !== 9 && ch !== 1) {
                    blocks.push({ t: "basmala" });
                }
                if (chapterFirstPage[ch] === undefined) {
                    chapterFirstPage[ch] = pages.length;
                }
            }

            const tokens = getTokens(ch, verse.num);
            if (!tokens.length) return;

            blocks.push({
                t: "seg",
                ch,
                v: verse.num,
                from: 0,
                to: tokens.length,
                end: true
            });
        });

        pages.push({
            type: "flow",
            dbPageNum: pageNum,
            blocks
        });
    });
}

function buildPages() {
    if (hasDatabasePages()) {
        buildPagesFromDatabase();
        return;
    }

    pages = [];
    chapterFirstPage = {};
    tokenCache.clear();

    let current = null;

    function newPage() {
        current = { type: "flow", blocks: [], used: 0 };
        pages.push(current);
    }

    chapters.forEach(chapter => {
        const verses = getChapterVerses(chapter.num);
        const hasBasmala = chapter.num !== 9 && chapter.num !== 1;
        const headerCost = BANNER_COST + (hasBasmala ? BASMALA_COST : 0);

        if (!current || current.used + headerCost + 1.2 > LINES_PER_PAGE) {
            newPage();
        }

        current.blocks.push({ t: "banner", ch: chapter.num });
        if (hasBasmala) current.blocks.push({ t: "basmala" });
        current.used += headerCost;
        chapterFirstPage[chapter.num] = pages.length - 1;

        verses.forEach(verse => {
            const tokens = getTokens(chapter.num, verse.num);
            if (!tokens.length) return;

            let from = 0;
            while (from < tokens.length) {
                const room = (LINES_PER_PAGE - current.used) * CHARS_PER_LINE;
                let to = from;
                let chars = 0;

                while (to < tokens.length) {
                    const cost = visualLength(tokens[to]) + (to === tokens.length - 1 ? 3 : 0);
                    if (chars + cost > room) break;
                    chars += cost;
                    to++;
                }

                if (to === from) {
                    newPage();
                    continue;
                }

                current.blocks.push({
                    t: "seg",
                    ch: chapter.num,
                    v: verse.num,
                    from,
                    to,
                    end: to === tokens.length
                });

                current.used += chars / CHARS_PER_LINE;
                from = to;

                if (from < tokens.length) newPage();
            }
        });
    });
}

/* =========================================
   READING STATE
========================================= */

let currentPageIndex = null;
let currentChapterNum = null;
let listPage = 1;

let activeSession = null;
let timerInterval = null;

// Stored across multiple Surahs inside ONE session
let selectedSessionAyahs = new Set(); // "chapter:verse"
let sessionVisitedPages = new Set();
let sessionAyahOrder = [];

const SURAHS_PER_LIST_PAGE = 38;

/* =========================================
   AYAH & SURAH SESSION COUNTERS
========================================= */

function getSessionSurahCount() {
    const surahs = new Set();
    selectedSessionAyahs.forEach(key => {
        const { chapterNum } = parseKey(key);
        surahs.add(chapterNum);
    });
    return surahs.size;
}

function updateAyahCounter() {
    const counter = document.getElementById("ayahReadCounter");
    if (counter) {
        const surahCount = getSessionSurahCount();
        counter.textContent = activeSession
            ? `Surahs: ${surahCount} · Ayahs: ${selectedSessionAyahs.size}`
            : `Ayahs Read: ${selectedSessionAyahs.size}`;
    }
}

function resetAyahCounter() {
    selectedSessionAyahs.clear();
    sessionAyahOrder = [];
    document.querySelectorAll(".ayah.read").forEach(ayah => ayah.classList.remove("read"));
    updateAyahCounter();
}

function updateSessionButtons() {
    const hasActive = Boolean(activeSession);
    const inReader = isQuranReadingView();

    startReading.disabled = hasActive || !inReader;
    restartReading.disabled = !hasActive && !inReader;
    finishReading.disabled = !hasActive;
}

/* =========================================
   INITIALIZATION
========================================= */

async function initialize() {
    initializeToolbar();
    updateWidgets();

    quranText.innerHTML = `
        <div class="loading-state">
            <i class="fa-solid fa-spinner fa-spin"></i>
            <p>Loading Quran...</p>
        </div>
    `;

    try {
        await loadQuranData();
    } catch (error) {
        console.error(error);

        quranText.innerHTML = `
            <div class="loading-state">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <h3>Unable to load Quran</h3>
                <p>The Quran data could not be loaded from the database.</p>
                <p style="max-width:520px;direction:ltr;color:#f2b6a5;font-size:12px">${escapeHTML(error.message)}</p>
                <button class="back-surah-btn" id="retryLoad">
                    <i class="fa-solid fa-rotate-right"></i> Try again
                </button>
            </div>
        `;

        document.getElementById("retryLoad").addEventListener("click", initialize);
        return;
    }

    buildPages();
    populateSurahs();
    showSurahList();
}

initialize();

/* =========================================
   SURAH DROPDOWN
========================================= */

function populateSurahs() {
    surahSelect.innerHTML = '<option value="">Choose Surah</option>';
    chapters.forEach(chapter => {
        const option = document.createElement("option");
        option.value = chapter.num;
        option.textContent = `${chapter.num}. ${chapter.ar} - ${chapter.en}`;
        surahSelect.appendChild(option);
    });
}

function getTotalListPages() {
    return Math.max(1, Math.ceil(chapters.length / SURAHS_PER_LIST_PAGE));
}

function updateListFooterState() {
    const totalListPages = getTotalListPages();
    readingPosition.textContent = `Page ${listPage} of ${totalListPages}`;
    previousPage.disabled = listPage <= 1;
    nextPage.disabled = listPage >= totalListPages;
}

/* =========================================
   SURAH LIST (38 per page, 3 pages)
========================================= */

function showSurahList() {
    // Keep activeSession alive so the user can pick another Surah in the SAME session!
    currentPageIndex = null;
    currentChapterNum = null;

    quranText.classList.remove("reading");

    surahName.textContent = "Select a Surah";
    currentPosition.textContent = activeSession
        ? `Session active · ${getSessionSurahCount()} surah(s), ${selectedSessionAyahs.size} ayah(s) selected`
        : "Select a Surah to start reading";
    surahSelect.value = "";

    prevSurah.disabled = true;
    nextSurah.disabled = true;

    updateSessionButtons();
    populateAyahRangeSelectors();
    updateAudioControlsState();

    if (!activeSession) {
        sessionStatus.textContent = "No active reading session";
        sessionDot.classList.remove("active");
        sessionTimer.textContent = "00:00:00";
    }

    renderSurahList();
}

function listPagerHTML(totalListPages) {
    const buttons = [];

    for (let page = 1; page <= totalListPages; page++) {
        const first = (page - 1) * SURAHS_PER_LIST_PAGE + 1;
        const last = Math.min(page * SURAHS_PER_LIST_PAGE, chapters.length);

        buttons.push(`
            <button type="button"
                    class="list-page-btn ${page === listPage ? "active" : ""}"
                    data-list-page="${page}">
                <strong>${page}</strong>
                <small>${first}-${last}</small>
            </button>
        `);
    }

    return `
        <div class="surah-pager">
            <button type="button" class="list-page-nav" data-list-step="-1"
                    ${listPage === 1 ? "disabled" : ""} aria-label="Previous list page">
                <i class="fa-solid fa-chevron-left"></i>
            </button>
            ${buttons.join("")}
            <button type="button" class="list-page-nav" data-list-step="1"
                    ${listPage === totalListPages ? "disabled" : ""} aria-label="Next list page">
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        </div>
    `;
}

function renderSurahList() {
    const totalListPages = getTotalListPages();
    listPage = Math.min(Math.max(listPage, 1), totalListPages);

    const start = (listPage - 1) * SURAHS_PER_LIST_PAGE;
    const visible = chapters.slice(start, start + SURAHS_PER_LIST_PAGE);

    quranText.innerHTML = `
        <div class="surah-list-header">
            <i class="fa-solid fa-book-open"></i>
            <h3>Select a Surah</h3>
            <p>Choose any Surah to start your Quran journey.</p>
        </div>
        ${listPagerHTML(totalListPages)}
        <div class="surah-grid" id="surahGrid"></div>
        ${listPagerHTML(totalListPages)}
    `;

    const grid = document.getElementById("surahGrid");

    visible.forEach(chapter => {
        const button = document.createElement("button");
        button.className = "surah-item";
        button.type = "button";

        const number = document.createElement("span");
        number.className = "surah-number";
        number.textContent = chapter.num;

        const names = document.createElement("span");
        names.className = "surah-names";

        const titleAr = document.createElement("span");
        titleAr.className = "surah-title-ar";
        titleAr.textContent = chapter.ar;

        const titleEn = document.createElement("span");
        titleEn.className = "surah-title-en";
        titleEn.textContent = chapter.en;

        names.append(titleAr, titleEn);

        const icon = document.createElement("i");
        icon.className = "fa-solid fa-chevron-right";

        button.append(number, names, icon);
        button.addEventListener("click", () => loadSurah(chapter.num));
        grid.appendChild(button);
    });

    quranText.querySelectorAll("[data-list-page]").forEach(button => {
        button.addEventListener("click", () => {
            listPage = Number(button.dataset.listPage);
            renderSurahList();
            quranText.scrollTop = 0;
        });
    });

    quranText.querySelectorAll("[data-list-step]").forEach(button => {
        button.addEventListener("click", () => {
            listPage += Number(button.dataset.listStep);
            renderSurahList();
            quranText.scrollTop = 0;
        });
    });

    updateListFooterState();
}

/* =========================================
   LOAD SURAH (DOES NOT END ACTIVE SESSION)
========================================= */

function loadSurah(number, pageIndex = null) {
    if (!chapterByNum[number]) return;

    const target = pageIndex !== null && pages[pageIndex]
        ? pageIndex
        : chapterFirstPage[number];

    if (target === undefined || !pages[target]) return;

    displayPage(target, number);
}

/* =========================================
   RENDER HELPERS
========================================= */

/* =========================================
   MUSHAF METADATA (RUB EL HIZB / HIZB / SAJDAH)
   Loaded once from AlQuran Cloud Meta API & cached
========================================= */

const MUSHAF_META_CACHE_KEY = "zad_quran_mushaf_meta_v1";
const rubQuarterMap = new Map(); // "ch:v" -> quarter number 1..240
const sajdahVerseSet = new Set(); // "ch:v"

function applyMushafMeta(meta) {
    rubQuarterMap.clear();
    sajdahVerseSet.clear();

    const quarters = meta?.hizbQuarters?.references;
    if (Array.isArray(quarters)) {
        quarters.forEach((ref, idx) => {
            if (ref && ref.surah && ref.ayah) {
                rubQuarterMap.set(`${Number(ref.surah)}:${Number(ref.ayah)}`, idx + 1);
            }
        });
    }

    const sajdahs = meta?.sajdas?.references;
    if (Array.isArray(sajdahs)) {
        sajdahs.forEach(ref => {
            if (ref && ref.surah && ref.ayah) {
                sajdahVerseSet.add(`${Number(ref.surah)}:${Number(ref.ayah)}`);
            }
        });
    }
}

function getRubTooltip(quarterNum) {
    const q = Number(quarterNum);
    const hizb = Math.floor((q - 1) / 4) + 1;
    const pos = (q - 1) % 4;
    if (pos === 0) {
        if ((q - 1) % 8 === 0) {
            const juz = Math.floor((q - 1) / 8) + 1;
            return `بداية الجزء ${toArabicDigits(juz)} · الحزب ${toArabicDigits(hizb)}`;
        }
        return `بداية الحزب ${toArabicDigits(hizb)}`;
    }
    if (pos === 1) return `ربع الحزب ${toArabicDigits(hizb)}`;
    if (pos === 2) return `نصف الحزب ${toArabicDigits(hizb)}`;
    return `ثلاثة أرباع الحزب ${toArabicDigits(hizb)}`;
}

async function loadMushafMeta() {
    try {
        const cached = getData(MUSHAF_META_CACHE_KEY, null);
        if (cached && cached.hizbQuarters?.references?.length >= 240) {
            applyMushafMeta(cached);
            return;
        }
    } catch (_) { }

    try {
        const res = await fetch("https://api.alquran.cloud/v1/meta");
        if (!res.ok) return;
        const json = await res.json();
        const meta = json?.data;
        if (meta && meta.hizbQuarters?.references?.length) {
            saveData(MUSHAF_META_CACHE_KEY, meta);
            applyMushafMeta(meta);
            // Re-render current reading page so marks appear immediately
            if (currentPageIndex !== null && quranText.classList.contains("reading")) {
                displayPage(currentPageIndex, currentChapterNum);
            }
        }
    } catch (err) {
        console.warn("Could not load Mushaf metadata (Rub/Hizb/Sajdah):", err);
    }
}

// Checks whether a token is a real spoken Arabic word (skips ۞, ۩, *, standalone waqf marks like ۖ ۗ ۘ ۙ ۚ ۛ ۜ)
// Exact 15 Sajdah Tilawah positions (۩ Mihrab mark) in the Madani Mushaf (Hafs)
const EXACT_SAJDAH_VERSES = new Set([
    "7:206",  // الأعراف
    "13:15",  // الرعد
    "16:50",  // النحل
    "17:109", // الإسراء
    "19:58",  // مريم
    "22:18",  // الحج (1)
    "22:77",  // الحج (2)
    "25:60",  // الفرقان
    "27:26",  // النمل
    "32:15",  // السجدة
    "38:24",  // ص
    "41:38",  // فصلت
    "53:62",  // النجم
    "84:21",  // الانشقاق
    "96:19"   // العلق
]);

const SAJDAH_MIHRAB_SVG = `<svg class="sajdah-mihrab-svg" viewBox="0 0 24 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 1.5 L15.5 6.5 C19.5 8 21.5 11.2 21.5 15 L21.5 25 L19 25 L19 15 C19 11.8 17 9.6 12 8.2 C7 9.6 5 11.8 5 15 L5 25 L2.5 25 L2.5 15 C2.5 11.2 4.5 8 8.5 6.5 Z" fill="#1b1712"/><path d="M12 9.5 C15.2 10.6 17 12.5 17 15.2 L17 24 L14.5 24 L14.5 15.5 C14.5 13.7 13.5 12.6 12 12 C10.5 12.6 9.5 13.7 9.5 15.5 L9.5 24 L7 24 L7 15.2 C7 12.5 8.8 10.6 12 9.5 Z" fill="#1b1712"/><path d="M9.5 24 L14.5 24 L14.5 15.5 C14.5 13.7 13.5 12.6 12 12 C10.5 12.6 9.5 13.7 9.5 15.5 Z" fill="#1b1712"/><rect x="1.5" y="24.5" width="21" height="2" rx="0.6" fill="#1b1712"/></svg>`;

function isSajdahVerseKey(key) {
    return EXACT_SAJDAH_VERSES.has(key) || sajdahVerseSet.has(key);
}

// Checks whether a token is a real spoken Arabic word (skips ۞, ۩, *, standalone waqf marks like ۖ ۗ ۘ ۙ ۚ ۛ ۜ)
// Exact Sajdah word(s) for all 15 Sajdah Tilawah positions in the Madani Mushaf (Hafs)
// Note: in 4 places (16:49, 17:107, 27:25, 41:37) the underlined word is in the verse right before the ۩ mark.
const SAJDAH_WORD_MAP = {
    "7:206": ["يسجدون"],
    "13:15": ["يسجد"],
    "16:49": ["يسجد"],
    "17:107": ["سجدا"],
    "19:58": ["سجدا"],
    "22:18": ["يسجد"],
    "22:77": ["واسجدوا"],
    "25:60": ["اسجدوا"],
    "27:25": ["يسجدوا"],
    "32:15": ["سجدا"],
    "38:24": ["راكعا"],
    "41:37": ["واسجدوا"],
    "53:62": ["فاسجدوا"],
    "84:21": ["يسجدون"],
    "96:19": ["واسجد"]
};

function normalizeArabicWord(word) {
    return String(word || "")
        .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
        .replace(/[أإآٱ]/g, "ا")
        .trim();
}

function isExactSajdahWord(chapterNum, verseNum, word) {
    const targets = SAJDAH_WORD_MAP[`${chapterNum}:${verseNum}`];
    if (!targets) return false;
    const norm = normalizeArabicWord(word);
    return targets.includes(norm);
}

function isSpokenWordToken(token) {
    if (!token) return false;
    const cleaned = String(token).trim();
    if (!cleaned) return false;
    // Must contain at least one Arabic letter (includes Uthmani alef wasla ٱ)
    return /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FC]/.test(cleaned);
}

function ayahSpanHTML(seg) {
    const allTokens = getTokens(seg.ch, seg.v);
    const tokens = allTokens.slice(seg.from, seg.to);
    const key = `${seg.ch}:${seg.v}`;
    const read = selectedSessionAyahs.has(key) ? " read" : "";

    // Count spoken words BEFORE seg.from so multi-page split ayahs stay 100% synced
    let spokenWordNum = 0;
    for (let i = 0; i < seg.from; i++) {
        if (isSpokenWordToken(allTokens[i])) spokenWordNum++;
    }

    const hasRubInText = tokens.some(t => t.includes("۞"));
    const rubQuarter = seg.from === 0 ? rubQuarterMap.get(key) : null;
    // Skip adding ۞ on 1:1 (start of Mushaf) and avoid duplicating if already in DB text
    const rubPrefix = (rubQuarter && rubQuarter > 1 && !hasRubInText)
        ? `<span class="ayah-symbol rub-mark" title="${escapeHTML(getRubTooltip(rubQuarter))}">۞</span> `
        : "";

    const wordsHTML = tokens.map(word => {
        if (!isSpokenWordToken(word)) {
            if (word.includes("۞") && rubQuarter) {
                return `<span class="ayah-symbol rub-mark" title="${escapeHTML(getRubTooltip(rubQuarter))}">${escapeHTML(word)}</span>`;
            }
            if (word.includes("۩")) {
                return `<span class="ayah-symbol sajdah-mark" title="سجدة تلاوة">${SAJDAH_MIHRAB_SVG}</span>`;
            }
            return `<span class="ayah-symbol">${escapeHTML(word)}</span>`;
        }
        spokenWordNum++;
        return `<span class="ayah-word" data-ch="${seg.ch}" data-v="${seg.v}" data-w="${spokenWordNum}">${escapeHTML(word)}</span>`;
    }).join(" ");

    const hasSajdahInText = allTokens.some(t => t.includes("۩"));
    const sajdahSuffix = (seg.end && isSajdahVerseKey(key) && !hasSajdahInText)
        ? ` <span class="ayah-symbol sajdah-mark" title="سجدة تلاوة">${SAJDAH_MIHRAB_SVG}</span>`
        : "";

    const marker = seg.end
        ? `${sajdahSuffix} <span class="ayah-no">${toArabicDigits(seg.v)}</span>`
        : "";

    return `<span class="ayah${read}" data-key="${key}">${rubPrefix}${wordsHTML}${marker}</span> `;
}

function bannerHTML(chapterNum) {
    return `
        <div class="surah-banner" data-banner-ch="${chapterNum}">
            <span class="surah-banner-name">سورة ${escapeHTML(chapterByNum[chapterNum].ar)}</span>
        </div>
    `;
}

function basmalaHTML() {
    const text = getVerseText(1, 1) || "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
    return `<div class="bismillah">${escapeHTML(text)}</div>`;
}

const JUZ_START_PAGES = [
    1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
    201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
    402, 422, 442, 462, 482, 502, 522, 542, 562, 582
];

const JUZ_ARABIC_NAMES = [
    "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
    "السادس", "السابع", "الثامن", "التاسع", "العاشر",
    "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر",
    "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون",
    "الحادي والعشرون", "الثاني والعشرون", "الثالث والعشرون", "الرابع والعشرون", "الخامس والعشرون",
    "السادس والعشرون", "السابع والعشرون", "الثامن والعشرون", "التاسع والعشرون", "الثلاثون"
];

function getJuzNumberByPage(pageNum) {
    const p = Number(pageNum) || 1;
    let juz = 1;
    for (let i = 0; i < JUZ_START_PAGES.length; i++) {
        if (p >= JUZ_START_PAGES[i]) juz = i + 1;
        else break;
    }
    return juz;
}

function getJuzLabel(pageNum) {
    const juz = getJuzNumberByPage(pageNum);
    return `الجزء ${JUZ_ARABIC_NAMES[juz - 1] || toArabicDigits(juz)}`;
}

function getPageSurahHeaderLabel(page) {
    const onPage = pageChapters(page);
    if (!onPage.length) return "";
    if (onPage.length === 1) {
        return `سورة ${chapterByNum[onPage[0].num]?.ar || ""}`;
    }
    return onPage
        .map(item => chapterByNum[item.num]?.ar || "")
        .filter(Boolean)
        .map((name, idx) => idx === 0 ? `سورة ${name}` : name)
        .join(" • ");
}

/* =========================================
   SIDE MARGIN MEDALLIONS (JUZ / HIZB / RUB / SAJDAH)
   Matching the printed Madani Mushaf green & pink floral frame
========================================= */

function buildSideMedallionSVG(lines, variant = "full") {
    const viewW = 68;
    const viewH = variant === "quarter" ? 118 : 138;

    const shapePath = variant === "quarter"
        ? "M34,8 C36,19 47,25 47,36 C54,41 60,50 60,61 L60,104 C60,108 56,112 51,112 L17,112 C12,112 8,108 8,104 L8,61 C8,50 14,41 21,36 C21,25 32,19 34,8 Z"
        : "M34,5 C36,16 47,22 47,33 C55,38 61,47 61,59 L61,79 C61,91 55,100 47,105 C47,116 36,122 34,133 C32,122 21,116 21,105 C13,100 7,91 7,79 L7,59 C7,47 13,38 21,33 C21,22 32,16 34,5 Z";

    const innerPath = variant === "quarter"
        ? "M34,22 C38,31 52,38 52,53 L52,102 L16,102 L16,53 C16,38 30,31 34,22 Z"
        : "M34,24 C45,30 53,43 53,58 L53,80 C53,95 45,108 34,114 C23,108 15,95 15,80 L15,58 C15,43 23,30 34,24 Z";

    const textNodes = lines.map(item => {
        const y = item.y;
        const size = item.size || 12;
        const color = item.color || "#112e13";
        const content = escapeHTML(item.text || "");
        const divider = item.dividerBelow
            ? `<line x1="18" y1="${y + 4.5}" x2="50" y2="${y + 4.5}" stroke="#1d4d20" stroke-width="0.75" opacity="0.65"/>`
            : "";
        return `<text x="34" y="${y}" text-anchor="middle" fill="${color}" font-family="Amiri, Traditional Arabic, serif" font-size="${size}" font-weight="700">${content}</text>${divider}`;
    }).join("");

    return `
        <svg class="mushaf-medallion-svg" viewBox="0 0 ${viewW} ${viewH}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <line x1="34" y1="0" x2="34" y2="9" stroke="#1d4d20" stroke-width="1.3"/>
            ${variant !== "quarter" ? `<line x1="34" y1="128" x2="34" y2="138" stroke="#1d4d20" stroke-width="1.3"/>` : ""}
            <path d="${shapePath}" fill="#76b865" stroke="#1d4d20" stroke-width="1.8"/>
            <path d="${innerPath}" fill="#dcf2d5" stroke="#2f6f2b" stroke-width="1.15"/>
            <ellipse cx="34" cy="${variant === "quarter" ? 29 : 27}" rx="4.4" ry="7" fill="#e58cb3" stroke="#1d4d20" stroke-width="0.6"/>
            <circle cx="24" cy="${variant === "quarter" ? 37 : 35}" r="2.2" fill="#ffffff" opacity="0.92"/>
            <circle cx="44" cy="${variant === "quarter" ? 37 : 35}" r="2.2" fill="#ffffff" opacity="0.92"/>
            ${variant !== "quarter" ? `
            <ellipse cx="34" cy="111" rx="4.4" ry="7" fill="#e58cb3" stroke="#1d4d20" stroke-width="0.6"/>
            <circle cx="24" cy="103" r="2.2" fill="#ffffff" opacity="0.92"/>
            <circle cx="44" cy="103" r="2.2" fill="#ffffff" opacity="0.92"/>
            ` : ""}
            <circle cx="34" cy="${variant === "quarter" ? 8 : 5}" r="2.1" fill="#1d4d20"/>
            ${variant !== "quarter" ? `<circle cx="34" cy="133" r="2.1" fill="#1d4d20"/>` : ""}
            ${textNodes}
        </svg>
    `;
}

function buildPageSideMedallionsHTML(page) {
    if (!page || !Array.isArray(page.blocks)) return "";
    const segs = page.blocks.filter(b => b.t === "seg");
    if (!segs.length) return "";

    const seen = new Set();
    const events = [];

    segs.forEach((seg, idx) => {
        const key = `${seg.ch}:${seg.v}`;
        if (seen.has(key)) return;
        seen.add(key);

        const q = rubQuarterMap.get(key);
        const hasRub = Boolean(q && q > 1);
        const hasSajdah = isSajdahVerseKey(key);

        if (!hasRub && !hasSajdah) return;

        const ratio = segs.length > 1 ? idx / (segs.length - 1) : 0.45;
        const topPercent = Math.round(22 + ratio * 56);

        let lines = [];
        let variant = "full";
        let title = "";

        if (hasRub && hasSajdah) {
            // Combined ONE medallion: Sajdah + Hizb (or Rub/Hizb)
            const hizb = Math.floor((q - 1) / 4) + 1;
            const pos = (q - 1) % 4;
            const hizbWord = pos === 0 ? "الحِزْب" : pos === 1 ? "رُبْع الحِزْب" : pos === 2 ? "نِصْف الحِزْب" : "٣/٤ الحِزْب";
            variant = "full";
            lines = [
                { text: "سَجْدَة", y: 56, size: 11.5, dividerBelow: true },
                { text: hizbWord, y: 74, size: pos === 0 ? 13 : 9.8 },
                { text: toArabicDigits(hizb), y: 92, size: 12.5 }
            ];
            title = `سجدة تلاوة · ${getRubTooltip(q)}`;
        } else if (hasRub) {
            const hizb = Math.floor((q - 1) / 4) + 1;
            const pos = (q - 1) % 4;
            const isJuzStart = (q - 1) % 8 === 0;

            if (isJuzStart) {
                // Start of a new Juz: "الجزء ١٤" / "الحزب ٢٧" (exact Mushaf style)
                const juz = Math.floor((q - 1) / 8) + 1;
                variant = "full";
                lines = [
                    { text: `الجُزْء ${toArabicDigits(juz)}`, y: 63, size: 11.2, dividerBelow: true },
                    { text: `الحِزْب ${toArabicDigits(hizb)}`, y: 83, size: 11.2 }
                ];
            } else if (pos === 0) {
                variant = "full";
                lines = [
                    { text: "الحِزْب", y: 65, size: 13.5 },
                    { text: toArabicDigits(hizb), y: 86, size: 12.5 }
                ];
            } else {
                const qLabel = pos === 1 ? "رُبْع" : pos === 2 ? "نِصْف" : "ثلاثة أرباع";
                variant = "quarter";
                lines = [
                    { text: qLabel, y: 60, size: pos === 3 ? 9.5 : 10.8, dividerBelow: true },
                    { text: "الحِزْب", y: 78, size: 13.2 },
                    { text: toArabicDigits(hizb), y: 95, size: 12 }
                ];
            }
            title = getRubTooltip(q);
        } else {
            // Sajdah only: dome medallion matching Screenshot 3
            variant = "quarter";
            lines = [
                { text: "سَجْدَة", y: 80, size: 13.5 }
            ];
            title = "سجدة تلاوة";
        }

        events.push({ topPercent, lines, variant, title });
    });

    if (!events.length) return "";

    return `
        <div class="mushaf-side-margins" aria-label="علامات الأجزاء والأرباع والأحزاب والسجدة">
            ${events.map(ev => `
                <div class="mushaf-side-medallion" style="top: ${ev.topPercent}%;" title="${escapeHTML(ev.title)}">
                    ${buildSideMedallionSVG(ev.lines, ev.variant)}
                </div>
            `).join("")}
        </div>
    `;
}

function regularPageHTML(page, pageIndex) {
    const displayNum = page.dbPageNum || (pageIndex + 1);
    let html = "";
    let buffer = "";

    const flush = () => {
        if (buffer) {
            html += `<div class="ayah-container">${buffer}</div>`;
            buffer = "";
        }
    };

    page.blocks.forEach(block => {
        if (block.t === "banner") {
            flush();
            html += bannerHTML(block.ch);
        } else if (block.t === "basmala") {
            flush();
            html += basmalaHTML();
        } else {
            buffer += ayahSpanHTML(block);
        }
    });

    flush();

    const juzLabel = getJuzLabel(displayNum);
    const surahHeaderLabel = getPageSurahHeaderLabel(page);
    const sideMedallionsHTML = buildPageSideMedallionsHTML(page);

    return `
        <div class="mushaf-page wide-page">
            <div class="mushaf-page-header" dir="rtl">
                <span class="mushaf-header-juz">${escapeHTML(juzLabel)}</span>
                <span class="mushaf-header-surah">${escapeHTML(surahHeaderLabel)}</span>
            </div>
            ${sideMedallionsHTML}
            <div class="mushaf-inner">
                ${html}
            </div>
            <span class="mushaf-page-number">${toArabicDigits(displayNum)}</span>
        </div>
    `;
}

function pageChapters(page) {
    const result = [];
    const segs = page.blocks.filter(block => block.t === "seg");

    segs.forEach(seg => {
        let item = result.find(entry => entry.num === seg.ch);
        if (!item) {
            item = { num: seg.ch, first: seg.v, last: seg.v };
            result.push(item);
        }
        item.first = Math.min(item.first, seg.v);
        item.last = Math.max(item.last, seg.v);
    });

    return result;
}

/* =========================================
   DISPLAY SINGLE FULL-WIDTH PAGE
========================================= */

function displayPage(index, preferredChapterNum = null) {
    if (!pages[index]) return;

    currentPageIndex = index;

    const page = pages[index];
    const onPage = pageChapters(page);
    if (!onPage.length) return;

    if (preferredChapterNum && onPage.some(item => item.num === Number(preferredChapterNum))) {
        currentChapterNum = Number(preferredChapterNum);
    } else if (currentChapterNum && onPage.some(item => item.num === currentChapterNum)) {
        // Keep current surah if still on this page
    } else {
        currentChapterNum = onPage[0].num;
    }
    const displayNum = page.dbPageNum || (index + 1);

    quranText.classList.add("reading");

    quranText.innerHTML = `
        <div class="quran-top-row">
            <button class="back-surah-btn" id="backSurahList">
                <i class="fa-solid fa-arrow-left"></i> Back to Surah List
            </button>
            <div class="ayah-read-counter" id="ayahReadCounter"></div>
        </div>
        ${regularPageHTML(page, index)}
    `;

    document.getElementById("backSurahList").addEventListener("click", () => {
        listPage = Math.ceil(currentChapterNum / SURAHS_PER_LIST_PAGE);
        showSurahList();
    });

    surahName.textContent = `${chapterByNum[currentChapterNum].en} - ${chapterByNum[currentChapterNum].ar}`;

    surahSelect.value = currentChapterNum;
    readingPosition.textContent = `Page ${displayNum} of ${pages.length}`;
    currentPosition.textContent = onPage
        .map(item => `Surah ${chapterByNum[item.num].en} · Ayahs ${item.first}-${item.last}`)
        .join("  |  ");

    prevSurah.disabled = currentChapterNum === 1;
    nextSurah.disabled = currentChapterNum === chapters.length;
    previousPage.disabled = index === 0;
    nextPage.disabled = index === pages.length - 1;

    // Pages are ONLY counted when ALL ayahs on the page are marked as read

    saveData(STORAGE.position, {
        page: index,
        surah: currentChapterNum,
        displayPage: displayNum,
        surahAr: chapterByNum[currentChapterNum]?.ar || "",
        surahEn: chapterByNum[currentChapterNum]?.en || ""
    });

    updateSessionButtons();
    updateAyahCounter();
    highlightSelectedSurahBanner();
    populateAyahRangeSelectors();
    updateAudioControlsState();
    applyPlayingHighlight();
}

/* =========================================
   AYAH CLICK
========================================= */

quranText.addEventListener("click", event => {
    const span = event.target.closest(".ayah");
    if (!span || !quranText.classList.contains("reading")) return;

    const key = span.dataset.key;
    const { chapterNum, verseNum } = parseKey(key);

    if (chapterNum && chapterNum !== currentChapterNum && chapterByNum[chapterNum]) {
        currentChapterNum = chapterNum;
        surahSelect.value = chapterNum;
        surahName.textContent = `${chapterByNum[chapterNum].en} - ${chapterByNum[chapterNum].ar}`;
        prevSurah.disabled = currentChapterNum === 1;
        nextSurah.disabled = currentChapterNum === chapters.length;
        highlightSelectedSurahBanner();
        populateAyahRangeSelectors(verseNum);
    }

    if (currentClickMode === "word") {
        const wordEl = event.target.closest(".ayah-word");
        if (wordEl) {
            playSingleWord(Number(wordEl.dataset.ch), Number(wordEl.dataset.v), Number(wordEl.dataset.w), wordEl);
        }
        return;
    }

    if (currentClickMode === "tafsir") {
        openTafsirModal(chapterNum, verseNum);
        return;
    }

    if (currentClickMode === "ayah") {
        playSingleAyah(chapterNum, verseNum);
        return;
    }

    if (!activeSession) {
        alert("Please press Start Reading first (or switch click mode to Ayah / Word / Tafsir).");
        return;
    }
    const isSelected = selectedSessionAyahs.has(key);

    if (isSelected) {
        selectedSessionAyahs.delete(key);
        sessionAyahOrder = sessionAyahOrder.filter(item => item !== key);
    } else {
        selectedSessionAyahs.add(key);
        sessionAyahOrder.push(key);
    }

    quranText.querySelectorAll(`.ayah[data-key="${key}"]`).forEach(part => {
        part.classList.toggle("read", !isSelected);
    });

    syncCompletedSessionPages();
    updateAyahCounter();
});

/* =========================================
   SURAH NAVIGATION
========================================= */

surahSelect.addEventListener("change", () => {
    const number = Number(surahSelect.value);
    if (number >= 1 && number <= chapters.length) {
        loadSurah(number);
    }
});

prevSurah.addEventListener("click", () => {
    if (currentChapterNum && currentChapterNum > 1) {
        loadSurah(currentChapterNum - 1);
    }
});

nextSurah.addEventListener("click", () => {
    if (currentChapterNum && currentChapterNum < chapters.length) {
        loadSurah(currentChapterNum + 1);
    }
});

/* =========================================
   PAGE NAVIGATION
========================================= */

previousPage.addEventListener("click", () => {
    if (currentPageIndex === null) {
        if (listPage > 1) {
            listPage -= 1;
            renderSurahList();
            quranText.scrollTop = 0;
        }
        return;
    }

    if (currentPageIndex > 0) {
        displayPage(currentPageIndex - 1);
    }
});

nextPage.addEventListener("click", () => {
    if (currentPageIndex === null) {
        if (listPage < getTotalListPages()) {
            listPage += 1;
            renderSurahList();
            quranText.scrollTop = 0;
        }
        return;
    }

    if (currentPageIndex < pages.length - 1) {
        displayPage(currentPageIndex + 1);
    }
});

/* =========================================
   READING SESSION (MULTI-SURAH SUPPORT)
========================================= */

function isQuranReadingView() {
    return Boolean(
        currentPageIndex !== null &&
        document.querySelector("#quranText .mushaf-page")
    );
}

startReading.addEventListener("click", () => {
    if (!isQuranReadingView()) {
        alert("Please select a Surah first.");
        return;
    }
    if (activeSession) return;

    resetAyahCounter();

    const currentDisplayPage = pages[currentPageIndex].dbPageNum || (currentPageIndex + 1);

    activeSession = {
        startTime: Date.now(),
        startPage: currentDisplayPage
    };

    sessionVisitedPages = new Set();

    sessionStatus.textContent = "Reading session in progress (you can read multiple surahs)";
    sessionDot.classList.add("active");
    setClickMode("mark");

    updateSessionButtons();
    updateAyahCounter();

    timerInterval = setInterval(updateTimer, 1000);
    updateTimer();
});

restartReading.addEventListener("click", () => {
    if (!activeSession) {
        if (selectedSessionAyahs.size && !confirm("Clear the selected ayahs?")) return;
        resetAyahCounter();
        sessionTimer.textContent = "00:00:00";
        sessionStatus.textContent = "No active reading session";
        return;
    }

    if (!confirm("Restart this reading session? All selected ayahs across surahs and the timer will be cleared.")) {
        return;
    }

    clearInterval(timerInterval);
    timerInterval = null;
    resetAyahCounter();

    const currentDisplayPage = currentPageIndex !== null
        ? (pages[currentPageIndex].dbPageNum || (currentPageIndex + 1))
        : 1;

    activeSession.startTime = Date.now();
    activeSession.startPage = currentDisplayPage;
    sessionVisitedPages = new Set();

    sessionTimer.textContent = "00:00:00";
    sessionStatus.textContent = "Reading session restarted";
    sessionDot.classList.add("active");

    updateSessionButtons();
    updateAyahCounter();

    timerInterval = setInterval(updateTimer, 1000);
    updateTimer();
});

finishReading.addEventListener("click", () => {
    if (!activeSession) return;
    finishReadingSession();
});

function syncCompletedSessionPages() {
    const completed = new Set();
    if (!Array.isArray(pages) || selectedSessionAyahs.size === 0) {
        sessionVisitedPages = completed;
        return completed;
    }

    pages.forEach((page, idx) => {
        if (!page || !Array.isArray(page.blocks)) return;
        const pageAyahKeys = new Set();
        page.blocks.forEach(block => {
            if (block.t === "seg" && block.ch && block.v) {
                pageAyahKeys.add(`${block.ch}:${block.v}`);
            }
        });
        if (pageAyahKeys.size === 0) return;

        let allMarked = true;
        for (const k of pageAyahKeys) {
            if (!selectedSessionAyahs.has(k)) {
                allMarked = false;
                break;
            }
        }
        if (allMarked) {
            const displayNum = Number(page.dbPageNum || (idx + 1));
            completed.add(displayNum);
        }
    });

    sessionVisitedPages = completed;
    return completed;
}

function parseKey(key) {
    const [chapterNum, verseNum] = String(key).split(":").map(Number);
    return { chapterNum, verseNum };
}

function buildSurahRanges(ayahKeys) {
    const grouped = new Map();

    ayahKeys.forEach(key => {
        const { chapterNum, verseNum } = parseKey(key);
        if (!grouped.has(chapterNum)) {
            grouped.set(chapterNum, {
                chapterNum,
                nameEn: chapterByNum[chapterNum]?.en || `Surah ${chapterNum}`,
                nameAr: chapterByNum[chapterNum]?.ar || "",
                firstVerse: verseNum,
                lastVerse: verseNum,
                count: 0
            });
        }
        const entry = grouped.get(chapterNum);
        entry.firstVerse = Math.min(entry.firstVerse, verseNum);
        entry.lastVerse = Math.max(entry.lastVerse, verseNum);
        entry.count += 1;
    });

    return [...grouped.values()].sort((a, b) => a.chapterNum - b.chapterNum);
}


/* =========================================
   SQL SERVER SYNC (READING_SESSION, SESSION_PAGE, READING_GOAL)
========================================= */

function resolveChapterForPage(pageNum) {
    const targetNum = Number(pageNum);
    if (Array.isArray(pages)) {
        const match = pages.find((p, idx) => Number(p.dbPageNum || (idx + 1)) === targetNum);
        if (match) {
            // Check blocks (actual structure used by Quran reader)
            if (Array.isArray(match.blocks)) {
                const onPage = pageChapters(match);
                if (onPage.length > 0) {
                    if (currentChapterNum && onPage.some(item => item.num === Number(currentChapterNum))) {
                        return Number(currentChapterNum);
                    }
                    return Number(onPage[0].num);
                }
            }
            if (Array.isArray(match.segments) && match.segments.length > 0 && match.segments[0].ch) {
                return Number(match.segments[0].ch);
            }
            if (match.chapterNum) return Number(match.chapterNum);
            if (match.ch) return Number(match.ch);
        }
    }
    if (currentChapterNum) return Number(currentChapterNum);
    return 1;
}

async function saveSessionToSql(session) {
    try {
        const payloadPages = (session.pagesVisited || []).map(pageNum => ({
            chapterNum: resolveChapterForPage(pageNum),
            pageNum: Number(pageNum)
        }));

        console.log("Sending Quran session to SQL:", payloadPages);

        const res = await fetch(`${DATA_URL}?handler=SaveSession`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                startTimeMs: session.startTime,
                endTimeMs: session.endTime,
                pages: payloadPages
            })
        });

        const rawText = await res.text();
        let data = {};
        try { data = rawText ? JSON.parse(rawText) : {}; } catch (_) { }

        if (res.ok) {
            console.log("Quran session saved to SQL:", data);
            if (sessionStatus && !activeSession) {
                sessionStatus.textContent = `Session saved to SQL (${data.pagesSaved ?? 0} pages)`;
            }
        } else {
            const msg = data.error || rawText || `HTTP ${res.status}`;
            console.error("SQL save failed:", res.status, msg);
            if (sessionStatus) {
                sessionStatus.textContent = `SQL Error (${res.status})`;
            }
            alert(`Failed to save reading session to SQL (${res.status}):\n${msg.substring(0, 250)}`);
        }
    } catch (err) {
        console.error("Failed to save Quran session to SQL:", err);
        if (sessionStatus) sessionStatus.textContent = "SQL network error";
        alert("Network error while saving Quran session to SQL.");
    }
}

async function saveGoalToSql(dailyTarget) {
    try {
        const res = await fetch(`${DATA_URL}?handler=SaveGoal`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dailyTarget: Number(dailyTarget) })
        });
        if (!res.ok) console.warn("Could not save goal to SQL:", res.status);
    } catch (err) {
        console.error("Failed to save Quran goal to SQL:", err);
    }
}

async function loadGoalFromSql() {
    try {
        const res = await fetch(`${DATA_URL}?handler=Goal`, {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Number.isInteger(data.dailyTarget) && data.dailyTarget >= 1 && data.dailyTarget <= 604) {
            saveData(STORAGE.goal, data.dailyTarget);
            updateGoal();
        }
    } catch (err) {
        console.error("Failed to load Quran goal from SQL:", err);
    }
}

function finishReadingSession() {
    syncCompletedSessionPages();
    if (!activeSession) return;

    clearInterval(timerInterval);
    timerInterval = null;

    const endTime = Date.now();
    const duration = Math.floor((endTime - activeSession.startTime) / 1000);

    const ayahKeys = [...selectedSessionAyahs].sort((a, b) => {
        const first = parseKey(a);
        const second = parseKey(b);
        return first.chapterNum - second.chapterNum || first.verseNum - second.verseNum;
    });

    const surahRanges = buildSurahRanges(ayahKeys);

    const session = {
        startTime: activeSession.startTime,
        endTime,
        duration,
        pagesRead: sessionVisitedPages.size,
        pagesVisited: [...sessionVisitedPages].sort((a, b) => a - b),
        surahsCount: surahRanges.length,
        surahRanges,
        surahName: surahRanges.length === 1
            ? `${surahRanges[0].nameEn} - ${surahRanges[0].nameAr}`
            : surahRanges.length > 1
                ? `${surahRanges.length} Surahs`
                : "Quran Reading",
        ayahsRead: ayahKeys.length,
        ayahKeys
    };

    const sessions = getData(STORAGE.sessions, []);
    sessions.unshift(session);
    saveData(STORAGE.sessions, sessions);

    // Save visited pages for today
    const pagesStore = getData(STORAGE.pages, {});
    const today = getToday();
    if (!pagesStore[today]) pagesStore[today] = [];

    sessionVisitedPages.forEach(pageNum => {
        const pageKey = `p${pageNum}`;
        if (!pagesStore[today].includes(pageKey)) {
            pagesStore[today].push(pageKey);
        }
    });
    saveData(STORAGE.pages, pagesStore);

    // Mark completed surahs
    const completed = getData(STORAGE.completed, []);
    surahRanges.forEach(range => {
        const chapter = chapterByNum[range.chapterNum];
        if (chapter && range.count === chapter.verses && !completed.includes(chapter.num)) {
            completed.push(chapter.num);
        }
    });
    saveData(STORAGE.completed, completed);

    activeSession = null;
    sessionTimer.textContent = "00:00:00";
    sessionStatus.textContent = "Session saved";
    sessionDot.classList.remove("active");
    sessionVisitedPages.clear();

    resetAyahCounter();
    updateSessionButtons();
    updateWidgets();
    saveSessionToSql(session);
}

window.addEventListener("pagehide", () => {
    if (activeSession) finishReadingSession();
});

function updateTimer() {
    if (!activeSession) return;
    const seconds = Math.floor((Date.now() - activeSession.startTime) / 1000);
    sessionTimer.textContent = formatDuration(seconds);
}

/* =========================================
   GOAL, PROGRESS & RECENT SESSIONS
========================================= */

function getDailyPages() {
    const pagesStore = getData(STORAGE.pages, {});
    return (pagesStore[getToday()] || []).length;
}

function updateGoal() {
    const goal = getData(STORAGE.goal, 5);
    const read = getDailyPages();
    const percentage = Math.min((read / goal) * 100, 100);

    goalText.textContent = `${read} / ${goal} Pages`;
    goalProgress.style.width = `${percentage}%`;
    goalMessage.textContent = read >= goal
        ? "Congratulations! Daily goal completed."
        : `Keep going! ${goal - read} pages left.`;
}

editGoal.addEventListener("click", () => {
    const currentGoal = getData(STORAGE.goal, 5);
    const newGoal = prompt("Enter your new daily reading goal (pages):", currentGoal);
    if (newGoal === null) return;

    const value = Number(newGoal);
    if (!Number.isInteger(value) || value < 1 || value > 604) {
        alert("Please enter a valid goal between 1 and 604 pages.");
        return;
    }

    saveData(STORAGE.goal, value);
    saveGoalToSql(value);
    updateGoal();
});

function updateWidgets() {
    updateGoal();
    const sessions = getData(STORAGE.sessions, []);
    const pagesStore = getData(STORAGE.pages, {});
    const completed = getData(STORAGE.completed, []);

    const totalPagesCount = Object.values(pagesStore)
        .reduce((sum, dayPages) => sum + dayPages.length, 0);

    totalPages.textContent = totalPagesCount;
    completedSurahs.textContent = completed.length;

    const totalSeconds = sessions.reduce((sum, s) => sum + (Number(s.duration) || 0), 0);
    totalReadingTime.textContent = `${Math.floor(totalSeconds / 60)} min`;
    readingStreak.textContent = `${calculateStreak(pagesStore)} Days`;

    renderRecentSessions(sessions);
}

function calculateStreak(pagesStore) {
    const activeDays = new Set(Object.keys(pagesStore));
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (!activeDays.has(formatDate(today)) && !activeDays.has(formatDate(yesterday))) return 0;

    const date = new Date();
    if (!activeDays.has(formatDate(date))) date.setDate(date.getDate() - 1);

    let streak = 0;
    while (activeDays.has(formatDate(date))) {
        streak++;
        date.setDate(date.getDate() - 1);
    }
    return streak;
}

function formatDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatClock(timestamp) {
    return new Date(timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatDuration(totalSeconds) {
    const seconds = Math.max(0, Number(totalSeconds) || 0);
    const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const remainingSeconds = String(seconds % 60).padStart(2, "0");
    return `${hours}:${minutes}:${remainingSeconds}`;
}

function clearRecentSessions() {
    if (!confirm("Are you sure you want to delete all recent reading sessions?")) return;
    saveData(STORAGE.sessions, []);
    updateWidgets();
}

function renderRecentSessions(sessions) {
    recentSessions.innerHTML = "";
    const widgetHeading = recentSessions.closest(".widget-card")?.querySelector(".widget-heading");

    if (widgetHeading && !document.getElementById("clearSessionsBtn")) {
        const clearButton = document.createElement("button");
        clearButton.id = "clearSessionsBtn";
        clearButton.className = "clear-sessions-btn";
        clearButton.innerHTML = '<i class="fa-solid fa-trash"></i> Clear All';
        clearButton.title = "Delete all recent sessions";
        clearButton.addEventListener("click", clearRecentSessions);
        widgetHeading.appendChild(clearButton);
    }

    if (!sessions.length) {
        recentSessions.innerHTML = `<p class="empty-sessions">No reading sessions yet.</p>`;
        return;
    }

    sessions.slice(0, 8).forEach(session => {
        const item = document.createElement("div");
        item.className = "session";

        const startDate = new Date(session.startTime);
        const endTimeText = session.endTime ? ` – ${formatClock(session.endTime)}` : "";

        const title = document.createElement("strong");
        title.textContent = session.surahName || "Quran Reading";

        const dateText = document.createElement("span");
        dateText.textContent = `${startDate.toLocaleDateString()} · ${formatClock(session.startTime)}${endTimeText}`;

        const durationText = document.createElement("span");
        durationText.textContent = `Duration: ${formatDuration(session.duration)} · Pages: ${Number(session.pagesRead) || 0}`;

        item.append(title, dateText, durationText);

        if (Array.isArray(session.surahRanges) && session.surahRanges.length > 0) {
            const list = document.createElement("div");
            list.className = "session-ranges";

            session.surahRanges.forEach(range => {
                const row = document.createElement("div");
                row.className = "session-range-row";
                const ayahLabel = range.firstVerse === range.lastVerse
                    ? `Ayah ${range.firstVerse}`
                    : `Ayah ${range.firstVerse}–${range.lastVerse}`;
                const arPart = range.nameAr ? `${range.nameAr} · ` : "";
                row.textContent = `${arPart}${range.nameEn}: ${ayahLabel} (${range.count})`;
                list.appendChild(row);
            });

            item.appendChild(list);
        } else {
            const fallback = document.createElement("span");
            fallback.textContent = `Ayahs Read: ${Number(session.ayahsRead) || 0}`;
            item.appendChild(fallback);
        }

        recentSessions.appendChild(item);
    });
}

/* =========================================
   TOOLBAR & SIDEBAR
========================================= */

function initializeToolbar() {
    const layout = document.getElementById("quranLayout");
    const widgets = document.getElementById("widgets");
    const buttons = document.querySelectorAll(".tool-btn");
    const cards = document.querySelectorAll(".widget-card");
    if (!layout || !widgets || !buttons.length || !cards.length) return;

    cards.forEach(card => card.classList.remove("show"));
    buttons.forEach(button => {
        button.classList.remove("active");
        button.setAttribute("aria-pressed", "false");

        button.addEventListener("click", () => {
            const card = cards[Number(button.dataset.widget)];
            if (!card) return;
            const isOpen = card.classList.contains("show");
            card.classList.toggle("show", !isOpen);
            button.classList.toggle("active", !isOpen);
            button.setAttribute("aria-pressed", String(!isOpen));

            const anyOpen = Array.from(cards).some(item => item.classList.contains("show"));
            widgets.classList.toggle("has-open", anyOpen);
            layout.classList.toggle("has-open", anyOpen);
        });
    });
}

(function initializeSidebarToggle() {
    const root = document.documentElement;
    const toggle = document.getElementById("sidebarToggle");
    if (!toggle) return;

    const KEY = "zad_sidebar_collapsed";
    function apply(collapsed) {
        root.classList.toggle("sidebar-collapsed", collapsed);
        toggle.setAttribute("aria-expanded", String(!collapsed));
    }

    apply(getData(KEY, false) === true);
    requestAnimationFrame(() => root.classList.add("sidebar-ready"));

    function flip() {
        const collapsed = !root.classList.contains("sidebar-collapsed");
        apply(collapsed);
        saveData(KEY, collapsed);
    }

    toggle.addEventListener("click", flip);
    toggle.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            flip();
        }
    });
})();

// Sync daily reading goal from SQL Server on page load
loadGoalFromSql();

/* =========================================
   QURAN AUDIO (EVERYAYAH) + WORD-BY-WORD (QURANCDN) + TAFSIR (ALQURAN CLOUD)
========================================= */

const EVERYAYAH_RECITERS = [
    { id: "Alafasy_128kbps", name: "مشاري راشد العفاسي" },
    { id: "Husary_128kbps", name: "محمود خليل الحصري (مرتل)" },
    { id: "Husary_Muallim_128kbps", name: "محمود خليل الحصري (معلم)" },
    { id: "Minshawy_Murattal_128kbps", name: "محمد صديق المنشاوي (مرتل)" },
    { id: "Minshawy_Mujawwad_192kbps", name: "محمد صديق المنشاوي (مجود)" },
    { id: "Abdul_Basit_Murattal_192kbps", name: "عبد الباسط عبد الصمد (مرتل)" },
    { id: "mahmoud_ali_al_banna_32kbps", name: "محمود علي البنا" },
    { id: "Muhammad_Ayyoub_128kbps", name: "محمد أيوب" },
    { id: "Ali_Jaber_64kbps", name: "علي جابر" },
    { id: "Nasser_Alqatami_128kbps", name: "ناصر القطامي" },
    { id: "Yasser_Ad-Dussary_128kbps", name: "ياسر الدوسري" },
    { id: "Abdurrahmaan_As-Sudais_192kbps", name: "عبد الرحمن السديس" },
    { id: "Saood_ash-Shuraym_128kbps", name: "سعود الشريم" },
    { id: "MaherAlMuaiqly128kbps", name: "ماهر المعيقلي" },
    { id: "Hudhaify_128kbps", name: "علي الحذيفي" },
    { id: "Abu_Bakr_Ash-Shaatree_128kbps", name: "أبو بكر الشاطري" }
];

const audioEl = new Audio();
audioEl.preload = "auto";

const reciterSelect = document.getElementById("reciterSelect");
const audioStatusText = document.getElementById("audioStatusText");
const fromAyahSelect = document.getElementById("fromAyahSelect");
const toAyahSelect = document.getElementById("toAyahSelect");
const playRangeBtn = document.getElementById("playRangeBtn");
const playPageBtn = document.getElementById("playPageBtn");
const playFullSurahBtn = document.getElementById("playFullSurahBtn");
const audioPrevBtn = document.getElementById("audioPrevBtn");
const audioPlayPauseBtn = document.getElementById("audioPlayPauseBtn");
const audioPlayPauseIcon = document.getElementById("audioPlayPauseIcon");
const audioNextBtn = document.getElementById("audioNextBtn");
const audioStopBtn = document.getElementById("audioStopBtn");
const audioCurrentTime = document.getElementById("audioCurrentTime");
const audioSeekBar = document.getElementById("audioSeekBar");
const audioDuration = document.getElementById("audioDuration");
const audioSpeedSelect = document.getElementById("audioSpeedSelect");
const clickModePills = document.querySelectorAll(".click-mode-pill");

// Tafsir Modal DOM
const tafsirModal = document.getElementById("tafsirModal");
const closeTafsirBtn = document.getElementById("closeTafsirBtn");
const tafsirModalTitle = document.getElementById("tafsirModalTitle");
const tafsirEditionSelect = document.getElementById("tafsirEditionSelect");
const tafsirListenBtn = document.getElementById("tafsirListenBtn");
const tafsirAyahText = document.getElementById("tafsirAyahText");
const tafsirBodyText = document.getElementById("tafsirBodyText");

const tafsirCache = new Map(); // `${edition}:${ch}:${v}` -> text
let activeTafsirAyah = null;   // { ch, v }

let selectedReciter = String(getData(`zad_quran_${USER_KEY}reciter_v3`, "Alafasy_128kbps") || "Alafasy_128kbps");
let currentClickMode = "ayah"; // "ayah" | "word" | "tafsir" | "mark"
let audioQueue = [];           // [{ ch, v, w?, url, label }]
let audioQueueIndex = -1;
let audioPlayMode = "idle";    // "idle" | "single" | "word" | "queue"
let isSeekingAudio = false;

function pad3(num) {
    return String(num).padStart(3, "0");
}

function getEveryAyahUrl(reciterId, chapterNum, verseNum) {
    return `https://everyayah.com/data/${reciterId}/${pad3(chapterNum)}${pad3(verseNum)}.mp3`;
}

// Put clean local replacement MP3 files here (e.g. wwwroot/audio/wbw/018_002_008.mp3)
const WORD_AUDIO_OVERRIDES = {
    "018_002_008": "/audio/wbw/018_002_008.mp3" // سورة الكهف آية 2 - الْمُؤْمِنِينَ
};

function getWordAudioUrl(chapterNum, verseNum, wordNum) {
    const key = `${pad3(chapterNum)}_${pad3(verseNum)}_${pad3(wordNum)}`;
    if (WORD_AUDIO_OVERRIDES[key]) {
        return WORD_AUDIO_OVERRIDES[key];
    }
    return `https://audio.qurancdn.com/wbw/${key}.mp3`;
}

function formatAudioClock(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function setClickMode(mode) {
    currentClickMode = ["ayah", "word", "tafsir", "mark"].includes(mode) ? mode : "ayah";
    clickModePills.forEach(btn => {
        btn.classList.toggle("active", btn.dataset.clickMode === currentClickMode);
    });
    quranText.classList.toggle("mode-word", currentClickMode === "word");

    if (audioStatusText && audioPlayMode === "idle") {
        const hints = {
            ayah: "Ayah mode — click any ayah to listen",
            word: "Word mode — click any single word to hear its pronunciation",
            tafsir: "Tafsir mode — click any ayah to read its explanation",
            mark: "Mark mode — click ayahs to mark them read"
        };
        audioStatusText.textContent = hints[currentClickMode];
    }
}

clickModePills.forEach(btn => {
    btn.addEventListener("click", () => setClickMode(btn.dataset.clickMode));
});

function highlightSelectedSurahBanner() {
    document.querySelectorAll(".surah-banner.selected-surah")
        .forEach(el => el.classList.remove("selected-surah"));
    if (!currentChapterNum) return;
    const banner = quranText.querySelector(`.surah-banner[data-banner-ch="${currentChapterNum}"]`);
    if (banner) banner.classList.add("selected-surah");
}

function getPageAyahEntries(pageIndex) {
    const page = pages[pageIndex];
    if (!page) return [];

    const seen = new Set();
    const list = [];

    page.blocks.forEach(b => {
        if (b.t !== "seg") return;
        const key = `${b.ch}:${b.v}`;
        if (seen.has(key)) return;
        seen.add(key);
        list.push({ ch: b.ch, v: b.v });
    });

    return list;
}

function getFirstVisibleAyahForChapter(chapterNum) {
    if (currentPageIndex === null) return 1;
    const entries = getPageAyahEntries(currentPageIndex).filter(e => e.ch === chapterNum);
    return entries.length ? entries[0].v : 1;
}

function populateAyahRangeSelectors(customFrom = null) {
    if (!fromAyahSelect || !toAyahSelect) return;

    if (!currentChapterNum || !chapterByNum[currentChapterNum]) {
        fromAyahSelect.innerHTML = '<option value="">-</option>';
        toAyahSelect.innerHTML = '<option value="">-</option>';
        fromAyahSelect.disabled = true;
        toAyahSelect.disabled = true;
        return;
    }

    const totalVerses = getChapterVerses(currentChapterNum).length || chapterByNum[currentChapterNum].verses || 0;
    if (!totalVerses) {
        fromAyahSelect.disabled = true;
        toAyahSelect.disabled = true;
        return;
    }

    const defaultFrom = customFrom && customFrom >= 1 && customFrom <= totalVerses
        ? customFrom
        : getFirstVisibleAyahForChapter(currentChapterNum);

    fromAyahSelect.innerHTML = "";
    toAyahSelect.innerHTML = "";

    for (let v = 1; v <= totalVerses; v++) {
        const optFrom = document.createElement("option");
        optFrom.value = v;
        optFrom.textContent = v;
        fromAyahSelect.appendChild(optFrom);

        const optTo = document.createElement("option");
        optTo.value = v;
        optTo.textContent = v;
        toAyahSelect.appendChild(optTo);
    }

    fromAyahSelect.value = String(defaultFrom);
    toAyahSelect.value = String(totalVerses);
    fromAyahSelect.disabled = false;
    toAyahSelect.disabled = false;
}

function findPageIndexForAyah(chapterNum, verseNum) {
    if (!Array.isArray(pages)) return -1;
    return pages.findIndex(p =>
        p.blocks.some(b => b.t === "seg" && b.ch === chapterNum && b.v === verseNum)
    );
}

function clearPlayingHighlight() {
    document.querySelectorAll(".ayah.playing, .ayah-word.word-playing")
        .forEach(el => {
            el.classList.remove("playing");
            el.classList.remove("word-playing");
        });
}

function applyPlayingHighlight() {
    clearPlayingHighlight();
    if (audioQueueIndex < 0 || !audioQueue[audioQueueIndex]) return;

    const item = audioQueue[audioQueueIndex];
    if (audioPlayMode === "word" && item.w) {
        const wordEl = quranText.querySelector(`.ayah-word[data-ch="${item.ch}"][data-v="${item.v}"][data-w="${item.w}"]`);
        if (wordEl) {
            wordEl.classList.add("word-playing");
        }
        return;
    }

    const matches = quranText.querySelectorAll(`.ayah[data-key="${item.ch}:${item.v}"]`);
    matches.forEach(el => el.classList.add("playing"));
    if (matches[0]) {
        matches[0].scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

function updateAudioControlsState() {
    const hasSurahOpen = currentChapterNum !== null && Boolean(chapterByNum[currentChapterNum]);
    const hasTrack = audioQueueIndex >= 0 && audioQueueIndex < audioQueue.length;

    if (playRangeBtn) playRangeBtn.disabled = !hasSurahOpen;
    if (playPageBtn) playPageBtn.disabled = currentPageIndex === null;
    if (playFullSurahBtn) playFullSurahBtn.disabled = !hasSurahOpen;
    if (audioPlayPauseBtn) audioPlayPauseBtn.disabled = !hasTrack && !hasSurahOpen;
    if (audioStopBtn) audioStopBtn.disabled = !hasTrack;
    if (audioPrevBtn) audioPrevBtn.disabled = !hasTrack || audioQueueIndex <= 0;
    if (audioNextBtn) audioNextBtn.disabled = !hasTrack || audioQueueIndex >= audioQueue.length - 1;
    if (audioSeekBar) audioSeekBar.disabled = !hasTrack;

    if (audioPlayPauseIcon) {
        audioPlayPauseIcon.className = (!audioEl.paused && hasTrack)
            ? "fa-solid fa-pause"
            : "fa-solid fa-play";
    }
}

function loadReciters() {
    if (!reciterSelect) return;
    reciterSelect.innerHTML = "";

    EVERYAYAH_RECITERS.forEach(r => {
        const opt = document.createElement("option");
        opt.value = r.id;
        opt.textContent = r.name;
        reciterSelect.appendChild(opt);
    });

    const exists = EVERYAYAH_RECITERS.some(r => r.id === selectedReciter);
    selectedReciter = exists ? selectedReciter : EVERYAYAH_RECITERS[0].id;
    reciterSelect.value = selectedReciter;
    updateAudioControlsState();
}

function playQueueIndex(index) {
    if (index < 0 || index >= audioQueue.length) {
        stopAudio();
        return;
    }

    audioQueueIndex = index;
    const item = audioQueue[index];
    const chInfo = chapterByNum[item.ch];

    const targetPage = findPageIndexForAyah(item.ch, item.v);
    if (targetPage !== -1 && targetPage !== currentPageIndex) {
        displayPage(targetPage, item.ch);
    } else if (item.ch !== currentChapterNum && chInfo) {
        currentChapterNum = item.ch;
        surahSelect.value = item.ch;
        surahName.textContent = `${chInfo.en} - ${chInfo.ar}`;
        prevSurah.disabled = currentChapterNum === 1;
        nextSurah.disabled = currentChapterNum === chapters.length;
        highlightSelectedSurahBanner();
    }

    const chName = chInfo ? `${chInfo.en} - ${chInfo.ar}` : `Surah ${item.ch}`;
    if (audioStatusText) {
        audioStatusText.textContent = `${chName} · ${item.label}`;
    }

    audioEl.src = item.url;
    audioEl.playbackRate = Number(audioSpeedSelect?.value || 1);
    audioEl.play().catch(err => {
        console.error("Audio playback error:", err);
        if (audioStatusText) {
            audioStatusText.textContent = `Could not play ${item.label} — check internet`;
        }
    });

    applyPlayingHighlight();
    updateAudioControlsState();
}

function playSingleWord(chapterNum, verseNum, wordNum, wordEl) {
    if (!chapterNum || !verseNum || !wordNum) return;
    const wordText = wordEl ? wordEl.textContent.trim() : `Word ${wordNum}`;
    audioPlayMode = "word";
    audioQueue = [{
        ch: chapterNum,
        v: verseNum,
        w: wordNum,
        url: getWordAudioUrl(chapterNum, verseNum, wordNum),
        label: `Ayah ${verseNum} · "${wordText}"`
    }];
    playQueueIndex(0);
}

function playSingleAyah(chapterNum, verseNum) {
    if (!chapterNum || !verseNum) return;
    audioPlayMode = "single";
    audioQueue = [{
        ch: chapterNum,
        v: verseNum,
        url: getEveryAyahUrl(selectedReciter, chapterNum, verseNum),
        label: `Ayah ${verseNum}`
    }];
    playQueueIndex(0);
}

// Add reciter IDs here if a reciter ALREADY includes Basmalah inside SSS001.mp3
const RECITERS_WITH_BASMALA_IN_AYAH1 = new Set([]);

function shouldPrependBasmala(chapterNum, verseNum) {
    return (
        verseNum === 1 &&
        chapterNum !== 1 &&
        chapterNum !== 9 &&
        !RECITERS_WITH_BASMALA_IN_AYAH1.has(selectedReciter)
    );
}

function makeBasmalaItem(chapterNum) {
    return {
        ch: chapterNum,
        v: 1,
        isBasmala: true,
        url: getEveryAyahUrl(selectedReciter, 1, 1),
        label: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
    };
}

function playAyahRange(chapterNum, fromVerse, toVerse) {
    const verses = getChapterVerses(chapterNum);
    if (!verses.length) return;

    const total = verses.length;
    const start = Math.max(1, Math.min(Number(fromVerse) || 1, total));
    const end = Math.max(start, Math.min(Number(toVerse) || total, total));

    audioPlayMode = "queue";
    const queue = [];

    if (shouldPrependBasmala(chapterNum, start)) {
        queue.push(makeBasmalaItem(chapterNum));
    }

    verses
        .filter(v => v.num >= start && v.num <= end)
        .forEach(v => {
            queue.push({
                ch: chapterNum,
                v: v.num,
                url: getEveryAyahUrl(selectedReciter, chapterNum, v.num),
                label: `Ayah ${v.num} (Range ${start}–${end})`
            });
        });

    audioQueue = queue;
    if (audioQueue.length) playQueueIndex(0);
}

function playCurrentPage() {
    if (currentPageIndex === null) return;
    const entries = getPageAyahEntries(currentPageIndex);
    if (!entries.length) return;

    const pageLabel = pages[currentPageIndex]?.dbPageNum || (currentPageIndex + 1);
    audioPlayMode = "queue";
    const queue = [];

    entries.forEach((e, i) => {
        if (shouldPrependBasmala(e.ch, e.v)) {
            queue.push(makeBasmalaItem(e.ch));
        }
        queue.push({
            ch: e.ch,
            v: e.v,
            url: getEveryAyahUrl(selectedReciter, e.ch, e.v),
            label: `Ayah ${e.v} (Page ${pageLabel} · ${i + 1}/${entries.length})`
        });
    });

    audioQueue = queue;
    playQueueIndex(0);
}

function playFullSurah(chapterNum) {
    const verses = getChapterVerses(chapterNum);
    if (!verses.length) return;

    audioPlayMode = "queue";
    const queue = [];

    if (shouldPrependBasmala(chapterNum, 1)) {
        queue.push(makeBasmalaItem(chapterNum));
    }

    verses.forEach(v => {
        queue.push({
            ch: chapterNum,
            v: v.num,
            url: getEveryAyahUrl(selectedReciter, chapterNum, v.num),
            label: `Ayah ${v.num} / ${verses.length}`
        });
    });

    audioQueue = queue;
    playQueueIndex(0);
}

function stopAudio() {
    audioEl.pause();
    audioEl.currentTime = 0;
    audioPlayMode = "idle";
    audioQueue = [];
    audioQueueIndex = -1;
    clearPlayingHighlight();

    if (audioSeekBar) audioSeekBar.value = 0;
    if (audioCurrentTime) audioCurrentTime.textContent = "00:00";
    if (audioDuration) audioDuration.textContent = "00:00";
    updateAudioControlsState();
}

// Audio element events
audioEl.addEventListener("ended", () => {
    if (audioPlayMode === "queue" && audioQueueIndex + 1 < audioQueue.length) {
        playQueueIndex(audioQueueIndex + 1);
    } else {
        stopAudio();
    }
});

audioEl.addEventListener("error", () => {
    const failed = audioQueue[audioQueueIndex];
    if (!failed) return;
    // Fallback to remote CDN once if a local override MP3 has not been added yet
    if (audioPlayMode === "word" && failed.w && !failed.triedCdn && String(failed.url).startsWith("/audio/wbw/")) {
        failed.triedCdn = true;
        const key = `${pad3(failed.ch)}_${pad3(failed.v)}_${pad3(failed.w)}`;
        failed.url = `https://audio.qurancdn.com/wbw/${key}.mp3`;
        audioEl.src = failed.url;
        audioEl.play().catch(() => { });
        return;
    }
    if (audioStatusText) {
        audioStatusText.textContent = audioPlayMode === "word"
            ? `Word audio unavailable for ${failed.ch}:${failed.v} (#${failed.w})`
            : `Audio unavailable for ${failed.ch}:${failed.v}`;
    }
    updateAudioControlsState();
});

audioEl.addEventListener("timeupdate", () => {
    if (isSeekingAudio) return;
    if (audioCurrentTime) audioCurrentTime.textContent = formatAudioClock(audioEl.currentTime);
    if (audioSeekBar && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        audioSeekBar.value = (audioEl.currentTime / audioEl.duration) * 100;
    }
});

audioEl.addEventListener("loadedmetadata", () => {
    if (audioDuration) audioDuration.textContent = formatAudioClock(audioEl.duration);
});

audioEl.addEventListener("play", updateAudioControlsState);
audioEl.addEventListener("pause", updateAudioControlsState);

// TAFSIR MODAL LOGIC (AlQuran Cloud — free, keyless)
async function fetchAndRenderTafsir(chapterNum, verseNum, edition) {
    if (!tafsirBodyText) return;
    const cacheKey = `${edition}:${chapterNum}:${verseNum}`;

    if (tafsirCache.has(cacheKey)) {
        tafsirBodyText.textContent = tafsirCache.get(cacheKey);
        return;
    }

    tafsirBodyText.textContent = "جاري تحميل التفسير...";
    try {
        const res = await fetch(`https://api.alquran.cloud/v1/ayah/${chapterNum}:${verseNum}/${encodeURIComponent(edition)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const text = json?.data?.text;
        if (!text) throw new Error("No tafsir text found.");
        tafsirCache.set(cacheKey, text);
        tafsirBodyText.textContent = text;
    } catch (err) {
        console.error("Tafsir error:", err);
        tafsirBodyText.textContent = "تعذّر تحميل التفسير حاليًا، تأكد من اتصال الإنترنت وحاول مرة أخرى.";
    }
}

function openTafsirModal(chapterNum, verseNum) {
    if (!tafsirModal) return;
    activeTafsirAyah = { ch: chapterNum, v: verseNum };

    const chInfo = chapterByNum[chapterNum];
    if (tafsirModalTitle) {
        tafsirModalTitle.textContent = chInfo
            ? `سورة ${chInfo.ar} — الآية ${toArabicDigits(verseNum)}`
            : `الآية ${toArabicDigits(verseNum)}`;
    }
    if (tafsirAyahText) {
        tafsirAyahText.textContent = getVerseText(chapterNum, verseNum);
    }

    tafsirModal.classList.add("show");
    tafsirModal.setAttribute("aria-hidden", "false");

    const edition = tafsirEditionSelect?.value || "ar.muyassar";
    fetchAndRenderTafsir(chapterNum, verseNum, edition);
}

function closeTafsirModal() {
    if (!tafsirModal) return;
    tafsirModal.classList.remove("show");
    tafsirModal.setAttribute("aria-hidden", "true");
}

if (closeTafsirBtn) closeTafsirBtn.addEventListener("click", closeTafsirModal);
if (tafsirModal) {
    tafsirModal.addEventListener("click", e => {
        if (e.target === tafsirModal) closeTafsirModal();
    });
}
document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeTafsirModal();
});
if (tafsirEditionSelect) {
    tafsirEditionSelect.addEventListener("change", () => {
        if (activeTafsirAyah) {
            fetchAndRenderTafsir(activeTafsirAyah.ch, activeTafsirAyah.v, tafsirEditionSelect.value);
        }
    });
}
if (tafsirListenBtn) {
    tafsirListenBtn.addEventListener("click", () => {
        if (activeTafsirAyah) playSingleAyah(activeTafsirAyah.ch, activeTafsirAyah.v);
    });
}

// Control listeners
if (reciterSelect) {
    reciterSelect.addEventListener("change", () => {
        selectedReciter = reciterSelect.value || EVERYAYAH_RECITERS[0].id;
        saveData(`zad_quran_${USER_KEY}reciter_v3`, selectedReciter);

        if (audioQueueIndex >= 0 && audioQueue[audioQueueIndex] && audioPlayMode !== "word") {
            audioQueue = audioQueue.map(item => ({
                ...item,
                url: item.isBasmala
                    ? getEveryAyahUrl(selectedReciter, 1, 1)
                    : getEveryAyahUrl(selectedReciter, item.ch, item.v)
            }));
            playQueueIndex(audioQueueIndex);
        }
        updateAudioControlsState();
    });
}

if (fromAyahSelect) {
    fromAyahSelect.addEventListener("change", () => {
        const fromV = Number(fromAyahSelect.value) || 1;
        const toV = Number(toAyahSelect?.value) || fromV;
        if (toAyahSelect && toV < fromV) toAyahSelect.value = String(fromV);
    });
}

if (toAyahSelect) {
    toAyahSelect.addEventListener("change", () => {
        const fromV = Number(fromAyahSelect?.value) || 1;
        const toV = Number(toAyahSelect.value) || fromV;
        if (fromAyahSelect && toV < fromV) fromAyahSelect.value = String(toV);
    });
}

if (playRangeBtn) {
    playRangeBtn.addEventListener("click", () => {
        if (!currentChapterNum) return;
        const fromV = Number(fromAyahSelect?.value) || 1;
        const toV = Number(toAyahSelect?.value) || getChapterVerses(currentChapterNum).length;
        playAyahRange(currentChapterNum, fromV, toV);
    });
}

if (playPageBtn) playPageBtn.addEventListener("click", playCurrentPage);
if (playFullSurahBtn) {
    playFullSurahBtn.addEventListener("click", () => {
        if (currentChapterNum) playFullSurah(currentChapterNum);
    });
}

if (audioPlayPauseBtn) {
    audioPlayPauseBtn.addEventListener("click", () => {
        if (audioQueueIndex < 0) {
            if (currentChapterNum) {
                const fromV = Number(fromAyahSelect?.value) || getFirstVisibleAyahForChapter(currentChapterNum);
                const toV = Number(toAyahSelect?.value) || getChapterVerses(currentChapterNum).length;
                playAyahRange(currentChapterNum, fromV, toV);
            }
            return;
        }
        if (audioEl.paused) {
            audioEl.play().catch(() => { });
        } else {
            audioEl.pause();
        }
    });
}

if (audioPrevBtn) {
    audioPrevBtn.addEventListener("click", () => {
        if (audioQueueIndex > 0) playQueueIndex(audioQueueIndex - 1);
    });
}

if (audioNextBtn) {
    audioNextBtn.addEventListener("click", () => {
        if (audioQueueIndex + 1 < audioQueue.length) playQueueIndex(audioQueueIndex + 1);
    });
}

if (audioStopBtn) audioStopBtn.addEventListener("click", stopAudio);

if (audioSeekBar) {
    audioSeekBar.addEventListener("input", () => { isSeekingAudio = true; });
    audioSeekBar.addEventListener("change", () => {
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
            audioEl.currentTime = (Number(audioSeekBar.value) / 100) * audioEl.duration;
        }
        isSeekingAudio = false;
    });
}

if (audioSpeedSelect) {
    audioSpeedSelect.addEventListener("change", () => {
        audioEl.playbackRate = Number(audioSpeedSelect.value || 1);
    });
}

loadReciters();
loadMushafMeta();
setClickMode("ayah");
updateAudioControlsState();