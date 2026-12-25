/* =====================================
   ZAD MUSLIM — USERS MANAGEMENT (SQL SERVER)
===================================== */

let users = Array.isArray(window.initialUsersData) ? window.initialUsersData : [];
let currentUserId = null;
let editMode = false;

const API_URL = window.location.pathname;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function loadUsers() {
    const tbody = document.getElementById("usersTableBody");
    try {
        const res = await fetch(`${API_URL}?handler=Users`, {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        users = Array.isArray(data.users) ? data.users : [];
        displayUsers();
    } catch (err) {
        console.error("Failed to refresh users from SQL:", err);
        if (users.length > 0) {
            displayUsers();
            return;
        }
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#ff9a9a;padding:24px;">Could not load users from SQL Server (${escapeHTML(err.message)}).</td></tr>`;
        }
    }
}

function updateStatistics() {
    document.getElementById("totalUsers").textContent = users.length;
    document.getElementById("activeUsers").textContent = users.filter(u => u.status === "Active").length;
    document.getElementById("inactiveUsers").textContent = users.filter(u => u.status === "Inactive").length;
    document.getElementById("adminUsers").textContent = users.filter(u => u.role === "Admin").length;
}

function displayUsers() {
    const tbody = document.getElementById("usersTableBody");
    const searchValue = document.getElementById("searchInput").value.trim().toLowerCase();
    const roleValue = document.getElementById("roleFilter").value;
    const statusValue = document.getElementById("statusFilter").value;

    const filteredUsers = users.filter(user => {
        const matchesSearch =
            (user.name || "").toLowerCase().includes(searchValue) ||
            (user.email || "").toLowerCase().includes(searchValue);
        const matchesRole = roleValue === "all" || user.role === roleValue;
        const matchesStatus = statusValue === "all" || user.status === statusValue;
        return matchesSearch && matchesRole && matchesStatus;
    });

    tbody.innerHTML = "";

    filteredUsers.forEach(user => {
        const row = document.createElement("tr");
        const initial = (user.name || "U").charAt(0).toUpperCase();

        row.innerHTML = `
            <td>
                <div class="user-cell">
                    <div class="table-avatar">${escapeHTML(initial)}</div>
                    <div>
                        <h4>${escapeHTML(user.name)}</h4>
                        <small>ID: ${user.id}</small>
                    </div>
                </div>
            </td>
            <td>${escapeHTML(user.email)}</td>
            <td>
                <span class="role-badge ${user.role === "Admin" ? "role-admin" : "role-user"}">
                    ${escapeHTML(user.role)}
                </span>
            </td>
            <td>
                <span class="status-badge ${user.status === "Active" ? "status-active" : "status-inactive"}">
                    ${escapeHTML(user.status)}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button type="button" class="action-btn" onclick="viewUser(${user.id})">View</button>
                    <button type="button" class="action-btn danger" onclick="toggleStatus(${user.id})">
                        ${user.status === "Active" ? "Disable" : "Activate"}
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });

    document.getElementById("emptyMessage").hidden = filteredUsers.length !== 0;
    document.getElementById("resultsCount").textContent = `Showing ${filteredUsers.length} of ${users.length} users`;
    updateStatistics();
}

document.getElementById("searchInput").addEventListener("input", displayUsers);
document.getElementById("roleFilter").addEventListener("change", displayUsers);
document.getElementById("statusFilter").addEventListener("change", displayUsers);

function viewUser(id) {
    const user = users.find(u => u.id === id);
    if (!user) return;

    currentUserId = id;
    editMode = false;

    document.getElementById("modalTitle").textContent = "User Details";
    document.getElementById("userId").value = user.id;
    document.getElementById("userName").value = user.name;
    document.getElementById("userEmail").value = user.email;
    document.getElementById("userRole").value = user.role;
    document.getElementById("userStatus").value = user.status;

    setFormEditing(false);
    document.getElementById("userModal").classList.add("show");
}

function enableEditing() {
    editMode = true;
    document.getElementById("modalTitle").textContent = "Edit User";
    setFormEditing(true);
}

function setFormEditing(enabled) {
    document.getElementById("userName").disabled = !enabled;
    document.getElementById("userEmail").disabled = !enabled;
    document.getElementById("userRole").disabled = !enabled;
    document.getElementById("userStatus").disabled = !enabled;

    document.getElementById("editBtn").hidden = enabled;
    document.getElementById("saveBtn").hidden = !enabled;
}

document.getElementById("userForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!editMode || !currentUserId) return;

    const payload = {
        userId: currentUserId,
        fullName: document.getElementById("userName").value.trim(),
        email: document.getElementById("userEmail").value.trim(),
        role: document.getElementById("userRole").value,
        status: document.getElementById("userStatus").value
    };

    const saveBtn = document.getElementById("saveBtn");
    saveBtn.disabled = true;

    try {
        const res = await fetch(`${API_URL}?handler=UpdateUser`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            alert(data.error || `Failed to update user (HTTP ${res.status}).`);
            return;
        }

        if (data.user) {
            const idx = users.findIndex(u => u.id === data.user.id);
            if (idx !== -1) users[idx] = data.user;
        }

        closeModal();
        displayUsers();
        alert("User information updated successfully in SQL Server.");
    } catch (err) {
        console.error(err);
        alert("Network error while updating user.");
    } finally {
        saveBtn.disabled = false;
    }
});

async function toggleStatus(id) {
    const user = users.find(u => u.id === id);
    if (!user) return;

    const actionWord = user.status === "Active" ? "deactivate" : "activate";
    if (!confirm(`Are you sure you want to ${actionWord} ${user.name}?`)) return;

    try {
        const res = await fetch(`${API_URL}?handler=ToggleStatus`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: id })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            alert(data.error || `Failed to update status (HTTP ${res.status}).`);
            return;
        }

        user.status = data.status;
        displayUsers();
    } catch (err) {
        console.error(err);
        alert("Network error while toggling status.");
    }
}

function closeModal() {
    document.getElementById("userModal").classList.remove("show");
    currentUserId = null;
    editMode = false;
}

function openAddModal() {
    document.getElementById("addAdminForm").reset();
    document.getElementById("addAdminModal").classList.add("show");
}

function closeAddModal() {
    document.getElementById("addAdminModal").classList.remove("show");
}

document.getElementById("addAdminForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const payload = {
        fullName: document.getElementById("newAdminName").value.trim(),
        email: document.getElementById("newAdminEmail").value.trim(),
        password: document.getElementById("newAdminPassword").value,
        confirmPassword: document.getElementById("confirmAdminPassword").value
    };

    if (payload.password !== payload.confirmPassword) {
        alert("Passwords do not match.");
        return;
    }

    const submitBtn = this.querySelector(".save-btn");
    submitBtn.disabled = true;

    try {
        const res = await fetch(`${API_URL}?handler=CreateAdmin`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            alert(data.error || `Failed to create admin (HTTP ${res.status}).`);
            return;
        }

        if (data.user) {
            users.push(data.user);
        }

        closeAddModal();
        displayUsers();
        alert("New Admin account created and saved in SQL Server!");
    } catch (err) {
        console.error(err);
        alert("Network error while creating admin.");
    } finally {
        submitBtn.disabled = false;
    }
});

document.getElementById("userModal").addEventListener("click", function (event) {
    if (event.target === this) closeModal();
});

document.getElementById("addAdminModal").addEventListener("click", function (event) {
    if (event.target === this) closeAddModal();
});

/* Render immediately from server-injected SQL data (fallback to fetch if empty) */
if (users.length > 0) {
    displayUsers();
} else {
    loadUsers();
}