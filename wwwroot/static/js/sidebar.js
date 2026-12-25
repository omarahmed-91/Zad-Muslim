/* =========================================
   SHARED SIDEBAR TOGGLE
   Click the logo to collapse / expand
========================================= */

(function () {
    var KEY = "zad_sidebar_collapsed";
    var root = document.documentElement;

    function read() {
        try {
            return JSON.parse(localStorage.getItem(KEY)) === true;
        } catch (error) {
            return false;
        }
    }

    function write(value) {
        try {
            localStorage.setItem(KEY, JSON.stringify(value));
        } catch (error) { /* ignore */ }
    }

    // apply the saved state immediately (no flash on page load)
    root.classList.toggle("sidebar-collapsed", read());

    document.addEventListener("DOMContentLoaded", function () {
        var toggle = document.querySelector(".sidebar .logo-container");

        if (toggle) {
            toggle.setAttribute("role", "button");
            toggle.setAttribute("tabindex", "0");
            toggle.setAttribute("title", "Toggle sidebar");
            toggle.setAttribute("aria-label", "Toggle sidebar");
            toggle.setAttribute(
                "aria-expanded",
                String(!root.classList.contains("sidebar-collapsed"))
            );

            var flip = function () {
                var collapsed = root.classList.toggle("sidebar-collapsed");
                toggle.setAttribute("aria-expanded", String(!collapsed));
                write(collapsed);
            };

            toggle.addEventListener("click", flip);

            toggle.addEventListener("keydown", function (event) {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    flip();
                }
            });
        }

        // enable transitions only after the first paint
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                root.classList.add("sidebar-ready");
            });
        });
    });
})();