/* =====================================
   ZAD MUSLIM - CHARITY (SQL SERVER)
   Reads:  GET  /Charity?handler=Data
   Writes: POST /Charity?handler=Donate
===================================== */

const API_DATA = "/Charity?handler=Data";
const API_DONATE = "/Charity?handler=Donate";

const statCampaigns = document.getElementById("statCampaigns");
const statDonations = document.getElementById("statDonations");
const statTotalDonated = document.getElementById("statTotalDonated");

const searchInput = document.getElementById("campaignSearch");
const categorySelect = document.getElementById("categoryFilter");
const campaignGrid = document.getElementById("campaignGrid");
const noResults = document.getElementById("noResults");

const historyBody = document.getElementById("historyBody");
const viewAllBtn = document.getElementById("viewAllDonations");

const modal = document.getElementById("donationModal");
const closeModalBtn = document.getElementById("closeModal");
const modalCampaignName = document.getElementById("modalCampaignName");
const donateForm = document.getElementById("donateForm");
const donateAmountInput = document.getElementById("donateAmount");
const confirmDonateBtn = document.getElementById("confirmDonateBtn");
const modalMessage = document.getElementById("modalMessage");

let allCategories = [];
let allCampaigns = [];
let allDonations = [];
let showAllDonations = false;
let selectedCampaign = null;
let isSubmitting = false;

function escapeHTML(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatMoney(value) {
    const num = Number(value || 0);
    return "$" + num.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function getCardStyle(categoryName) {
    const lower = String(categoryName || "").toLowerCase();
    if (lower.includes("mosque") || lower.includes("مسجد")) {
        return { cls: "mosque", symbol: "۩" };
    }
    if (lower.includes("edu") || lower.includes("quran") || lower.includes("تعليم")) {
        return { cls: "education", symbol: "۞" };
    }
    return { cls: "community", symbol: "♡" };
}

/* =====================================
   LOAD FROM SQL SERVER
===================================== */

async function loadCharityData() {
    try {
        const res = await fetch(API_DATA);
        if (!res.ok) throw new Error("Failed to load charity data.");

        const data = await res.json();
        allCategories = Array.isArray(data.categories) ? data.categories : [];
        allCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
        allDonations = Array.isArray(data.donations) ? data.donations : [];

        const stats = data.stats || {};
        if (statCampaigns) statCampaigns.textContent = String(stats.availableCampaigns ?? 0);
        if (statDonations) statDonations.textContent = String(stats.myDonationsCount ?? 0);
        if (statTotalDonated) statTotalDonated.textContent = formatMoney(stats.totalDonated ?? 0);

        populateCategoryFilter();
        renderCampaigns();
        renderDonations();
    } catch (err) {
        console.error(err);
        if (campaignGrid) {
            campaignGrid.innerHTML = `<p class="no-results">Could not load campaigns from database.</p>`;
        }
    }
}

/* =====================================
   CATEGORY FILTER (FRONTEND ONLY)
===================================== */

function populateCategoryFilter() {
    if (!categorySelect) return;
    const prevValue = categorySelect.value;

    categorySelect.innerHTML = `
        <option value="">All Categories</option>
        ${allCategories.map(c => `<option value="${c.id}">${escapeHTML(c.name)}</option>`).join("")}
    `;

    if (prevValue && allCategories.some(c => String(c.id) === prevValue)) {
        categorySelect.value = prevValue;
    }
}

/* =====================================
   RENDER CAMPAIGNS
===================================== */

function renderCampaigns() {
    if (!campaignGrid) return;

    const search = (searchInput?.value || "").trim().toLowerCase();
    const catId = categorySelect?.value || "";

    const filtered = allCampaigns.filter(c => {
        const matchSearch =
            !search ||
            c.title.toLowerCase().includes(search) ||
            (c.description || "").toLowerCase().includes(search);
        const matchCat = !catId || String(c.categoryId) === catId;
        return matchSearch && matchCat;
    });

    if (!filtered.length) {
        campaignGrid.innerHTML = "";
        if (noResults) noResults.hidden = false;
        return;
    }

    if (noResults) noResults.hidden = true;

    campaignGrid.innerHTML = filtered.map(c => {
        const target = Number(c.targetAmount || 0);
        const collected = Number(c.collectedAmount || 0);
        const percent = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 0;
        const isActive = String(c.status).toLowerCase() === "active";
        const style = getCardStyle(c.categoryName);
        const latestUpdate = Array.isArray(c.updates) && c.updates.length > 0 ? c.updates[0] : null;

        return `
            <article class="campaign-card">
                <div class="campaign-image ${style.cls}">
                    <span class="campaign-status">${escapeHTML(c.status)}</span>
                    <div class="campaign-symbol">${style.symbol}</div>
                </div>

                <div class="campaign-info">
                    <span class="category">${escapeHTML(c.categoryName)}</span>
                    <h3>${escapeHTML(c.title)}</h3>
                    <p>${escapeHTML(c.description)}</p>

                    <div class="progress-info">
                        <span>Collected: ${formatMoney(collected)}</span>
                        <span>Goal: ${formatMoney(target)}</span>
                    </div>

                    <div class="progress-bar">
                        <span style="width: ${percent}%"></span>
                    </div>
                    <p class="progress-percent">${percent}% funded</p>

                    ${latestUpdate ? `
                        <p style="margin-top:10px; font-size:11px; color:#b8c3bb;">
                            <strong style="color:#d4af70;">Latest Update (${escapeHTML(latestUpdate.postedAt)}):</strong>
                            ${escapeHTML(latestUpdate.content)}
                        </p>
                    ` : ""}

                    <button class="donate-btn"
                            type="button"
                            data-donate-id="${c.id}"
                            ${isActive ? "" : "disabled"}>
                        ${isActive ? "Donate Now" : "Unavailable"}
                    </button>
                </div>
            </article>
        `;
    }).join("");
}

/* =====================================
   RENDER MY DONATIONS
===================================== */

function renderDonations() {
    if (!historyBody) return;

    if (!allDonations.length) {
        historyBody.innerHTML = `
            <div class="table-row">
                <span>No donations recorded yet.</span>
                <span>—</span>
                <span>—</span>
                <span>—</span>
            </div>
        `;
        if (viewAllBtn) viewAllBtn.style.display = "none";
        return;
    }

    const list = showAllDonations ? allDonations : allDonations.slice(0, 3);

    historyBody.innerHTML = list.map(d => `
        <div class="table-row">
            <span>${escapeHTML(d.campaignName)}</span>
            <span>${escapeHTML(d.date)}</span>
            <strong>${formatMoney(d.amount)}</strong>
            <span class="recorded">${escapeHTML(d.status)}</span>
        </div>
    `).join("");

    if (viewAllBtn) {
        if (allDonations.length > 3) {
            viewAllBtn.style.display = "inline-block";
            viewAllBtn.textContent = showAllDonations
                ? "Show Latest 3"
                : `View All (${allDonations.length})`;
        } else {
            viewAllBtn.style.display = "none";
        }
    }
}

/* =====================================
   DONATION MODAL
===================================== */

function openModal(campaignId) {
    const campaign = allCampaigns.find(c => c.id === Number(campaignId));
    if (!campaign || String(campaign.status).toLowerCase() !== "active") return;

    selectedCampaign = campaign;
    if (modalCampaignName) modalCampaignName.textContent = campaign.title;
    if (donateAmountInput) donateAmountInput.value = "";
    if (modalMessage) modalMessage.textContent = "";
    if (modal) modal.classList.add("show");
}

function closeModal() {
    if (modal) modal.classList.remove("show");
    selectedCampaign = null;
}

/* =====================================
   EVENTS
===================================== */

if (searchInput) searchInput.addEventListener("input", renderCampaigns);
if (categorySelect) categorySelect.addEventListener("change", renderCampaigns);

if (viewAllBtn) {
    viewAllBtn.addEventListener("click", () => {
        showAllDonations = !showAllDonations;
        renderDonations();
    });
}

if (campaignGrid) {
    campaignGrid.addEventListener("click", event => {
        const btn = event.target.closest("[data-donate-id]");
        if (btn && !btn.disabled) {
            openModal(btn.dataset.donateId);
        }
    });
}

if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);

if (modal) {
    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });
}

if (donateForm) {
    donateForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!selectedCampaign || isSubmitting) return;

        const amount = parseFloat(donateAmountInput?.value || "0");
        if (!Number.isFinite(amount) || amount <= 0) {
            if (modalMessage) modalMessage.textContent = "Please enter an amount greater than 0.";
            return;
        }

        isSubmitting = true;
        if (confirmDonateBtn) {
            confirmDonateBtn.disabled = true;
            confirmDonateBtn.textContent = "Saving...";
        }

        try {
            const res = await fetch(API_DONATE, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    campaignId: selectedCampaign.id,
                    amount
                })
            });

            if (!res.ok) throw new Error("Failed to record donation.");

            closeModal();
            await loadCharityData();
        } catch (err) {
            console.error(err);
            if (modalMessage) {
                modalMessage.textContent = "Could not record donation. Make sure the campaign is Active.";
            }
        } finally {
            isSubmitting = false;
            if (confirmDonateBtn) {
                confirmDonateBtn.disabled = false;
                confirmDonateBtn.textContent = "Confirm Donation";
            }
        }
    });
}

/* =====================================
   INIT
===================================== */

loadCharityData();