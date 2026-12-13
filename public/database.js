
/* =================================
   LEADFLOW CRM - DATABASE MANAGEMENT
================================= */

const leadsTable = document.getElementById("databaseLeadsTable");
const totalLeads = document.getElementById("databaseTotalLeads");
const adminName = document.getElementById("databaseAdminName");
const databaseMessage = document.getElementById("databaseMessage");

// CHECK LOGIN
async function checkDatabaseLogin() {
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

// LOAD DATABASE INFORMATION
async function loadDatabase() {
  try {
    const [leadsResponse, settingsResponse] = await Promise.all([
      fetch("/api/leads"),
      fetch("/api/settings")
    ]);

    if (!leadsResponse.ok || !settingsResponse.ok) {
      throw new Error("Unable to load database information.");
    }

    const leads = await leadsResponse.json();
    const settings = await settingsResponse.json();

    const admin = settings.admin;

    totalLeads.textContent = leads.length;

    adminName.textContent =
      admin.full_name &&
      admin.full_name !== "Administrator"
        ? admin.full_name
        : admin.username;
        document.getElementById("databaseAdminEmail").textContent =
  "Email: " + (admin.email || "Not added");

document.getElementById("databaseAdminPhone").textContent =
  "Phone: " + (admin.phone || "Not added");

    if (leads.length === 0) {
      leadsTable.innerHTML = `
        <tr>
          <td colspan="5">No client records found.</td>
        </tr>
      `;
      return;
    }

    leadsTable.innerHTML = leads.map(lead => `
      <tr>
        <td>${escapeHTML(lead.id)}</td>
        <td>${escapeHTML(lead.name)}</td>
        <td>${escapeHTML(lead.email)}</td>
        <td>${escapeHTML(lead.phone || "-")}</td>
        <td>${escapeHTML(lead.status)}</td>
      </tr>
    `).join("");

    window.databaseLeads = leads;

  } catch (error) {
    databaseMessage.textContent = error.message;
    leadsTable.innerHTML = `
      <tr>
        <td colspan="5">Unable to load records.</td>
      </tr>
    `;
  }
}

// SAFELY DISPLAY DATABASE TEXT
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// EXPORT CLIENTS TO CSV
document.getElementById("exportDatabaseBtn")
  .addEventListener("click", () => {

    const leads = window.databaseLeads || [];

    if (leads.length === 0) {
      databaseMessage.textContent = "No client records available to export.";
      return;
    }

    const headers = [
      "ID",
      "Name",
      "Email",
      "Phone",
      "Source",
      "Status",
      "Notes",
      "Follow-up Date",
      "Created At"
    ];

    function csvCell(value) {
      let text = String(value ?? "");

      // Prevent spreadsheet formula execution
      if (/^[\s]*[=+\-@\t\r]/.test(text)) {
        text = "'" + text;
      }

      return '"' + text.replace(/"/g, '""') + '"';
    }

    const rows = leads.map(lead => [
      lead.id,
      lead.name,
      lead.email,
      lead.phone,
      lead.source,
      lead.status,
      lead.notes,
      lead.follow_up_date,
      lead.created_at
    ]);

    const csv = [
      headers,
      ...rows
    ].map(row => row.map(csvCell).join(",")).join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "LeadFlow-Client-Backup.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    databaseMessage.textContent =
      "Client data exported successfully!";
  });

// LOGOUT
document.getElementById("logoutBtn")
  .addEventListener("click", async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
      window.location.href = "/login.html";
    } catch (error) {
      alert("Unable to logout. Please try again.");
    }
  });// DOWNLOAD FULL DATABASE BACKUP
document.getElementById("backupDatabaseBtn")
  .addEventListener("click", async () => {
    try {
      databaseMessage.textContent = "Creating database backup...";

      const response = await fetch("/api/database-backup");

      if (!response.ok) {
        throw new Error("Unable to create database backup.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "LeadFlow-Database-Backup.db";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      databaseMessage.textContent =
        "Full database backup downloaded successfully!";
    } catch (error) {
      databaseMessage.textContent = error.message;
    }
  });
// INITIALIZE PAGE
(async function initializeDatabase() {
  const loggedIn = await checkDatabaseLogin();

  if (loggedIn) {
    await loadDatabase();
  }
})();
