const activityList = document.getElementById("activityList");
const logoutBtn = document.getElementById("logoutBtn");
const refreshActivitiesBtn = document.getElementById("refreshActivities");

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
    activityList.textContent = "Unable to connect to server.";
    return false;
  }
}

// LOAD ACTIVITIES
async function loadActivities() {
  try {
    activityList.textContent = "Loading activities...";

    const response = await fetch("/api/activities");

    if (!response.ok) {
      throw new Error("Unable to load activities.");
    }
    const data = await response.json();
    const activities = Array.isArray(data) ? data : data.activities || [];

    activityList.replaceChildren();

    if (activities.length === 0) {
      activityList.textContent = "No activities recorded yet.";
      return;
    }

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
    console.error(error);
    activityList.textContent = error.message;
  }
}

// REFRESH ACTIVITIES
refreshActivitiesBtn.addEventListener("click", loadActivities);

// LOGOUT
logoutBtn.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/login.html";
});

// START PAGE
async function startActivityPage() {
  const loggedIn = await checkLogin();

  if (loggedIn) {
    await loadActivities();
  }
}

startActivityPage();
