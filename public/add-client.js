
const addClientForm = document.getElementById("addClientForm");
const addClientMessage = document.getElementById("addClientMessage");
const addClientBtn = document.getElementById("addClientBtn");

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

// ADD CLIENT
addClientForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("clientName").value.trim();
  const email = document.getElementById("clientEmail").value.trim();
  const phone = document.getElementById("clientPhone").value.trim();

  addClientBtn.disabled = true;
  addClientBtn.textContent = "Adding...";

  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        email,
        phone
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to add client.");
    }

    addClientMessage.textContent = "Client added successfully!";
    addClientMessage.style.color = "green";

    addClientForm.reset();

  } catch (error) {
    addClientMessage.textContent = error.message;
    addClientMessage.style.color = "red";
  } finally {
    addClientBtn.disabled = false;
    addClientBtn.textContent = "Add Client";
  }
});

// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/logout", {
    method: "POST"
  });

  window.location.href = "/login.html";
});

// START PAGE
checkLogin();
