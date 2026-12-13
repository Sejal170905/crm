
/* =================================
   LEADFLOW CRM - SHARED THEME
================================= */

const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const themeText = document.getElementById("themeText");

function applyTheme(theme) {
  document.body.classList.toggle("dark-mode", theme === "dark");

  if (themeIcon) {
    themeIcon.textContent = theme === "dark" ? "☀" : "☾";
  }

  if (themeText) {
    themeText.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
  }

  localStorage.setItem("leadflow-theme", theme);
}

const savedTheme = localStorage.getItem("leadflow-theme") || "light";
applyTheme(savedTheme);
// LOAD ADMIN NAME IN SIDEBAR
async function loadSidebarAdminName() {
  try {
    const response = await fetch("/api/settings");

    if (!response.ok) return;

    const result = await response.json();

    if (result.success && result.admin) {
      const adminName =
        result.admin.full_name &&
        result.admin.full_name !== "Administrator"
          ? result.admin.full_name
          : result.admin.username;

      const nameElement = document.getElementById("sidebarAdminName");
      const topNameElement = document.getElementById("topProfileName");
      const topIconElement = document.getElementById("topProfileIcon");

      if (nameElement) {
        nameElement.textContent = adminName;
      }

      if (topNameElement) {
        topNameElement.textContent = adminName;
      }

      if (topIconElement) {
        topIconElement.textContent = adminName.charAt(0).toUpperCase();
      }
    }
  } catch (error) {
    console.log("Unable to load administrator name.");
  }
}

loadSidebarAdminName();

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const isDark = document.body.classList.contains("dark-mode");
    applyTheme(isDark ? "light" : "dark");
  });
}
