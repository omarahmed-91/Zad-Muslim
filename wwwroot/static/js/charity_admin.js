document.addEventListener("DOMContentLoaded", () => {
    // HELPERS
    const $ = (id) => document.getElementById(id);

    const money = (n) =>
        "$" + Number(n || 0).toLocaleString("en-US", {
            maximumFractionDigits: 2
        });

    const escapeHTML = (value) =>
        String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[ch]));

    // Local date (not UTC) as yyyy-MM-dd
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString().slice(0, 10);

    // DATA (loaded from SQL Server by Charity.cshtml.cs)

    let categories = [];   // { id, name }
    let campaigns = [];    // { id, name, categoryId, category, startDate, endDate, description, raised, goal, status }
    let donations = [];    // { id, donor, email, campaignId, amount, date, status, reference }

    let editingCampaignId = null;
    let editingCategoryId = null;
    let descriptionCampaignId = null;

    function applyState(state) {
        categories = state.categories || [];
        campaigns = state.campaigns || [];
        donations = state.donations || [];
        renderAll();
    }

    // SERVER CALLS

    // Sends JSON to a Razor Pages handler (?handler=Name).
    // Returns true when the server saved the change and sent back fresh data.
    async function post(handler, body) {

        const token = document.querySelector(
            'input[name="__RequestVerificationToken"]'
        )?.value;

        try {
            const response = await fetch(`?handler=${handler}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "RequestVerificationToken": token || ""
                },
                body: JSON.stringify(body)
            });

            let result = null;

            try {
                result = await response.json();
            } catch {
                // not JSON (for example a redirect to the login page)
            }

            if (!response.ok || !result || !result.ok) {
                alert(result?.message || "Something went wrong. Please try again.");
                return false;
            }

            applyState(result.state);
            return true;

        } catch {
            alert("Could not reach the server. Please try again.");
            return false;
        }
    }

    // MODALS
    const modalIds = [
        "campaignModal",
        "descriptionModal",
        "categoriesModal",
        "donationModal"
    ];

    function openModal(id) {
        $(id).classList.add("show");
        $(id).setAttribute("aria-hidden", "false");
    }

    function closeModal(id) {
        $(id).classList.remove("show");
        $(id).setAttribute("aria-hidden", "true");
    }

    function closeAll() {
        modalIds.forEach(closeModal);
    }

    document.querySelectorAll("[data-close]").forEach(btn => {
        btn.addEventListener("click", () => {
            closeModal(btn.dataset.close);
        });
    });

    modalIds.forEach(id => {
        $(id).addEventListener("click", event => {
            if (event.target.id === id) {
                closeModal(id);
            }
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeAll();
        }
    });

    // CAMPAIGN HELPERS
    function campaignById(id) {
        return campaigns.find(c => c.id === Number(id));
    }

    function categoryOptions(selectedId = "") {

        const currentFilter = $("categoryFilter").value || "all";

        $("campaignCategory").innerHTML =
            '<option value="">Choose category</option>' +
            categories.map(c => `
                <option value="${c.id}"
                    ${String(c.id) === String(selectedId) ? "selected" : ""}>
                    ${escapeHTML(c.name)}
                </option>
            `).join("");

        $("categoryFilter").innerHTML =
            '<option value="all">All Categories</option>' +
            categories.map(c => `
                <option value="${c.id}">
                    ${escapeHTML(c.name)}
                </option>
            `).join("");

        // keep the filter the admin already chose
        $("categoryFilter").value =
            categories.some(c => String(c.id) === currentFilter)
                ? currentFilter
                : "all";
    }

    // RENDER CAMPAIGNS
    function renderCampaigns() {

        const term = $("searchInput").value.trim().toLowerCase();
        const status = $("statusFilter").value;
        const category = $("categoryFilter").value;

        const filtered = campaigns.filter(c =>
            c.name.toLowerCase().includes(term) &&
            (status === "all" || c.status === status) &&
            (category === "all" || String(c.categoryId) === category)
        );

        $("campaignTable").innerHTML = filtered.map(c => {

            const percentage = c.goal > 0
                ? Math.min(c.raised / c.goal * 100, 100)
                : 0;

            return `
                <tr data-id="${c.id}">

                    <td>
                        <div class="campaign-cell">
                            <div class="thumb">♡</div>

                            <div>
                                <strong>${escapeHTML(c.name)}</strong>
                                <small>
                                    ${escapeHTML(c.description || "No description yet")}
                                </small>
                            </div>
                        </div>
                    </td>

                    <td>${escapeHTML(c.category)}</td>

                    <td>${escapeHTML(c.startDate || "—")}</td>

                    <td>${escapeHTML(c.endDate || "—")}</td>

                    <td class="money">
                        ${money(c.raised)}
                        <small>/ ${money(c.goal)}</small>
                    </td>

                    <td>
                        <div class="progress">
                            <span style="width:${percentage}%"></span>
                        </div>
                        <small>${Math.round(percentage)}%</small>
                    </td>

                    <td>
                        <span class="status ${c.status.toLowerCase()}">
                            ${escapeHTML(c.status)}
                        </span>
                    </td>

                    <td>
                        <button class="action-btn description-btn"
                            data-action="description">
                            Description
                        </button>

                        <button class="action-btn edit-btn"
                            data-action="edit">
                            Edit
                        </button>

                        <button class="action-btn delete-btn"
                            data-action="delete">
                            Delete
                        </button>
                    </td>

                </tr>
            `;

        }).join("");

        $("emptyState").style.display =
            filtered.length ? "none" : "block";

        updateStats();
    }

    // UPDATE STATISTICS

    function updateStats() {

        $("totalCampaigns").textContent = campaigns.length;

        $("activeCampaigns").textContent =
            campaigns.filter(c => c.status === "Active").length;

        $("pendingCampaigns").textContent =
            campaigns.filter(c => c.status === "Pending").length;

        $("totalDonations").textContent = money(
            donations.reduce((sum, d) => sum + d.amount, 0)
        );
    }

    // ADD CAMPAIGN

    function resetCampaignForm() {

        $("campaignForm").reset();

        $("campaignStartDate").value = today;
        $("campaignEndDate").value = "";

        editingCampaignId = null;
    }

    $("addCampaignBtn").addEventListener("click", () => {

        resetCampaignForm();

        categoryOptions();

        $("modalTitle").textContent = "Add New Campaign";

        openModal("campaignModal");
    });

    // EDIT / DELETE / DESCRIPTION

    $("campaignTable").addEventListener("click", async event => {

        const btn = event.target.closest("[data-action]");

        if (!btn) return;

        const row = btn.closest("tr");

        const id = Number(row.dataset.id);

        const campaign = campaignById(id);

        if (!campaign) return;

        // EDIT CAMPAIGN

        if (btn.dataset.action === "edit") {

            editingCampaignId = id;

            categoryOptions(campaign.categoryId);

            $("modalTitle").textContent = "Edit Campaign";

            $("campaignName").value = campaign.name;
            $("campaignCategory").value = String(campaign.categoryId);
            $("campaignStartDate").value = campaign.startDate;
            $("campaignEndDate").value = campaign.endDate;
            $("campaignDescription").value = campaign.description;
            $("campaignGoal").value = campaign.goal;
            $("campaignStatus").value = campaign.status;

            openModal("campaignModal");
        }

        // DELETE CAMPAIGN

        else if (btn.dataset.action === "delete") {

            if (donations.some(d => d.campaignId === id)) {

                alert(
                    "This campaign has donation records, so it cannot be deleted. " +
                    "Keep its history or change its status to Completed instead."
                );

                return;
            }

            if (confirm(`Delete "${campaign.name}"?`)) {
                await post("DeleteCampaign", { id });
            }
        }

        // DESCRIPTION

        else if (btn.dataset.action === "description") {

            descriptionCampaignId = id;

            $("descriptionCampaignName").textContent =
                campaign.name;

            $("descriptionText").value =
                campaign.description || "";

            openModal("descriptionModal");
        }

    });

    // SAVE CAMPAIGN

    $("campaignForm").addEventListener("submit", async event => {

        event.preventDefault();

        const start = $("campaignStartDate").value;
        const end = $("campaignEndDate").value;

        if (!start || !end || end < start) {

            alert(
                "Please choose valid dates. " +
                "End Date must be on or after Start Date."
            );

            return;
        }

        const data = {

            id: editingCampaignId,

            name: $("campaignName").value.trim(),

            categoryId: Number($("campaignCategory").value),

            startDate: start,

            endDate: end,

            description: $("campaignDescription").value.trim(),

            goal: Number($("campaignGoal").value),

            status: $("campaignStatus").value

        };

        if (
            !data.name ||
            !data.categoryId ||
            !Number.isFinite(data.goal) ||
            data.goal <= 0
        ) {
            return;
        }

        if (await post("SaveCampaign", data)) {

            closeModal("campaignModal");

            resetCampaignForm();
        }

    });

    // SAVE DESCRIPTION
    $("saveDescriptionBtn").addEventListener("click", async () => {

        if (!campaignById(descriptionCampaignId)) return;

        const saved = await post("SaveDescription", {
            id: descriptionCampaignId,
            description: $("descriptionText").value.trim()
        });

        if (saved) {
            closeModal("descriptionModal");
        }

    });

    // =====================================
    // CATEGORIES
    // =====================================

    function renderCategories() {

        const countFor = (id) =>
            campaigns.filter(c => c.categoryId === id).length;

        $("categoryList").innerHTML = categories.map(cat => `
            <div>
                <span class="category-symbol">✧</span>
                <strong>${escapeHTML(cat.name)}</strong>
                <span class="category-count">
                    ${countFor(cat.id)} campaigns
                </span>
            </div>
        `).join("") || '<p class="muted">No categories yet.</p>';

        $("categoryManageList").innerHTML = categories.map(cat => `

            <div class="category-manage-row">

                <strong>${escapeHTML(cat.name)}</strong>

                <span class="category-count">
                    ${countFor(cat.id)}
                    campaigns
                </span>

                <button class="action-btn edit-btn"
                    data-category-action="edit"
                    data-category-id="${cat.id}">
                    Edit
                </button>

                <button class="action-btn delete-btn"
                    data-category-action="delete"
                    data-category-id="${cat.id}">
                    Delete
                </button>

            </div>

        `).join("") || '<p class="muted">No categories created yet.</p>';

    }

    function resetCategoryForm() {

        editingCategoryId = null;

        $("categoryNameInput").value = "";

        $("categorySubmitBtn").textContent = "Add Category";

        $("cancelCategoryEditBtn").classList.add("hidden");

    }

    $("manageCategoriesBtn").addEventListener("click", () => {

        resetCategoryForm();

        renderCategories();

        openModal("categoriesModal");

    });

    // ADD / EDIT CATEGORY

    $("categoryForm").addEventListener("submit", async event => {

        event.preventDefault();

        const name = $("categoryNameInput").value.trim();

        if (!name) return;

        const duplicate = categories.some(c =>
            c.name.toLowerCase() === name.toLowerCase() &&
            c.id !== editingCategoryId
        );

        if (duplicate) {

            alert("This category already exists.");

            return;
        }

        if (await post("SaveCategory", { id: editingCategoryId, name })) {
            resetCategoryForm();
        }

    });

    // CANCEL CATEGORY EDIT

    $("cancelCategoryEditBtn").addEventListener("click", resetCategoryForm);

    // CATEGORY EDIT / DELETE BUTTONS

    $("categoryManageList").addEventListener("click", async event => {

        const btn = event.target.closest("[data-category-action]");

        if (!btn) return;

        const id = Number(btn.dataset.categoryId);

        const category = categories.find(c => c.id === id);

        if (!category) return;

        const action = btn.dataset.categoryAction;

        // EDIT

        if (action === "edit") {

            editingCategoryId = id;

            $("categoryNameInput").value = category.name;

            $("categorySubmitBtn").textContent = "Save Changes";

            $("cancelCategoryEditBtn").classList.remove("hidden");

            $("categoryNameInput").focus();

        }

        // DELETE

        if (action === "delete") {

            if (campaigns.some(c => c.categoryId === id)) {

                alert(
                    "You cannot delete a category assigned to campaigns. " +
                    "Change those campaigns to another category first."
                );

                return;
            }

            if (confirm(`Delete category "${category.name}"?`)) {
                await post("DeleteCategory", { id });
            }
        }

    });

    // DONATIONS (read-only: donors create them from the user side)
    function renderDonations() {

        // the server already sends them newest first
        const recent = donations.slice(0, 5);

        $("donationList").innerHTML = recent.map(d => {

            const campaign = campaignById(d.campaignId);

            return `

                <div class="donation-row">

                    <div class="donor-avatar">
                        ${escapeHTML(d.donor.charAt(0).toUpperCase())}
                    </div>

                    <div class="donor-info">
                        <strong>${escapeHTML(d.donor)}</strong>
                        <small>
                            ${escapeHTML(campaign?.name || "Campaign")}
                            · ${escapeHTML(d.date)}
                        </small>
                    </div>

                    <strong class="amount">${money(d.amount)}</strong>

                    <span class="status recorded">
                        ${escapeHTML(d.status)}
                    </span>

                    <button class="action-btn"
                        data-donation-id="${d.id}">
                        Details
                    </button>

                </div>

            `;

        }).join("") || '<p class="muted">No donations recorded.</p>';

        renderHistoryOptions();

    }

    // DONATION DETAILS
    function showDonationDetails(id) {

        const donation = donations.find(
            d => d.id === Number(id)
        );

        if (!donation) return;

        const campaign = campaignById(donation.campaignId);

        const fields = [

            ["Donor", donation.donor],

            ["Email", donation.email || "Not provided"],

            ["Campaign", campaign?.name || "Unknown campaign"],

            ["Amount", money(donation.amount)],

            ["Donation Date", donation.date],

            ["Status", donation.status],

            ["Reference", donation.reference || `DON-${donation.id}`]

        ];

        $("donationDetails").innerHTML = fields.map(([label, value]) => `

            <div class="detail-item">

                <span>${escapeHTML(label)}</span>

                <strong>${escapeHTML(value)}</strong>

            </div>

        `).join("");

        openModal("donationModal");

    }

    $("donationList").addEventListener("click", event => {

        const btn = event.target.closest("[data-donation-id]");

        if (btn) {
            showDonationDetails(btn.dataset.donationId);
        }

    });

    // VIEW ALL DONATIONS

    $("showAllDonationsBtn").addEventListener("click", () => {

        $("donationHistory").scrollIntoView({
            behavior: "smooth"
        });

    });

    // CAMPAIGN DONATION HISTORY

    function renderHistoryOptions() {

        const select = $("historyCampaignSelect");

        const previous = select.value;

        select.innerHTML = campaigns.map(c => `

            <option value="${c.id}">
                ${escapeHTML(c.name)}
            </option>

        `).join("");

        if (previous && campaignById(previous)) {
            select.value = previous;
        }

        renderHistory();

    }

    function renderHistory() {

        const id = Number($("historyCampaignSelect").value);

        const list = donations.filter(d => d.campaignId === id);

        const total = list.reduce(
            (sum, d) => sum + d.amount,
            0
        );

        const uniqueDonors = new Set(
            list.map(d => d.email)
        ).size;

        $("historySummary").innerHTML = `

            <div class="summary-chip">
                Donations
                <strong>${list.length}</strong>
            </div>

            <div class="summary-chip">
                Total raised
                <strong>${money(total)}</strong>
            </div>

            <div class="summary-chip">
                Unique donors
                <strong>${uniqueDonors}</strong>
            </div>

        `;

        $("historyTable").innerHTML = list.map(d => `

            <tr>

                <td>${escapeHTML(d.donor)}</td>

                <td class="money">${money(d.amount)}</td>

                <td>${escapeHTML(d.date)}</td>

                <td>
                    <span class="status recorded">
                        ${escapeHTML(d.status)}
                    </span>
                </td>

                <td>
                    <button class="action-btn"
                        data-history-donation="${d.id}">
                        Details
                    </button>
                </td>

            </tr>

        `).join("");

        $("historyEmpty").style.display =
            list.length ? "none" : "block";

    }

    $("historyCampaignSelect").addEventListener("change", renderHistory);

    $("historyTable").addEventListener("click", event => {

        const btn = event.target.closest("[data-history-donation]");

        if (btn) {
            showDonationDetails(btn.dataset.historyDonation);
        }

    });

    // RENDER ALL PAGE DATA

    function renderAll() {

        categoryOptions($("campaignCategory").value);

        renderCampaigns();

        renderCategories();

        renderDonations();

        updateStats();

    }

    // SEARCH AND FILTERS

    $("searchInput").addEventListener("input", renderCampaigns);

    $("statusFilter").addEventListener("change", renderCampaigns);

    $("categoryFilter").addEventListener("change", renderCampaigns);

    // =====================================
    // INITIALIZE PAGE
    // =====================================

    applyState(JSON.parse($("charityData").textContent));

});