
/* =================================
   LEADFLOW CRM - SETTINGS
================================= */

// CHECK ADMIN LOGIN
async function checkSettingsLogin() {
  try {
    const response = await fetch("/api/me");

    if (!response.ok) {
      window.location.href = "/login.html";
      return false;
    }

    return true;
  } catch (error) {
    window.location.href = "/login.html";
    return false;
  }
}

// LOAD ADMIN PROFILE
async function loadProfile() {
  try {
    const response = await fetch("/api/settings");
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load profile.");
    }

    document.getElementById("fullName").value =
      result.admin.full_name || "";

    document.getElementById("username").value =
      result.admin.username || "";

    document.getElementById("email").value =
      result.admin.email || "";

    document.getElementById("phone").value =
      result.admin.phone || "";
      const sidebarAdminName = document.getElementById("sidebarAdminName");

if (sidebarAdminName) {
  sidebarAdminName.textContent =
    result.admin.full_name && result.admin.full_name !== "Administrator"
      ? result.admin.full_name
      : result.admin.username;
}

  } catch (error) {
    document.getElementById("profileMessage").textContent =
      error.message;
  }
}

// UPDATE PROFILE
document.getElementById("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = document.getElementById("profileMessage");

  const profile = {
    fullName: document.getElementById("fullName").value.trim(),
    username: document.getElementById("username").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim()
  };

  try {
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(profile)
    });

    const result = await response.json();

    message.textContent = result.message;

  } catch (error) {
    message.textContent = "Unable to update profile.";
  }
});

// CHANGE PASSWORD
document.getElementById("passwordForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = document.getElementById("passwordMessage");

  const currentPassword =
    document.getElementById("currentPassword").value;

  const newPassword =
    document.getElementById("newPassword").value;

  const confirmPassword =
    document.getElementById("confirmPassword").value;

  if (newPassword !== confirmPassword) {
    message.textContent = "New passwords do not match.";
    return;
  }

  if (newPassword.length < 8) {
    message.textContent = "Password must contain at least 8 characters.";
    return;
  }

  try {
    const response = await fetch("/api/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        currentPassword,
        newPassword
      })
    });

    const result = await response.json();

    message.textContent = result.message;

    if (result.success) {
      document.getElementById("passwordForm").reset();
    }

  } catch (error) {
    message.textContent = "Unable to change password.";
  }
});

// LOGOUT
const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await fetch("/api/logout", {
        method: "POST"
      });

      window.location.href = "/login.html";
    } catch (error) {
      alert("Unable to logout. Please try again.");
    }
  });
}

// INITIALIZE SETTINGS
(async function initializeSettings() {
  const loggedIn = await checkSettingsLogin();

  if (loggedIn) {
    await loadProfile();
  }
})();
