
const contactForm = document.getElementById("contactForm");
const contactMessage = document.getElementById("contactMessage");
const submitBtn = document.getElementById("submitBtn");

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const phone = document.getElementById("phone").value.trim();

  if (!name || !email) {
    contactMessage.textContent = "Please fill in all required fields.";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  contactMessage.textContent = "";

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

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Submission failed.");
    }

    contactMessage.textContent =
      "Thank you! Your inquiry has been submitted successfully.";

    contactMessage.style.color = "green";

    contactForm.reset();

  } catch (error) {
    contactMessage.textContent = error.message;
    contactMessage.style.color = "red";

  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Inquiry";
  }
});
