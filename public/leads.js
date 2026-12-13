
const leadsTable = document.getElementById("leadsTable");
const searchInput = document.getElementById("searchInput");
const filterStatus = document.getElementById("filterStatus");
const filterSource = document.getElementById("filterSource");
const errorMessage = document.getElementById("errorMessage");

let allLeads = [];

// CHECK ADMIN LOGIN
async function checkLogin() {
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

// CREATE TABLE CELL
function createCell(content) {
  const cell = document.createElement("td");
  cell.textContent = content;
  return cell;
}

// LOAD LEADS
async function loadLeads() {
  try {
    const response = await fetch("/api/leads");

    if (!response.ok) {
      throw new Error("Unable to load leads.");
    }

    const data = await response.json();
    allLeads = Array.isArray(data) ? data : (data.leads || []);

    displayLeads();
    errorMessage.textContent = "";
  } catch (error) {
    errorMessage.textContent = error.message;
  }
}

// DISPLAY LEADS
function displayLeads() {
  leadsTable.replaceChildren();

  const search = searchInput.value.toLowerCase().trim();
  const status = filterStatus.value;
  const source = filterSource.value;

  const filteredLeads = allLeads.filter((lead) => {
    const matchesSearch =
      (lead.name || "").toLowerCase().includes(search) ||
      (lead.email || "").toLowerCase().includes(search) ||
      (lead.phone || "").toLowerCase().includes(search);

    const matchesStatus =
      status === "all" || lead.status === status;

    const matchesSource =
      source === "all" ||
      (lead.source || "").toLowerCase() === source.toLowerCase();

    return matchesSearch && matchesStatus && matchesSource;
  });

  if (filteredLeads.length === 0) {
    const row = document.createElement("tr");
    const cell = createCell("No leads found.");
    cell.colSpan = 8;
    row.appendChild(cell);
    leadsTable.appendChild(row);
    return;
  }

  filteredLeads.forEach((lead) => {
    const row = document.createElement("tr");

    // CLIENT DETAILS
    const clientCell = document.createElement("td");
    const clientName = document.createElement("strong");
    clientName.textContent = lead.name || "Unknown";
    clientCell.appendChild(clientName);

    const email = document.createElement("small");
    email.textContent = lead.email || "";
    clientCell.appendChild(document.createElement("br"));
    clientCell.appendChild(email);

    const viewButton = document.createElement("button");
    viewButton.textContent = "View Profile";
    viewButton.type = "button";
    viewButton.addEventListener("click", () => openClientProfile(lead));
    clientCell.appendChild(document.createElement("br"));
    clientCell.appendChild(viewButton);

    row.appendChild(clientCell);

    // PHONE
    row.appendChild(createCell(lead.phone || "-"));

    // SOURCE
    row.appendChild(createCell(lead.source || "-"));

    // STATUS
    const statusCell = document.createElement("td");
    const statusSelect = document.createElement("select");

    ["new", "contacted", "converted"].forEach((statusOption) => {
      const option = document.createElement("option");
      option.value = statusOption;
      option.textContent =
        statusOption.charAt(0).toUpperCase() + statusOption.slice(1);
      statusSelect.appendChild(option);
    });

    statusSelect.value = lead.status || "new";

    statusSelect.addEventListener("change", async () => {
      try {
        const response = await fetch(`/api/leads/${lead.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: statusSelect.value })
        });

        if (!response.ok) throw new Error("Unable to update status.");

        await loadLeads();
      } catch (error) {
        alert(error.message);
      }
    });

    statusCell.appendChild(statusSelect);
    row.appendChild(statusCell);

    // FOLLOW-UP NOTES
    const notesCell = document.createElement("td");
    const notesInput = document.createElement("textarea");
    notesInput.value = lead.notes || "";
    notesInput.placeholder = "Enter notes...";
    notesInput.rows = 2;

    const saveNotes = document.createElement("button");
    saveNotes.textContent = "Save";
    saveNotes.type = "button";

    saveNotes.addEventListener("click", async () => {
      try {
        const response = await fetch(`/api/leads/${lead.id}/notes`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: notesInput.value })
        });

        if (!response.ok) throw new Error("Unable to save notes.");

        alert("Notes saved successfully!");
        await loadLeads();
      } catch (error) {
        alert(error.message);
      }
    });

    notesCell.appendChild(notesInput);
    notesCell.appendChild(saveNotes);
    row.appendChild(notesCell);

    // CREATED DATE
    row.appendChild(createCell(
      lead.created_at
        ? new Date(lead.created_at).toLocaleDateString()
        : "-"
    ));

    // FOLLOW-UP DATE
    const followupCell = document.createElement("td");
    const followupInput = document.createElement("input");
    followupInput.type = "date";
    followupInput.value = lead.follow_up_date
      ? lead.follow_up_date.slice(0, 10)
      : "";

    const saveFollowup = document.createElement("button");
    saveFollowup.textContent = "Save";
    saveFollowup.type = "button";

    saveFollowup.addEventListener("click", async () => {
      try {
        const response = await fetch(`/api/leads/${lead.id}/followup`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ follow_up_date: followupInput.value })
        });

        if (!response.ok) throw new Error("Unable to save follow-up date.");

        alert("Follow-up date saved!");
        await loadLeads();
      } catch (error) {
        alert(error.message);
      }
    });

    followupCell.appendChild(followupInput);
    followupCell.appendChild(saveFollowup);
    row.appendChild(followupCell);

    // ACTIONS
    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.type = "button";

    editButton.addEventListener("click", async () => {
      const name = prompt("Enter client name:", lead.name);
      if (name === null) return;

      const email = prompt("Enter client email:", lead.email);
      if (email === null) return;

      const phone = prompt("Enter client phone:", lead.phone);
      if (phone === null) return;

      try {
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, phone })
        });

        if (!response.ok) throw new Error("Unable to edit client.");

        alert("Client updated successfully!");
        await loadLeads();
      } catch (error) {
        alert(error.message);
      }
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";

    deleteButton.addEventListener("click", async () => {
      if (!confirm("Are you sure you want to delete this client?")) return;

      try {
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "DELETE"
        });

        if (!response.ok) throw new Error("Unable to delete client.");

        alert("Client deleted successfully!");
        await loadLeads();
      } catch (error) {
        alert(error.message);
      }
    });

    actionCell.appendChild(editButton);
    actionCell.appendChild(deleteButton);
    row.appendChild(actionCell);

    leadsTable.appendChild(row);
  });
}

// VIEW CLIENT PROFILE
function openClientProfile(lead) {
  document.getElementById("modalAvatar").textContent =
    (lead.name || "C").charAt(0).toUpperCase();

  document.getElementById("modalClientName").textContent = lead.name || "-";
  document.getElementById("modalClientEmail").textContent = lead.email || "-";
  document.getElementById("modalClientPhone").textContent = lead.phone || "-";
  document.getElementById("modalClientSource").textContent = lead.source || "-";
  document.getElementById("modalClientStatus").textContent = lead.status || "-";

  document.getElementById("modalCreatedDate").textContent =
    lead.created_at ? new Date(lead.created_at).toLocaleDateString() : "-";

  document.getElementById("modalFollowUpDate").textContent =
    lead.follow_up_date || "-";

  document.getElementById("modalClientNotes").textContent = lead.notes || "No notes available.";

  document.getElementById("clientModal").hidden = false;
}

// CLOSE PROFILE
document.getElementById("closeClientModal").addEventListener("click", () => {
  document.getElementById("clientModal").hidden = true;
});

// SEARCH AND FILTERS
searchInput.addEventListener("input", displayLeads);
filterStatus.addEventListener("change", displayLeads);
filterSource.addEventListener("change", displayLeads);

// CLEAR FILTERS
document.getElementById("clearFiltersBtn").addEventListener("click", () => {
  searchInput.value = "";
  filterStatus.value = "all";
  filterSource.value = "all";
  displayLeads();
});

// REFRESH
document.getElementById("refreshBtn").addEventListener("click", loadLeads);

// EXPORT CSV
document.getElementById("exportLeadsBtn").addEventListener("click", () => {
  const headers = [
    "Name", "Email", "Phone", "Source",
    "Status", "Notes", "Created Date", "Follow-up Date"
  ];

  const rows = allLeads.map((lead) => [
    lead.name,
    lead.email,
    lead.phone,
    lead.source,
    lead.status,
    lead.notes,
    lead.created_at,
    lead.follow_up_date
  ]);

  const csv = [headers, ...rows]
    .map(row =>
      row.map(value =>
        `"${String(value || "").replace(/"/g, '""')}"`
      ).join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "LeadFlow-All-Leads.csv";
  link.click();

  URL.revokeObjectURL(url);
});

// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/login.html";
});

// START PAGE
async function startLeadsPage() {
  const loggedIn = await checkLogin();
  if (!loggedIn) return;

  await loadLeads();
}

startLeadsPage();
