/* ==========================================
   ZAD MUSLIM - ADHKAR (DATABASE DRIVEN)
   Reads live from:
     GET /Adhkar?handler=Categories
     GET /Adhkar?handler=Adhkar
========================================== */

const API_CATEGORIES = "/Adhkar?handler=Categories";
const API_ADHKAR = "/Adhkar?handler=Adhkar";
const API_FAVORITES = "/Adhkar?handler=Favorites";
const API_TOGGLE_FAV = "/Adhkar?handler=ToggleFavorite";

const CATEGORY_ICONS = {
    "أذكار الصباح": "☀",
    "أذكار المساء": "☾",
    "أذكار بعد الصلاة": "۞",
    "أذكار قبل النوم": "✦",
    "أذكار عند دخول المسجد": "۩",
    "دعاء عند الخروج من المنزل": "⌂",
    "دعاء عند الخروج من المسجد": "✧",
    "دعاء عند شراء ثوب جديد": "◈",
    "دعاء ركوب السيارة": "➜"
};

/* ==========================================
   ELEMENTS
========================================== */

const mainContent = document.getElementById("mainContent");
const adhkarLayout = document.getElementById("adhkarLayout");
const favoritesToggle = document.getElementById("favoritesToggle");
const closeFavorites = document.getElementById("closeFavorites");
const favoritesPanel = document.getElementById("favoritesPanel");
const favoritesList = document.getElementById("favoritesList");

/* ==========================================
   STATE
========================================== */

let categories = [];
let allAdhkar = [];
let currentCategory = null;
let currentDhikr = null;
let tasbeehCount = 0;
let beadOffset = 0;
let favorites = [];
const pendingFavRequests = new Set();

/* ==========================================
   HELPERS
========================================== */

function escapeHTML(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getCategoryIcon(name) {
    return CATEGORY_ICONS[name] || "۞";
}

function repeatLabel(count) {
    if (!count || count <= 1) return "مرة واحدة (بدون تكرار)";
    if (count === 2) return "مرتان";
    if (count >= 3 && count <= 10) return `${count} مرات`;
    return `${count} مرة`;
}



function findDhikr(id) {
    const numId = Number(id);
    return allAdhkar.find(d => d.id === numId) || null;
}

/* ==========================================
   FETCH DATA FROM DATABASE
========================================== */

async function loadFromDatabase() {
    mainContent.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <h3>جاري تحميل الأذكار من قاعدة البيانات...</h3>
        </div>
    `;

    try {
        const [catRes, adhkarRes, favRes] = await Promise.all([
            fetch(API_CATEGORIES),
            fetch(API_ADHKAR),
            fetch(API_FAVORITES)
        ]);

        if (!catRes.ok || !adhkarRes.ok) {
            throw new Error("Server returned an error while loading Adhkar.");
        }

        categories = await catRes.json();
        allAdhkar = await adhkarRes.json();

        if (favRes.ok) {
            const favIds = await favRes.json();
            const validIds = new Set(allAdhkar.map(d => d.id));
            favorites = Array.isArray(favIds)
                ? [...new Set(favIds.map(Number))].filter(id => validIds.has(id))
                : [];
        } else {
            favorites = [];
        }

        renderCategories();
    } catch (err) {
        console.error(err);
        mainContent.innerHTML = `
            <div class="loading-state">
                <h3>تعذر تحميل الأذكار من قاعدة البيانات</h3>
                <p>تأكد من تشغيل سكريبت SQL ووجود ملف <code>Adhkar.cshtml.cs</code> ثم أعد المحاولة.</p>
                <button class="back-btn" id="retryLoadBtn" type="button">إعادة المحاولة</button>
            </div>
        `;
    }
}

/* ==========================================
   RENDER CATEGORIES (OUTER VIEW)
========================================== */

function renderCategories() {
    currentCategory = null;
    currentDhikr = null;

    if (!categories.length) {
        mainContent.innerHTML = `
            <div class="loading-state">
                <h3>لا توجد تصنيفات في قاعدة البيانات</h3>
                <p>شغّل ملف <code>Adhkar_Seed.sql</code> لإضافة التصنيفات والأذكار.</p>
            </div>
        `;
        renderFavorites();
        return;
    }

    mainContent.innerHTML = `
        <div class="section-heading">
            <div class="section-heading-main">
                <span class="section-icon">۞</span>
                <div>
                    <h2>تصنيفات الأذكار والأدعية</h2>
                    <p>اختر التصنيف لعرض الأذكار والبدء في التسبيح</p>
                </div>
            </div>
        </div>

        <div class="category-grid">
            ${categories.map(cat => `
                <div class="category-card"
                     data-category="${cat.id}"
                     role="button"
                     tabindex="0">
                    <div class="category-icon">${getCategoryIcon(cat.name)}</div>
                    <div class="category-info">
                        <h3>${escapeHTML(cat.name)}</h3>
                        <p>${escapeHTML(cat.description)}</p>
                    </div>
                    <span class="category-count">${cat.count} ${cat.count === 1 ? "ذكر" : "أذكار"}</span>
                    <span class="category-arrow">‹</span>
                </div>
            `).join("")}
        </div>
    `;

    renderFavorites();
}

/* ==========================================
   RENDER DHIKR LIST (INSIDE CATEGORY)
========================================== */

function renderDhikrList(categoryId) {
    const numCatId = Number(categoryId);
    const cat = categories.find(c => c.id === numCatId);
    if (!cat) return;

    currentCategory = cat;
    currentDhikr = null;

    const items = allAdhkar.filter(d => d.categoryId === numCatId);

    mainContent.innerHTML = `
        <button class="back-btn" id="backToCategories" type="button">
            → الرجوع إلى التصنيفات
        </button>

        <div class="section-heading">
            <div class="section-heading-main">
                <span class="section-icon">${getCategoryIcon(cat.name)}</span>
                <div>
                    <h2>${escapeHTML(cat.name)}</h2>
                    <p>${escapeHTML(cat.description)}</p>
                </div>
            </div>
            <span class="category-count">${items.length} ${items.length === 1 ? "ذكر" : "أذكار"}</span>
        </div>

        <div class="dhikr-list">
            ${items.map(d => {
        const isFav = favorites.includes(d.id);
        const hasRepeat = d.repeatCount > 1;
        return `
                    <div class="dhikr-card">
                        <div class="dhikr-card-top">
                            <div class="dhikr-badges">
                                <span class="badge badge-category">${escapeHTML(d.categoryName)}</span>
                                <span class="badge badge-repeat ${hasRepeat ? "" : "no-repeat"}">
                                    التكرار: ${escapeHTML(repeatLabel(d.repeatCount))}
                                </span>
                            </div>

                            <button class="favorite-action ${isFav ? "is-favorite" : ""}"
                                    data-favorite="${d.id}"
                                    type="button">
                                ${isFav ? "♥ في المفضلة" : "♡ إضافة للمفضلة"}
                            </button>
                        </div>

                        <p class="dhikr-preview">${escapeHTML(d.text)}</p>

                        ${d.source ? `<p class="dhikr-source-line">المصدر: ${escapeHTML(d.source)}</p>` : ""}

                        <button class="open-dhikr" data-open="${d.id}" type="button">
                            قراءة الذكر والسبحة ۞
                        </button>
                    </div>
                `;
    }).join("")}
        </div>
    `;

    renderFavorites();
}

/* ==========================================
   BUILD SEMICIRCULAR SVG TASBEEH BEADS
========================================== */

const BEAD_COUNT = 13;
const ARC_CX = 240;
const ARC_CY = 195;
const ARC_R = 152;

function getArcPoint(index) {
    // Spread 13 beads cleanly across 180° -> 0° (top semicircle)
    const startDeg = 178;
    const endDeg = 2;
    const step = (startDeg - endDeg) / (BEAD_COUNT - 1);
    const rad = ((startDeg - index * step) * Math.PI) / 180;
    return {
        x: ARC_CX + ARC_R * Math.cos(rad),
        y: ARC_CY - ARC_R * Math.sin(rad)
    };
}

function buildTasbeehSvg() {
    const activeIndex = beadOffset % BEAD_COUNT;

    const beadsMarkup = Array.from({ length: BEAD_COUNT }, (_, i) => {
        const pt = getArcPoint(i);
        const isActive = i === activeIndex && tasbeehCount > 0;
        const fillId = isActive ? "beadGold" : "beadEmerald";
        const radius = isActive ? 19 : 16;

        return `
            <g class="tasbeeh-bead ${isActive ? "active-bead" : ""}"
               data-bead="${i}"
               role="button"
               tabindex="0"
               aria-label="تسبيح">
                <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${radius}" fill="url(#${fillId})" stroke="${isActive ? "#fff0be" : "#b99b60"}" stroke-width="${isActive ? 2.2 : 1.3}" />
                <ellipse cx="${(pt.x - radius * 0.32).toFixed(1)}" cy="${(pt.y - radius * 0.34).toFixed(1)}" rx="${(radius * 0.28).toFixed(1)}" ry="${(radius * 0.16).toFixed(1)}" fill="rgba(255,255,255,0.45)" transform="rotate(-30 ${(pt.x - radius * 0.32).toFixed(1)} ${(pt.y - radius * 0.34).toFixed(1)})" />
            </g>
        `;
    }).join("");

    return `
        <svg class="tasbeeh-svg" viewBox="0 0 480 220" aria-hidden="false">
            <defs>
                <radialGradient id="beadEmerald" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stop-color="#43a67b" />
                    <stop offset="55%" stop-color="#1c5d42" />
                    <stop offset="100%" stop-color="#0b281c" />
                </radialGradient>
                <radialGradient id="beadGold" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stop-color="#fff0b5" />
                    <stop offset="55%" stop-color="#d4af57" />
                    <stop offset="100%" stop-color="#7d5b18" />
                </radialGradient>
            </defs>

            <!-- Golden string connecting beads -->
            <path d="M ${ARC_CX - ARC_R} ${ARC_CY} A ${ARC_R} ${ARC_R} 0 0 1 ${ARC_CX + ARC_R} ${ARC_CY}"
                  fill="none"
                  stroke="rgba(212, 175, 112, 0.55)"
                  stroke-width="3"
                  stroke-dasharray="4 3" />

            ${beadsMarkup}
        </svg>
    `;
}

/* ==========================================
   RENDER DHIKR DETAILS (MATCHING USER SKETCH)
========================================== */

function renderDhikrDetails(dhikrId) {
    const dhikr = findDhikr(dhikrId);
    if (!dhikr) return;

    currentDhikr = dhikr;
    currentCategory = categories.find(c => c.id === dhikr.categoryId) || null;
    tasbeehCount = 0;
    beadOffset = 0;

    const isFav = favorites.includes(dhikr.id);
    const hasRepeat = dhikr.repeatCount > 1;

    mainContent.innerHTML = `
        <button class="back-btn" id="backToList" type="button">
            → الرجوع إلى ${escapeHTML(dhikr.categoryName)}
        </button>

        <div class="details-card">
            <div class="details-top-meta">
                <div class="dhikr-badges">
                    <span class="badge badge-category">التصنيف: ${escapeHTML(dhikr.categoryName)}</span>
                    <span class="badge badge-repeat ${hasRepeat ? "" : "no-repeat"}">
                        ${hasRepeat ? `التكرار: ${escapeHTML(repeatLabel(dhikr.repeatCount))}` : "بدون تكرار (مرة واحدة)"}
                    </span>
                </div>

                <button class="favorite-action details-favorite ${isFav ? "is-favorite" : ""}"
                        data-favorite="${dhikr.id}"
                        type="button">
                    ${isFav ? "♥ إزالة من المفضلة" : "♡ إضافة للمفضلة"}
                </button>
            </div>

            <p class="arabic-text">${escapeHTML(dhikr.text)}</p>

            ${dhikr.source ? `<p class="dhikr-source">المصدر: ${escapeHTML(dhikr.source)}</p>` : ""}
        </div>

        <div class="tasbeeh-arc-section">
            <p class="tasbeeh-hint">اضغط على أي خرزة أو على العداد للتسبيح</p>

            <div class="tasbeeh-arc-wrap" id="tasbeehArcWrap">
                ${buildTasbeehSvg()}
                <button class="tasbeeh-center-btn" id="tasbeehButton" type="button" aria-label="اضغط للتسبيح">
                    <span class="tasbeeh-current-num" id="tasbeehCount">0</span>
                    <span class="tasbeeh-target-num">من ${dhikr.repeatCount}</span>
                </button>
            </div>

            <div class="tasbeeh-done-msg" id="tasbeehDoneMsg"></div>

            <div class="tasbeeh-controls-row">
                <button class="reset-button" id="resetTasbeeh" type="button">
                    إعادة العداد
                </button>
            </div>
        </div>
    `;

    renderFavorites();
}

/* ==========================================
   TASBEEH INTERACTION
========================================== */

function stepTasbeeh() {
    if (!currentDhikr) return;

    tasbeehCount += 1;
    beadOffset += 1;

    const wrap = document.getElementById("tasbeehArcWrap");
    if (wrap) {
        const oldSvg = wrap.querySelector(".tasbeeh-svg");
        if (oldSvg) {
            oldSvg.outerHTML = buildTasbeehSvg();
        }
        const activeBead = wrap.querySelector(".tasbeeh-bead.active-bead");
        if (activeBead) {
            activeBead.classList.add("pop");
        }
    }

    const counter = document.getElementById("tasbeehCount");
    const centerBtn = document.getElementById("tasbeehButton");
    const doneMsg = document.getElementById("tasbeehDoneMsg");

    if (counter) counter.textContent = String(tasbeehCount);

    const reachedTarget = tasbeehCount >= currentDhikr.repeatCount;
    if (centerBtn) centerBtn.classList.toggle("completed", reachedTarget);
    if (doneMsg) {
        doneMsg.textContent = reachedTarget
            ? "ما شاء الله! أتممت عدد التسبيح لهذا الذكر."
            : "";
    }
}

function resetTasbeeh() {
    tasbeehCount = 0;
    beadOffset = 0;

    const wrap = document.getElementById("tasbeehArcWrap");
    if (wrap) {
        const oldSvg = wrap.querySelector(".tasbeeh-svg");
        if (oldSvg) {
            oldSvg.outerHTML = buildTasbeehSvg();
        }
    }

    const counter = document.getElementById("tasbeehCount");
    const centerBtn = document.getElementById("tasbeehButton");
    const doneMsg = document.getElementById("tasbeehDoneMsg");

    if (counter) counter.textContent = "0";
    if (centerBtn) centerBtn.classList.remove("completed");
    if (doneMsg) doneMsg.textContent = "";
}

/* ==========================================
   FAVORITES
========================================== */

function updateFavoriteButtons() {
    mainContent.querySelectorAll("[data-favorite]").forEach(button => {
        const id = Number(button.dataset.favorite);
        const isFav = favorites.includes(id);
        button.classList.toggle("is-favorite", isFav);

        if (button.classList.contains("details-favorite")) {
            button.textContent = isFav ? "♥ إزالة من المفضلة" : "♡ إضافة للمفضلة";
        } else {
            button.textContent = isFav ? "♥ في المفضلة" : "♡ إضافة للمفضلة";
        }
    });
}

async function toggleFavorite(id) {
    const numId = Number(id);
    if (!findDhikr(numId) || pendingFavRequests.has(numId)) return;

    pendingFavRequests.add(numId);
    try {
        const res = await fetch(`${API_TOGGLE_FAV}&dhikrId=${encodeURIComponent(numId)}`, {
            method: "POST"
        });

        if (!res.ok) {
            throw new Error("Failed to update favorite in database.");
        }

        const data = await res.json();
        if (data.isFavorite) {
            if (!favorites.includes(numId)) favorites.push(numId);
        } else {
            favorites = favorites.filter(x => x !== numId);
        }

        updateFavoriteButtons();
        renderFavorites();
    } catch (err) {
        console.error(err);
        alert("تعذر تحديث المفضلة في قاعدة البيانات، تأكد من تسجيل الدخول وحاول مرة أخرى.");
    } finally {
        pendingFavRequests.delete(numId);
    }
}

function renderFavorites() {
    if (!favoritesList) return;

    if (!favorites.length) {
        favoritesList.innerHTML = `
            <div class="empty-favorites">
                <span>♡</span>
                <h3>لا توجد أذكار مفضلة</h3>
                <p>أضف أذكارك المفضلة لتجدها هنا بسرعة.</p>
            </div>
        `;
        return;
    }

    favoritesList.innerHTML = favorites.map(id => {
        const dhikr = findDhikr(id);
        if (!dhikr) return "";

        return `
            <div class="favorite-item">
                <div data-favorite-open="${dhikr.id}" role="button" tabindex="0">
                    <h3>${escapeHTML(dhikr.categoryName)}</h3>
                    <p>${escapeHTML(dhikr.text)}</p>
                </div>
                <button class="remove-fav" data-remove-favorite="${dhikr.id}" type="button">
                    إزالة من المفضلة
                </button>
            </div>
        `;
    }).join("");
}

function openFavorites() {
    adhkarLayout.classList.add("favorites-open");
    favoritesToggle.setAttribute("aria-expanded", "true");
    favoritesPanel.setAttribute("aria-hidden", "false");
}

function hideFavorites() {
    adhkarLayout.classList.remove("favorites-open");
    favoritesToggle.setAttribute("aria-expanded", "false");
    favoritesPanel.setAttribute("aria-hidden", "true");
}

if (favoritesToggle) {
    favoritesToggle.addEventListener("click", () => {
        if (adhkarLayout.classList.contains("favorites-open")) {
            hideFavorites();
        } else {
            openFavorites();
        }
    });
}

if (closeFavorites) {
    closeFavorites.addEventListener("click", hideFavorites);
}

/* ==========================================
   EVENTS
========================================== */

document.addEventListener("click", event => {
    if (event.target.closest("#retryLoadBtn")) {
        loadFromDatabase();
        return;
    }

    const catCard = event.target.closest("[data-category]");
    if (catCard) {
        renderDhikrList(catCard.dataset.category);
        return;
    }

    if (event.target.closest("#backToCategories")) {
        renderCategories();
        return;
    }

    if (event.target.closest("#backToList")) {
        if (currentCategory) {
            renderDhikrList(currentCategory.id);
        } else {
            renderCategories();
        }
        return;
    }

    const openBtn = event.target.closest("[data-open]");
    if (openBtn) {
        renderDhikrDetails(openBtn.dataset.open);
        return;
    }

    const favBtn = event.target.closest("[data-favorite]");
    if (favBtn) {
        toggleFavorite(favBtn.dataset.favorite);
        return;
    }

    const removeBtn = event.target.closest("[data-remove-favorite]");
    if (removeBtn) {
        toggleFavorite(removeBtn.dataset.removeFavorite);
        return;
    }

    const favOpen = event.target.closest("[data-favorite-open]");
    if (favOpen) {
        renderDhikrDetails(favOpen.dataset.favoriteOpen);
        return;
    }

    if (event.target.closest("[data-bead]") || event.target.closest("#tasbeehButton")) {
        stepTasbeeh();
        return;
    }

    if (event.target.closest("#resetTasbeeh")) {
        resetTasbeeh();
    }
});

document.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;

    if (event.target.matches("[data-category]")) {
        event.preventDefault();
        renderDhikrList(event.target.dataset.category);
    } else if (event.target.matches("[data-favorite-open]")) {
        event.preventDefault();
        renderDhikrDetails(event.target.dataset.favoriteOpen);
    } else if (event.target.matches("[data-bead]")) {
        event.preventDefault();
        stepTasbeeh();
    }
});

/* ==========================================
   INIT
========================================== */

loadFromDatabase();