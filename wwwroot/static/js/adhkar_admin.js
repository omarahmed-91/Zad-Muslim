/* =========================================
   ADHKAR ADMIN — SQL SERVER CONNECTED
========================================= */

document.addEventListener("DOMContentLoaded", function () {
    const API_URL = window.location.pathname;

    const tableBody = document.getElementById("adhkarTableBody");
    const totalCount = document.getElementById("totalCount");
    const activeCount = document.getElementById("activeCount");
    const inactiveCount = document.getElementById("inactiveCount");

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");
    const statusFilter = document.getElementById("statusFilter");

    const modal = document.getElementById("dhikrModal");
    const deleteModal = document.getElementById("deleteModal");
    const form = document.getElementById("dhikrForm");
    const modalTitle = document.getElementById("modalTitle");

    const dhikrId = document.getElementById("dhikrId");
    const dhikrText = document.getElementById("dhikrText");
    const dhikrCategory = document.getElementById("dhikrCategory");
    const repeatCount = document.getElementById("repeatCount");
    const dhikrSource = document.getElementById("dhikrSource");
    const dhikrStatus = document.getElementById("dhikrStatus");

    const emptyState = document.getElementById("emptyState");
    const resultsCount = document.getElementById("resultsCount");
    const pageMessage = document.getElementById("pageMessage");

    let adhkar = Array.isArray(window.initialAdhkarData)
        ? window.initialAdhkarData
        : [];
    let deleteTargetId = null;

    // Date header
    const dateElement = document.getElementById("currentDate");
    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });
    }

    function showMessage(text, isError = false) {
        if (!pageMessage) return;
        pageMessage.textContent = text;
        pageMessage.style.color = isError ? "#ff9a9a" : "#8fe0b0";
        pageMessage.style.marginTop = "12px";
        pageMessage.style.fontSize = "13px";
        setTimeout(() => {
            if (pageMessage.textContent === text) pageMessage.textContent = "";
        }, 4000);
    }

    function updateStatistics() {
        const active = adhkar.filter(item => item.isActive).length;
        const inactive = adhkar.length - active;

        totalCount.textContent = adhkar.length;
        activeCount.textContent = active;
        inactiveCount.textContent = inactive;
    }

    function createCell(content, className = "") {
        const cell = document.createElement("td");
        if (className) cell.className = className;
        cell.textContent = content;
        return cell;
    }

    function renderAdhkar() {
        tableBody.replaceChildren();

        const searchValue = searchInput.value.trim().toLowerCase();
        const selectedCategory = categoryFilter.value;
        const selectedStatus = statusFilter.value;

        const filtered = adhkar.filter(item => {
            const matchesSearch =
                (item.text || "").toLowerCase().includes(searchValue) ||
                (item.source || "").toLowerCase().includes(searchValue);

            const matchesCategory =
                selectedCategory === "all" || item.category === selectedCategory;

            const matchesStatus =
                selectedStatus === "all" ||
                (selectedStatus === "active" && item.isActive) ||
                (selectedStatus === "inactive" && !item.isActive);

            return matchesSearch && matchesCategory && matchesStatus;
        });

        filtered.forEach(item => {
            const row = document.createElement("tr");
            row.appendChild(createCell(item.id));
            row.appendChild(createCell(item.text, "dhikr-arabic"));

            const categoryCell = document.createElement("td");
            const categoryBadge = document.createElement("span");
            categoryBadge.className = "category-badge";
            categoryBadge.textContent = item.category;
            categoryCell.appendChild(categoryBadge);
            row.appendChild(categoryCell);

            row.appendChild(createCell(item.repeatCount));

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");
            statusBadge.className = item.isActive
                ? "status-badge status-active"
                : "status-badge status-inactive";
            statusBadge.textContent = item.isActive ? "Active" : "Inactive";
            statusCell.appendChild(statusBadge);
            row.appendChild(statusCell);

            const actionsCell = document.createElement("td");
            const actions = document.createElement("div");
            actions.className = "action-buttons";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "action-btn edit-btn";
            editButton.textContent = "Edit";
            editButton.dataset.action = "edit";
            editButton.dataset.id = item.id;

            const toggleButton = document.createElement("button");
            toggleButton.type = "button";
            toggleButton.className = "action-btn toggle-btn";
            toggleButton.textContent = item.isActive ? "Deactivate" : "Activate";
            toggleButton.dataset.action = "toggle";
            toggleButton.dataset.id = item.id;

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "action-btn delete-btn";
            deleteButton.textContent = "Delete";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = item.id;

            actions.append(editButton, toggleButton, deleteButton);
            actionsCell.appendChild(actions);
            row.appendChild(actionsCell);

            tableBody.appendChild(row);
        });

        emptyState.hidden = filtered.length !== 0;
        resultsCount.textContent = `Showing ${filtered.length} of ${adhkar.length} Adhkar`;
        updateStatistics();
    }

    async function refreshFromSql() {
        try {
            const res = await fetch(`${API_URL}?handler=List`, {
                credentials: "same-origin",
                cache: "no-store"
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            adhkar = Array.isArray(data) ? data : [];
            renderAdhkar();
        } catch (err) {
            console.error("Failed to load Adhkar from SQL:", err);
            showMessage("Could not load Adhkar from SQL Server.", true);
        }
    }

    function openAddModal() {
        form.reset();
        dhikrId.value = "";
        repeatCount.value = 1;
        dhikrStatus.value = "true";
        modalTitle.textContent = "Add New Dhikr";
        modal.classList.add("show");
    }

    function openEditModal(id) {
        const item = adhkar.find(d => d.id === id);
        if (!item) return;

        dhikrId.value = item.id;
        dhikrText.value = item.text;
        dhikrCategory.value = String(item.categoryId);
        repeatCount.value = item.repeatCount;
        dhikrSource.value = item.source || "";
        dhikrStatus.value = item.isActive ? "true" : "false";

        modalTitle.textContent = "Edit Dhikr";
        modal.classList.add("show");
    }

    function closeModal() {
        modal.classList.remove("show");
        form.reset();
    }

    document.getElementById("addDhikrBtn").addEventListener("click", openAddModal);
    document.getElementById("closeModalBtn").addEventListener("click", closeModal);
    document.getElementById("cancelBtn").addEventListener("click", closeModal);

    // Save (Add / Edit) to SQL Server
    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(form);
        const saveBtn = form.querySelector(".save-btn");
        if (saveBtn) saveBtn.disabled = true;

        try {
            const res = await fetch(`${API_URL}?handler=Save`, {
                method: "POST",
                credentials: "same-origin",
                body: formData
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                showMessage(data.message || `Failed to save (HTTP ${res.status}).`, true);
                return;
            }

            closeModal();
            showMessage(data.message || "Dhikr saved successfully.");
            await refreshFromSql();
        } catch (err) {
            console.error(err);
            showMessage("Network error while saving Dhikr.", true);
        } finally {
            if (saveBtn) saveBtn.disabled = false;
        }
    });

    // Table Actions (Edit / Toggle / Delete)
    tableBody.addEventListener("click", async function (event) {
        const button = event.target.closest("button");
        if (!button) return;

        const id = Number(button.dataset.id);
        const action = button.dataset.action;

        if (action === "edit") {
            openEditModal(id);
        } else if (action === "toggle") {
            button.disabled = true;
            try {
                const fd = new FormData();
                fd.append("id", String(id));
                const res = await fetch(`${API_URL}?handler=Toggle`, {
                    method: "POST",
                    credentials: "same-origin",
                    body: fd
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.success) {
                    showMessage(data.message || "Failed to update status.", true);
                    return;
                }
                showMessage(data.message || "Dhikr status updated.");
                await refreshFromSql();
            } catch (err) {
                console.error(err);
                showMessage("Network error while updating status.", true);
            } finally {
                button.disabled = false;
            }
        } else if (action === "delete") {
            deleteTargetId = id;
            deleteModal.classList.add("show");
        }
    });

    document.getElementById("cancelDeleteBtn").addEventListener("click", function () {
        deleteTargetId = null;
        deleteModal.classList.remove("show");
    });

    document.getElementById("confirmDeleteBtn").addEventListener("click", async function () {
        if (deleteTargetId === null) return;
        const btn = this;
        btn.disabled = true;

        try {
            const fd = new FormData();
            fd.append("id", String(deleteTargetId));
            const res = await fetch(`${API_URL}?handler=Delete`, {
                method: "POST",
                credentials: "same-origin",
                body: fd
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                showMessage(data.message || "Failed to delete Dhikr.", true);
                return;
            }
            deleteTargetId = null;
            deleteModal.classList.remove("show");
            showMessage(data.message || "Dhikr deleted successfully.");
            await refreshFromSql();
        } catch (err) {
            console.error(err);
            showMessage("Network error while deleting Dhikr.", true);
        } finally {
            btn.disabled = false;
        }
    });

    searchInput.addEventListener("input", renderAdhkar);
    categoryFilter.addEventListener("change", renderAdhkar);
    statusFilter.addEventListener("change", renderAdhkar);

    [modal, deleteModal].forEach(overlay => {
        overlay.addEventListener("click", function (event) {
            if (event.target === overlay) {
                overlay.classList.remove("show");
                deleteTargetId = null;
            }
        });
    });

    // Instant render from server-injected SQL data
    if (adhkar.length > 0) {
        renderAdhkar();
    } else {
        refreshFromSql();
    }
});