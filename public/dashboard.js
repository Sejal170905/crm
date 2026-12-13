const leadsTable = document.getElementById("leadsTable");
const searchInput = document.getElementById("searchInput");
const filterStatus = document.getElementById("filterStatus");
const filterSource = document.getElementById("filterSource");
const errorMessage = document.getElementById("errorMessage");

let allLeads = [];
let leadChart = null;
let sourceChart = null;

// ===============================
// CHECK ADMIN LOGIN
// ===============================

async function checkLogin() {
  try {
    const response = await fetch("/api/me");

    if (!response.ok) {
      window.location.href = "/login.html";
      return false;
    }

    return true;
  } catch (error) {
    errorMessage.textContent = "Unable to connect to server.";
    return false;
  }
}

// ===============================
// UPDATE GROWTH INDICATORS
// ===============================

function updateGrowthIndicator(elementId, percentage) {
  const element = document.getElementById(elementId);

  if (!element) return;

  element.classList.remove("positive", "negative", "neutral");

  if (percentage === null || percentage === undefined) {
    element.textContent = "New";
    element.classList.add("neutral");
    return;
  }

  const value = Number(percentage);

  if (!Number.isFinite(value)) {
    element.textContent = "--";
    element.classList.add("neutral");
    return;
  }

  if (value > 0) {
    element.textContent = "↑ " + value + "%";
    element.classList.add("positive");
  } else if (value < 0) {
    element.textContent = "↓ " + Math.abs(value) + "%";
    element.classList.add("negative");
  } else {
    element.textContent = "0%";
    element.classList.add("neutral");
  }
}

// ===============================
// LOAD DASHBOARD STATISTICS
// ===============================

async function loadStats() {
  const response = await fetch("/api/stats");

  if (!response.ok) {
    throw new Error("Unable to load statistics.");
  }

  const stats = await response.json();

  const total = Number(stats.total) || 0;
  const newLeads = Number(stats.newLeads) || 0;
  const contacted = Number(stats.contacted) || 0;
  const converted = Number(stats.converted) || 0;

  // UPDATE OVERVIEW CARDS

  document.getElementById("totalLeads").textContent = total;
  document.getElementById("newLeads").textContent = newLeads;
  document.getElementById("contactedLeads").textContent = contacted;
  document.getElementById("convertedLeads").textContent = converted;

  // UPDATE GROWTH INDICATORS

  const growth = stats.growth || {};

  updateGrowthIndicator("totalLeadsGrowth", growth.total);
  updateGrowthIndicator("newLeadsGrowth", growth.newLeads);
  updateGrowthIndicator("contactedLeadsGrowth", growth.contacted);
  updateGrowthIndicator("convertedLeadsGrowth", growth.converted);

  // UPDATE LEAD CONVERSION FUNNEL

  document.getElementById("funnelNew").textContent = newLeads;
  document.getElementById("funnelContacted").textContent = contacted;
  document.getElementById("funnelConverted").textContent = converted;

  // REMINDER COUNTS

  const overdue = document.getElementById("overdueReminders");
  const today = document.getElementById("todayReminders");
  const upcoming = document.getElementById("upcomingReminders");

  if (overdue) overdue.textContent = Number(stats.overdue) || 0;
  if (today) today.textContent = Number(stats.dueToday) || 0;
  if (upcoming) upcoming.textContent = Number(stats.upcoming) || 0;

  // CONVERSION RATE

  const conversionElement = document.getElementById("conversionRate");

  if (conversionElement) {
    conversionElement.textContent =
      (total > 0 ? ((converted / total) * 100).toFixed(1) : "0") + "%";
  }

  // ACTIVE LEADS

  const activeElement = document.getElementById("activeLeads");

  if (activeElement) {
    activeElement.textContent = newLeads + contacted;
  }

  // LEAD STATUS ANALYTICS CHART

  const canvas = document.getElementById("leadChart");

  if (canvas && typeof Chart !== "undefined") {
    const chartData = [newLeads, contacted, converted];

    if (leadChart) {
      leadChart.data.datasets[0].data = chartData;
      leadChart.update();
    } else {
      leadChart = new Chart(canvas, {
        type: "doughnut",
        data: {
          labels: ["New", "Contacted", "Converted"],
          datasets: [
            {
              data: chartData,
              backgroundColor: ["#222222", "#777777", "#bdbdbd"],
              borderWidth: 2,
              borderColor: "#ffffff"
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom"
            }
          }
        }
      });
    }
  }
}


// ===============================
// CREATE TABLE CELL
// ===============================

function createCell(text) {
  const td = document.createElement("td");
  td.textContent = text || "-";
  return td;
}

// ===============================
// LOAD CLIENT LEADS
// ===============================
async function loadLeads() {
  const response = await fetch("/api/leads");

  if (!response.ok) {
    throw new Error("Unable to load leads.");
  }

  allLeads = await response.json();

  displayLeads();
  loadSourceChart();
}
 // ===============================
 // LEAD SOURCE ANALYTICS
 // ===============================

async function loadSourceChart() {
  const canvas = document.getElementById("sourceChart");

  if (!canvas || typeof Chart === "undefined") return;

  const sourceCounts = {};

  allLeads.forEach(lead => {
    const source = lead.source || "Unknown";
    sourceCounts[source] = (sourceCounts[source] || 0) + 1;
  });

  const labels = Object.keys(sourceCounts);
  const values = Object.values(sourceCounts);

  if (sourceChart) {
    sourceChart.destroy();
  }

  sourceChart = new Chart(canvas, {
    type: "pie",
    data: {
      labels: labels,
      datasets: [{
        data: values,
        backgroundColor: [
          "#222222",
          "#555555",
          "#888888",
          "#bbbbbb",
          "#dddddd"
        ],
        borderColor: "#ffffff",
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom"
        }
      }
    }
  });
}

// ===============================
// LOAD FOLLOW-UP REMINDERS
// ===============================

async function loadReminders() {
  const reminderList = document.getElementById("reminderList");

  if (!reminderList) return;

  try {
    reminderList.textContent = "Loading reminders...";

    const response = await fetch("/api/reminders");

    if (!response.ok) {
      throw new Error("Unable to load reminders.");
    }

    const data = await response.json();
    const reminders = data.reminders || [];

    // BROWSER NOTIFICATIONS

    if ("Notification" in window && Notification.permission === "granted") {
      const urgentReminders = reminders.filter(
        (reminder) =>
          reminder.reminder_type === "overdue" ||
          reminder.reminder_type === "today",
      );

      urgentReminders.forEach((reminder) => {
        const notificationKey =
          "leadflow-reminder-" + reminder.id + "-" + reminder.reminder_type;

        if (!sessionStorage.getItem(notificationKey)) {
          new Notification("LeadFlow CRM - Follow-up Reminder", {
            body: `${reminder.name}: ${
              reminder.reminder_type === "overdue"
                ? "Follow-up is overdue!"
                : "Follow-up is due today!"
            }`,
          });

          sessionStorage.setItem(notificationKey, "shown");
        }
      });
    }

    // SIDEBAR NOTIFICATION BADGE

    const reminderBadge = document.getElementById("reminderBadge");

    if (reminderBadge) {
      const attentionCount = reminders.filter(
        (reminder) =>
          reminder.reminder_type === "overdue" ||
          reminder.reminder_type === "today",
      ).length;

      reminderBadge.textContent = attentionCount;
    }

    reminderList.replaceChildren();

    if (reminders.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No follow-up reminders found.";
      reminderList.appendChild(empty);
      return;
    }

    reminders.forEach((reminder) => {
      const item = document.createElement("div");
      item.className = "reminder-item";

      const details = document.createElement("div");

      const name = document.createElement("strong");
      name.textContent = reminder.name || "Unnamed client";

      const email = document.createElement("p");
      email.textContent = reminder.email || "-";

      const date = document.createElement("p");
      date.textContent = "Follow-up date: " + reminder.follow_up_date;

      details.append(name, email, date);

      const tag = document.createElement("span");
      tag.className = "reminder-tag";

      if (reminder.reminder_type === "overdue") {
        tag.textContent = "Overdue";
      } else if (reminder.reminder_type === "today") {
        tag.textContent = "Due Today";
      } else {
        tag.textContent = "Upcoming";
      }

      item.append(details, tag);
      reminderList.appendChild(item);
    });
  } catch (error) {
    console.error("Reminder error:", error);
    reminderList.textContent = error.message;
  }
}

// ===============================
// LOAD CLIENT ACTIVITY TIMELINE
// ===============================

async function loadActivities() {
  const activityList = document.getElementById("activityList");

  if (!activityList) return;

  try {
    activityList.textContent = "Loading activities...";

    const response = await fetch("/api/activities");

    if (!response.ok) {
      throw new Error("Unable to load activities.");
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error("Activity data could not be loaded.");
    }

    const activities = data.activities || [];

    if (activities.length === 0) {
      activityList.textContent = "No activities recorded yet.";
      return;
    }

    activityList.replaceChildren();

    activities.forEach((activity) => {
      let icon = "✓";

      switch (activity.activity_type) {
        case "created":
          icon = "＋";
          break;
        case "status_updated":
          icon = "↻";
          break;
        case "edited":
          icon = "✎";
          break;
        case "followup_updated":
          icon = "📅";
          break;
      }

      
const item = document.createElement("div");
item.className = "activity-item";

const iconElement = document.createElement("span");
iconElement.className = "activity-icon";
iconElement.textContent = icon;

const content = document.createElement("div");
content.className = "activity-content";

const heading = document.createElement("h4");
heading.textContent = activity.description || "Activity updated";

const client = document.createElement("p");
client.textContent = activity.client_name || "Client";

const date = document.createElement("small");

date.textContent = activity.created_at
  ? new Date(activity.created_at.replace(" ", "T") + "Z").toLocaleString()
  : "";

content.append(heading, client, date);
item.append(iconElement, content);
activityList.appendChild(item);

    });
  } catch (error) {
    console.error("Activity timeline error:", error);
    activityList.textContent = error.message;
  }
}

// ===============================
// DISPLAY CLIENT LEADS
// ===============================

function displayLeads() {
  leadsTable.replaceChildren();

  const search = searchInput.value.toLowerCase();
  const filter = filterStatus.value;

  const filteredLeads = allLeads.filter((lead) => {
    const search = searchInput.value.toLowerCase().trim();
    const filter = filterStatus.value;
    const source = filterSource.value;

    const matchesSearch =
      (lead.name || "").toLowerCase().includes(search) ||
      (lead.email || "").toLowerCase().includes(search) ||
      (lead.phone || "").toLowerCase().includes(search);

    const matchesStatus = filter === "all" || lead.status === filter;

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

    const name = document.createElement("strong");
    name.textContent = lead.name || "-";

    const email = document.createElement("div");
    email.textContent = lead.email || "-";

    clientCell.append(name, email);

    const viewButton = document.createElement("button");
    viewButton.textContent = "View Profile";
    viewButton.className = "view-profile-btn";

    viewButton.addEventListener("click", () => {
      openClientProfile(lead);
    });

    clientCell.appendChild(viewButton);
    row.appendChild(clientCell);

    // PHONE AND SOURCE

    row.appendChild(createCell(lead.phone));
    row.appendChild(createCell(lead.source));

    // STATUS

    const statusCell = document.createElement("td");
    const statusSelect = document.createElement("select");

    ["new", "contacted", "converted"].forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status.charAt(0).toUpperCase() + status.slice(1);
      statusSelect.appendChild(option);
    });

    statusSelect.value = lead.status;
    statusSelect.className = `status-${lead.status}`;

    statusSelect.addEventListener("change", async () => {
      const previousStatus = lead.status;
      statusSelect.disabled = true;

      try {
        const response = await fetch(`/api/leads/${lead.id}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: statusSelect.value,
          }),
        });

        if (!response.ok) {
          throw new Error("Status update failed.");
        }

        lead.status = statusSelect.value;
        await refreshDashboard();
      } catch (error) {
        alert(error.message);
        statusSelect.value = previousStatus;
      } finally {
        statusSelect.disabled = false;
      }
    });

    statusCell.appendChild(statusSelect);
    row.appendChild(statusCell);

    // FOLLOW-UP NOTES

    const notesCell = document.createElement("td");
    const notesInput = document.createElement("textarea");

    notesInput.value = lead.notes || "";
    notesInput.placeholder = "Add follow-up notes...";

    const saveButton = document.createElement("button");
    saveButton.textContent = "Save Note";
    saveButton.className = "note-save";

    saveButton.addEventListener("click", async () => {
      saveButton.disabled = true;

      try {
        const response = await fetch(`/api/leads/${lead.id}/notes`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            notes: notesInput.value,
          }),
        });

        if (!response.ok) {
          throw new Error("Could not save notes.");
        }

        lead.notes = notesInput.value;
        alert("Follow-up notes saved!");
      } catch (error) {
        alert(error.message);
      } finally {
        saveButton.disabled = false;
      }
    });

    notesCell.append(notesInput, saveButton);
    row.appendChild(notesCell);

    // CREATED DATE

    row.appendChild(
      createCell(
        lead.created_at
          ? new Date(lead.created_at + " UTC").toLocaleDateString()
          : "-",
      ),
    );

    // FOLLOW-UP DATE

    const followUpCell = document.createElement("td");
    const followUpInput = document.createElement("input");

    followUpInput.type = "date";
    followUpInput.value = lead.follow_up_date || "";

    const followUpButton = document.createElement("button");
    followUpButton.textContent = "Save Date";
    followUpButton.className = "note-save";

    followUpButton.addEventListener("click", async () => {
      followUpButton.disabled = true;

      try {
        const response = await fetch(`/api/leads/${lead.id}/followup`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            follow_up_date: followUpInput.value || null,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not save follow-up date.");
        }

        lead.follow_up_date = followUpInput.value || null;

        alert("Follow-up date saved successfully!");
        await refreshDashboard();
      } catch (error) {
        alert(error.message);
      } finally {
        followUpButton.disabled = false;
      }
    });

    followUpCell.append(followUpInput, followUpButton);
    row.appendChild(followUpCell);

    // EDIT AND DELETE

    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit-btn";

    editButton.addEventListener("click", async () => {
      const newName = prompt("Enter client name:", lead.name);
      if (newName === null) return;

      const newEmail = prompt("Enter client email:", lead.email);
      if (newEmail === null) return;

      const newPhone = prompt("Enter client phone:", lead.phone || "");
      if (newPhone === null) return;

      const updatedName = newName.trim();
      const updatedEmail = newEmail.trim();
      const updatedPhone = newPhone.trim();

      if (!updatedName || !updatedEmail) {
        alert("Name and email cannot be empty.");
        return;
      }

      editButton.disabled = true;

      try {
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: updatedName,
            email: updatedEmail,
            phone: updatedPhone,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to update client.");
        }

        alert("Client updated successfully!");
        await refreshDashboard();
      } catch (error) {
        alert(error.message);
      } finally {
        editButton.disabled = false;
      }
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-btn";

    deleteButton.addEventListener("click", async () => {
      if (!confirm(`Are you sure you want to delete ${lead.name}?`)) {
        return;
      }

      deleteButton.disabled = true;

      try {
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "DELETE",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to delete lead.");
        }

        alert("Lead deleted successfully!");
        await refreshDashboard();
      } catch (error) {
        alert(error.message);
        deleteButton.disabled = false;
      }
    });

    actionCell.append(editButton, deleteButton);
    row.appendChild(actionCell);

    leadsTable.appendChild(row);
  });
}

// ===============================
// CLIENT PROFILE POPUP
// ===============================

function openClientProfile(lead) {
  document.getElementById("modalAvatar").textContent = (lead.name || "C")
    .charAt(0)
    .toUpperCase();

  document.getElementById("modalClientName").textContent = lead.name || "-";
  document.getElementById("modalClientEmail").textContent = lead.email || "-";
  document.getElementById("modalClientPhone").textContent = lead.phone || "-";
  document.getElementById("modalClientSource").textContent = lead.source || "-";
  document.getElementById("modalClientStatus").textContent = lead.status || "-";

  document.getElementById("modalCreatedDate").textContent = lead.created_at
    ? new Date(lead.created_at + " UTC").toLocaleDateString()
    : "-";

  document.getElementById("modalFollowUpDate").textContent =
    lead.follow_up_date || "-";

  document.getElementById("modalClientNotes").textContent =
    lead.notes || "No notes added.";

  document.getElementById("clientModal").hidden = false;
}

document.getElementById("closeClientModal").addEventListener("click", () => {
  document.getElementById("clientModal").hidden = true;
});

document.getElementById("clientModal").addEventListener("click", (event) => {
  if (event.target.id === "clientModal") {
    event.currentTarget.hidden = true;
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.getElementById("clientModal").hidden = true;
  }
});

// ===============================
// BROWSER FOLLOW-UP NOTIFICATIONS
// ===============================

async function enableReminderNotifications() {
  if (!("Notification" in window)) {
    alert("Your browser does not support notifications.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    alert("Follow-up notifications enabled successfully!");
  } else {
    alert("Notification permission was not granted.");
  }
}

// ===============================
// REFRESH DASHBOARD
// ===============================

async function refreshDashboard() {
  errorMessage.textContent = "";

  try {
    const authenticated = await checkLogin();

    if (!authenticated) return;

    await Promise.all([
      loadStats(),
      loadLeads(),
      loadReminders(),
      loadActivities(),
    ]);
  } catch (error) {
    errorMessage.textContent = error.message;
    console.error("Dashboard loading error:", error);
  }
}
// ===============================
// SEARCH AND FILTER
// ===============================

searchInput.addEventListener("input", displayLeads);
filterStatus.addEventListener("change", displayLeads);
filterSource.addEventListener("change", displayLeads);

document.getElementById("clearFiltersBtn").addEventListener("click", () => {
  searchInput.value = "";
  filterStatus.value = "all";
  filterSource.value = "all";
  displayLeads();
});
// ===============================
// REFRESH BUTTON
// ===============================

document
  .getElementById("refreshBtn")
  .addEventListener("click", refreshDashboard);

// ===============================
// LOGOUT
// ===============================

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/logout", {
      method: "POST",
    });

    if (response.ok) {
      window.location.href = "/login.html";
    } else {
      alert("Unable to logout. Please try again.");
    }
  } catch (error) {
    alert("Server connection failed.");
  }
});

// ===============================
// ADD NEW CLIENT
// ===============================

const addClientForm = document.getElementById("addClientForm");

addClientForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("clientName").value.trim();
  const email = document.getElementById("clientEmail").value.trim();
  const phone = document.getElementById("clientPhone").value.trim();
  const message = document.getElementById("addClientMessage");

  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        phone,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to add client.");
    }

    message.textContent = "Client added successfully!";
    message.style.color = "green";

    addClientForm.reset();

    await refreshDashboard();
  } catch (error) {
    message.textContent = error.message;
    message.style.color = "red";
  }
});

// ===============================
// ENABLE NOTIFICATIONS BUTTON
// ===============================

const enableNotificationsBtn = document.getElementById(
  "enableNotificationsBtn",
);

if (enableNotificationsBtn) {
  enableNotificationsBtn.addEventListener("click", () => {
    enableReminderNotifications();
  });
}

// ===============================
// REFRESH ACTIVITY BUTTON
// ===============================

const refreshActivitiesBtn = document.getElementById("refreshActivities");

if (refreshActivitiesBtn) {
  refreshActivitiesBtn.addEventListener("click", () => {
    loadActivities();
  });
}
// START DASHBOARD
refreshDashboard();

// AUTO REFRESH DASHBOARD EVERY 30 SECONDS
setInterval(() => {
  refreshDashboard();
}, 30000);

// ===============================
// EXPORT LEADS TO CSV
// ===============================

const exportLeadsBtn = document.getElementById("exportLeadsBtn");

if (exportLeadsBtn) {
  exportLeadsBtn.addEventListener("click", () => {
    if (!allLeads || allLeads.length === 0) {
      alert("No leads available to export.");
      return;
    }

    const headers = [
      "Client Name",
      "Email",
      "Phone",
      "Source",
      "Status",
      "Notes",
      "Created Date",
      "Follow-up Date",
    ];

    const csvRows = [
      headers,
      ...allLeads.map((lead) => [
        lead.name,
        lead.email,
        lead.phone,
        lead.source,
        lead.status,
        lead.notes,
        lead.created_at,
        lead.follow_up_date,
      ]),
    ];

    const csvContent = csvRows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "LeadFlow_CRM_Leads.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    alert("Leads exported successfully!");
  });
}
