document.addEventListener("DOMContentLoaded", () => {

    /* ==============================
       Current Date
    ============================== */
    const dateNode = document.getElementById("todayDate");
    if (dateNode) {
        dateNode.textContent = new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(new Date());
    }

    /* ==============================
       Daily Goals (Synced with SQL Server WORSHIP_GOAL)
    ============================== */
    const goalChecklist = document.getElementById("goalChecklist");
    const goalCount = document.getElementById("goalCount");
    const goalsProgressBar = document.getElementById("goalsProgressBar");
    const kpiCompletedGoals = document.getElementById("kpiCompletedGoals");

    const addGoalBtn = document.getElementById("addGoalBtn");
    const goalModal = document.getElementById("goalModal");
    const goalForm = document.getElementById("goalForm");
    const goalTitle = document.getElementById("goalTitle");
    const goalDescription = document.getElementById("goalDescription");
    const cancelGoalBtn = document.getElementById("cancelGoalBtn");

    let dailyGoals = [];

    function updateGoalProgress() {
        const total = dailyGoals.length;
        const completed = dailyGoals.filter(g => g.completed).length;
        const percentage = total === 0 ? 0 : (completed / total) * 100;

        if (goalCount) {
            goalCount.textContent = `${completed} / ${total} Completed`;
        }
        if (goalsProgressBar) {
            goalsProgressBar.style.width = `${percentage}%`;
        }
        if (kpiCompletedGoals) {
            kpiCompletedGoals.textContent = String(completed);
        }
    }

    function renderGoals() {
        if (!goalChecklist) return;
        goalChecklist.innerHTML = "";

        if (!dailyGoals.length) {
            const empty = document.createElement("p");
            empty.className = "empty-goals";
            empty.textContent = "No goals saved yet. Hover here and press + Add.";
            goalChecklist.appendChild(empty);
            updateGoalProgress();
            return;
        }

        dailyGoals.forEach(goal => {
            const label = document.createElement("label");
            label.className = "goal-item";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = Boolean(goal.completed);

            checkbox.addEventListener("change", async () => {
                const previous = goal.completed;
                checkbox.disabled = true;

                try {
                    const res = await fetch("/Home?handler=ToggleGoal", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ worshipId: goal.worshipId })
                    });

                    if (!res.ok) throw new Error("Failed to update goal");

                    const data = await res.json();
                    goal.completed = Boolean(data.completed);
                    goal.status = data.status;
                    renderGoals();
                } catch (err) {
                    console.error(err);
                    goal.completed = previous;
                    checkbox.checked = previous;
                    alert("Couldn't update the goal in database. Please try again.");
                } finally {
                    checkbox.disabled = false;
                }
            });

            const customCheck = document.createElement("span");
            customCheck.className = "custom-check";

            const copy = document.createElement("span");
            copy.className = "goal-copy";

            const title = document.createElement("b");
            title.textContent = goal.title;

            const description = document.createElement("small");
            description.textContent = goal.description || "Daily personal goal";

            copy.append(title, description);

            const tag = document.createElement("span");
            tag.className = goal.completed ? "goal-tag done" : "goal-tag";
            tag.textContent = goal.completed ? "Completed" : "Pending";

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "delete-goal-btn";
            deleteBtn.textContent = "×";
            deleteBtn.title = "Delete goal";
            deleteBtn.setAttribute("aria-label", "Delete goal");

            deleteBtn.addEventListener("click", async event => {
                event.preventDefault();
                event.stopPropagation();

                deleteBtn.disabled = true;

                try {
                    const res = await fetch("/Home?handler=DeleteGoal", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ worshipId: goal.worshipId })
                    });

                    if (!res.ok) throw new Error("Failed to delete goal");

                    dailyGoals = dailyGoals.filter(g => g.worshipId !== goal.worshipId);
                    renderGoals();
                } catch (err) {
                    console.error(err);
                    deleteBtn.disabled = false;
                    alert("Couldn't delete the goal from database. Please try again.");
                }
            });

            label.append(checkbox, customCheck, copy, tag, deleteBtn);
            goalChecklist.appendChild(label);
        });

        updateGoalProgress();
    }

    async function loadGoalsFromSql() {
        if (!goalChecklist) return;

        try {
            const res = await fetch("/Home?handler=Goals", { cache: "no-store" });
            if (!res.ok) throw new Error("Failed to load goals");

            const data = await res.json();
            dailyGoals = Array.isArray(data.goals) ? data.goals : [];
            renderGoals();
        } catch (err) {
            console.error(err);
            goalChecklist.innerHTML = `<p class="empty-goals">Couldn't load goals from SQL Server.</p>`;
        }
    }

    function openGoalModal() {
        goalModal?.classList.add("active");
        goalTitle?.focus();
    }

    function closeGoalModal() {
        goalModal?.classList.remove("active");
        goalForm?.reset();
    }

    addGoalBtn?.addEventListener("click", openGoalModal);
    cancelGoalBtn?.addEventListener("click", closeGoalModal);

    goalModal?.addEventListener("click", event => {
        if (event.target === goalModal) closeGoalModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && goalModal?.classList.contains("active")) {
            closeGoalModal();
        }
    });

    goalForm?.addEventListener("submit", async event => {
        event.preventDefault();

        const title = goalTitle.value.trim();
        const description = goalDescription.value.trim();
        if (!title) return;

        const submitBtn = goalForm.querySelector(".modal-save-btn");
        if (submitBtn) submitBtn.disabled = true;

        try {
            const res = await fetch("/Home?handler=AddGoal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, description })
            });

            if (!res.ok) throw new Error("Failed to add goal");

            const newGoal = await res.json();
            dailyGoals.unshift(newGoal);
            renderGoals();
            closeGoalModal();
        } catch (err) {
            console.error(err);
            alert("Couldn't save the goal to SQL Server. Please try again.");
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    loadGoalsFromSql();

    /* ==============================
       Activity and Charts Tabs (Real SQL Data)
    ============================== */
    const tabs = [...document.querySelectorAll(".insight-tab")];
    const panels = [...document.querySelectorAll(".insight-panel")];
    const goalsArea = document.querySelector(".goals-area");

    let chartInstance = null;

    function renderChart() {
        const canvas = document.getElementById("weeklyChart");
        if (!canvas || typeof Chart === "undefined") return;

        if (chartInstance) {
            chartInstance.resize();
            return;
        }

        const labels = Array.isArray(window.homeWeeklyLabels)
            ? window.homeWeeklyLabels
            : [];
        const sessionsData = Array.isArray(window.homeWeeklySessions)
            ? window.homeWeeklySessions
            : [];
        const goalsData = Array.isArray(window.homeWeeklyCompletedGoals)
            ? window.homeWeeklyCompletedGoals
            : [];

        chartInstance = new Chart(canvas, {
            type: "bar",
            data: {
                labels,
                datasets: [
                    {
                        label: "Quran Sessions",
                        data: sessionsData,
                        backgroundColor: "rgba(212, 180, 92, 0.78)",
                        borderColor: "#dfc57e",
                        borderWidth: 1,
                        borderRadius: 6,
                        maxBarThickness: 24
                    },
                    {
                        label: "Completed Goals",
                        data: goalsData,
                        backgroundColor: "rgba(52, 152, 118, 0.78)",
                        borderColor: "#58c49f",
                        borderWidth: 1,
                        borderRadius: 6,
                        maxBarThickness: 24
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        labels: {
                            color: "#cfd8d2",
                            font: { family: "Cairo", size: 11 }
                        }
                    },
                    tooltip: {
                        titleFont: { family: "Cairo" },
                        bodyFont: { family: "Cairo" }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: "#b8c2b9",
                            font: { family: "Cairo", size: 10 }
                        },
                        grid: { display: false }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: "#9eaca1",
                            precision: 0,
                            font: { family: "Cairo", size: 10 }
                        },
                        grid: { color: "rgba(255,255,255,.08)" }
                    }
                }
            }
        });
    }

    tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            const targetId = tab.dataset.panel;

            tabs.forEach(item => item.classList.toggle("active", item === tab));
            panels.forEach(panel => panel.classList.toggle("active", panel.id === targetId));

            goalsArea?.classList.toggle("activity-open", targetId === "activityPanel");
            goalsArea?.classList.toggle("charts-open", targetId === "chartsPanel");

            if (targetId === "chartsPanel") {
                renderChart();
                requestAnimationFrame(() => chartInstance?.resize());
            }
        });
    });

});