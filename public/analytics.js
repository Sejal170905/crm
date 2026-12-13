
let allLeads = [];
let leadChart = null;
let sourceChart = null;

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

// LOAD LEADS
async function loadLeads() {
  const response = await fetch("/api/leads");

  if (!response.ok) {
    throw new Error("Unable to load leads.");
  }

  const data = await response.json();

  allLeads = Array.isArray(data)
    ? data
    : (data.leads || []);

  loadLeadChart();
  loadSourceChart();
}

// LOAD STATISTICS
async function loadStats() {
  const response = await fetch("/api/stats");

  if (!response.ok) {
    throw new Error("Unable to load statistics.");
  }

  const stats = await response.json();

  document.getElementById("funnelNew").textContent =
    Number(stats.newLeads) || 0;

  document.getElementById("funnelContacted").textContent =
    Number(stats.contacted) || 0;

  document.getElementById("funnelConverted").textContent =
    Number(stats.converted) || 0;
}

// LEAD STATUS CHART
function loadLeadChart() {
  const canvas = document.getElementById("leadChart");

  if (!canvas || typeof Chart === "undefined") return;

  const newLeads = allLeads.filter(
    lead => lead.status === "new"
  ).length;

  const contacted = allLeads.filter(
    lead => lead.status === "contacted"
  ).length;

  const converted = allLeads.filter(
    lead => lead.status === "converted"
  ).length;

  if (leadChart) {
    leadChart.destroy();
  }

  leadChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["New", "Contacted", "Converted"],
      datasets: [{
        data: [newLeads, contacted, converted],
        backgroundColor: ["#222222", "#777777", "#bdbdbd"],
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

// LEAD SOURCE CHART
function loadSourceChart() {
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

// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/logout", {
    method: "POST"
  });

  window.location.href = "/login.html";
});

// START ANALYTICS PAGE
async function startAnalytics() {
  const loggedIn = await checkLogin();

  if (!loggedIn) return;

  try {
    await Promise.all([
      loadStats(),
      loadLeads()
    ]);
  } catch (error) {
    console.error(error);
    alert("Unable to load analytics. Please refresh the page.");
  }
}

startAnalytics();
