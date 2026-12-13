
const remindersList = document.getElementById("remindersList");
const upcomingCount = document.getElementById("upcomingCount");
const overdueCount = document.getElementById("overdueCount");
const logoutBtn = document.getElementById("logoutBtn");
const reminderSearch = document.getElementById("reminderSearch");
const reminderFilter = document.getElementById("reminderFilter");
const refreshReminders = document.getElementById("refreshReminders");

let allReminders = [];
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
// LOAD REMINDERS
async function loadReminders() {
  try {
    remindersList.textContent = "Loading reminders...";

    const response = await fetch("/api/reminders");

    if (!response.ok) {
      throw new Error("Unable to load reminders.");
    }

    const data = await response.json();

    allReminders = Array.isArray(data)
      ? data
      : data.reminders || [];

    renderReminders();

  } catch (error) {
    console.error(error);
    remindersList.textContent = error.message;
  }
}

// DISPLAY AND FILTER REMINDERS
function renderReminders() {
  remindersList.replaceChildren();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let upcoming = 0;
  let overdue = 0;

  allReminders.forEach((reminder) => {
    const date = new Date(
      String(reminder.follow_up_date || "").replace(" ", "T")
    );

    if (!Number.isNaN(date.getTime())) {
      date.setHours(0, 0, 0, 0);

      if (date < today) {
        overdue++;
      } else {
        upcoming++;
      }
    }
  });

  upcomingCount.textContent = upcoming;
  overdueCount.textContent = overdue;

  const searchText = reminderSearch.value.toLowerCase().trim();
  const filterValue = reminderFilter.value;

  const filteredReminders = allReminders.filter((reminder) => {
    const name = (reminder.name || "").toLowerCase();
    const phone = (reminder.phone || "").toLowerCase();

    const matchesSearch =
      name.includes(searchText) || phone.includes(searchText);

    const date = new Date(
      String(reminder.follow_up_date || "").replace(" ", "T")
    );

    date.setHours(0, 0, 0, 0);

    let matchesFilter = true;

    if (filterValue === "upcoming") {
      matchesFilter = !Number.isNaN(date.getTime()) && date >= today;
    } else if (filterValue === "overdue") {
      matchesFilter = !Number.isNaN(date.getTime()) && date < today;
    }

    return matchesSearch && matchesFilter;
  });

  if (filteredReminders.length === 0) {
    remindersList.textContent = "No matching reminders found.";
    return;
  }

  filteredReminders.forEach((reminder) => {
    const date = new Date(
      String(reminder.follow_up_date || "").replace(" ", "T")
    );

    const item = document.createElement("div");
    item.className = "reminder-item";

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = reminder.name || "Unknown Client";

    const phone = document.createElement("p");
    phone.textContent = reminder.phone || "No phone number";

    const dateText = document.createElement("p");
    dateText.textContent = reminder.follow_up_date || "No date";

    details.append(name, phone, dateText);

    const status = document.createElement("span");

    if (Number.isNaN(date.getTime())) {
      status.textContent = "Invalid date";
      status.className = "reminder-tag";
    } else if (date < today) {
      status.textContent = "Overdue";
      status.className = "reminder-tag reminder-overdue";
    } else {
      status.textContent = "Upcoming";
      status.className = "reminder-tag";
    }

    item.append(details, status);
    remindersList.appendChild(item);
  });
}
// SEARCH REMINDERS
reminderSearch.addEventListener("input", renderReminders);

// FILTER REMINDERS
reminderFilter.addEventListener("change", renderReminders);

// REFRESH REMINDERS
refreshReminders.addEventListener("click", loadReminders);
// LOGOUT
logoutBtn.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/login.html";
});

// START
async function startReminders() {
  const loggedIn = await checkLogin();

  if (loggedIn) {
    await loadReminders();
  }
}

startReminders();
