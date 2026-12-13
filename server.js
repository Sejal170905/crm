
require("dotenv").config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const helmet = require("helmet");
const session = require("express-session");
const bcrypt = require("bcrypt");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 3000;

// ===============================
// DATABASE CONNECTION
// ===============================
const databasePath = process.env.NODE_ENV === "production"
  ? "/var/data/crm.db"
  : path.join(__dirname, "database", "crm.db");

const db = new Database(databasePath);

// Create leads table
db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    source TEXT DEFAULT 'Website',
    status TEXT DEFAULT 'new',
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);


const backupFolder = path.join(__dirname, "backups");

if (!fs.existsSync(backupFolder)) {
  fs.mkdirSync(backupFolder);
}
// Add follow-up date column if missing
const leadColumns = db.prepare(
  "PRAGMA table_info(leads)"
).all();

if (!leadColumns.some(column => column.name === "follow_up_date")) {
  db.exec("ALTER TABLE leads ADD COLUMN follow_up_date TEXT");
}
// Create admin table
db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  )
`);
/* ADD ADMIN PROFILE DETAILS */

const adminColumns = db.prepare(
  "PRAGMA table_info(admins)"
).all().map(column => column.name);

if (!adminColumns.includes("full_name")) {
  db.exec("ALTER TABLE admins ADD COLUMN full_name TEXT DEFAULT 'Administrator'");
}

if (!adminColumns.includes("email")) {
  db.exec("ALTER TABLE admins ADD COLUMN email TEXT DEFAULT ''");
}

if (!adminColumns.includes("phone")) {
  db.exec("ALTER TABLE admins ADD COLUMN phone TEXT DEFAULT ''");
}

// ===============================
// CLIENT ACTIVITY TABLE
// ===============================

db.exec(`
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER,
    activity_type TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Save client activity
function logActivity(leadId, activityType, description) {
  db.prepare(`
    INSERT INTO activities
    (lead_id, activity_type, description)
    VALUES (?, ?, ?)
  `).run(leadId, activityType, description);
}

// Get current date in India
function getTodayDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = {};

  parts.forEach(part => {
    values[part.type] = part.value;
  });

  return `${values.year}-${values.month}-${values.day}`;
}

// ===============================
// SECURITY MIDDLEWARE
// ===============================

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://cdn.jsdelivr.net"
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'"
        ],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"]
      }
    }
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(
  session({
    secret:
      process.env.SESSION_SECRET ||
      "change-this-secret-before-deployment",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 2
    }
  })
);

// Serve frontend
app.use(express.static(path.join(__dirname, "public")));

// ===============================
// AUTHENTICATION
// ===============================

function requireAdmin(req, res, next) {
  if (!req.session.adminId) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }

  next();
}

// Create initial admin
async function createAdmin() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    console.log("Set ADMIN_USERNAME and ADMIN_PASSWORD in .env");
    return;
  }

  const existingAdmin = db.prepare(
    "SELECT id FROM admins WHERE username = ?"
  ).get(username);

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(password, 12);

    db.prepare(
      "INSERT INTO admins (username, password) VALUES (?, ?)"
    ).run(username, hashedPassword);

    console.log("Admin account created successfully.");
  }
}

// Validate lead ID
function validLeadId(id) {
  return Number.isInteger(Number(id)) && Number(id) > 0;
}

// ===============================
// ADD NEW LEAD
// ===============================

app.post("/api/leads", (req, res) => {
  const { name, email, phone } = req.body;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    !name.trim() ||
    !email.trim() ||
    name.length > 100 ||
    email.length > 254 ||
    (phone !== undefined &&
      (typeof phone !== "string" || phone.length > 30))
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter valid lead details."
    });
  }

  const result = db.prepare(`
    INSERT INTO leads (name, email, phone, source)
    VALUES (?, ?, ?, 'Website')
  `).run(
    name.trim(),
    email.trim(),
    (phone || "").trim()
  );
  logActivity(
  Number(result.lastInsertRowid),
  "created",
  "New client added: " + name.trim()
);

  res.status(201).json({
    success: true,
    message: "Lead saved successfully!",
    leadId: result.lastInsertRowid
  });
});

// ===============================
// ADMIN LOGIN
// ===============================

app.post("/api/login", (req, res, next) => {
  const { username, password } = req.body;

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length > 100 ||
    password.length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid login details."
    });
  }

  const admin = db.prepare(
    "SELECT * FROM admins WHERE username = ?"
  ).get(username);

  if (!admin) {
    return res.status(401).json({
      success: false,
      message: "Incorrect username or password."
    });
  }

  bcrypt.compare(password, admin.password, (err, match) => {
    if (err) return next(err);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Incorrect username or password."
      });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);

      req.session.adminId = admin.id;

      res.json({
        success: true,
        message: "Login successful!"
      });
    });
  });
});

// Check login
app.get("/api/me", requireAdmin, (req, res) => {
  res.json({
    success: true,
    message: "Admin authenticated."
  });
});

// ===============================
// CHANGE ADMIN PASSWORD
// ===============================

app.post("/api/change-password", requireAdmin, (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "New password must be at least 8 characters."
    });
  }

  const admin = db.prepare(
    "SELECT * FROM admins WHERE id = ?"
  ).get(req.session.adminId);

  if (!admin) {
    return res.status(404).json({
      success: false,
      message: "Administrator not found."
    });
  }

  bcrypt.compare(currentPassword, admin.password, (err, match) => {
    if (err) return next(err);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    bcrypt.hash(newPassword, 10, (err, hashedPassword) => {
      if (err) return next(err);

      db.prepare(
        "UPDATE admins SET password = ? WHERE id = ?"
      ).run(hashedPassword, admin.id);

      res.json({
        success: true,
        message: "Password changed successfully!"
      });
    });
  });
});

/* =================================
   ADMIN PROFILE SETTINGS
================================= */

// GET ADMIN PROFILE
app.get("/api/settings", requireAdmin, (req, res) => {
  const admin = db.prepare(
    "SELECT username, full_name, email, phone FROM admins WHERE id = ?"
  ).get(req.session.adminId);

  if (!admin) {
    return res.status(404).json({
      success: false,
      message: "Administrator not found."
    });
  }

  res.json({ success: true, admin });
});

// UPDATE ADMIN PROFILE
app.put("/api/settings", requireAdmin, (req, res) => {
  const { username, fullName, email, phone } = req.body;

  if (
    typeof username !== "string" ||
    typeof fullName !== "string" ||
    typeof email !== "string" ||
    typeof phone !== "string" ||
    !username.trim() ||
    !fullName.trim() ||
    username.length > 100 ||
    fullName.length > 100 ||
    email.length > 150 ||
    phone.length > 30
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter valid profile details."
    });
  }

  try {
    db.prepare(`
      UPDATE admins
      SET username = ?, full_name = ?, email = ?, phone = ?
      WHERE id = ?
    `).run(
      username.trim(),
      fullName.trim(),
      email.trim(),
      phone.trim(),
      req.session.adminId
    );

    res.json({
      success: true,
      message: "Profile updated successfully!"
    });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({
        success: false,
        message: "This username is already taken."
      });
    }

    res.status(500).json({
      success: false,
      message: "Unable to update profile."
    });
  }
});

// ===============================
// GET ALL LEADS
// ===============================

app.get("/api/leads", requireAdmin, (req, res) => {
  const leads = db.prepare(
    "SELECT * FROM leads ORDER BY created_at DESC"
  ).all();

  res.json(leads);
});

// ===============================
// DASHBOARD STATISTICS
// ===============================

app.get("/api/stats", requireAdmin, (req, res) => {
  // OVERALL LEAD STATISTICS
  const total = db.prepare(
    "SELECT COUNT(*) AS count FROM leads"
  ).get().count;

  const newLeads = db.prepare(
    "SELECT COUNT(*) AS count FROM leads WHERE status = 'new'"
  ).get().count;

  const contacted = db.prepare(
    "SELECT COUNT(*) AS count FROM leads WHERE status = 'contacted'"
  ).get().count;

  const converted = db.prepare(
    "SELECT COUNT(*) AS count FROM leads WHERE status = 'converted'"
  ).get().count;

  // FOLLOW-UP STATISTICS
  const today = getTodayDate();

  const overdue = db.prepare(`
    SELECT COUNT(*) AS count
    FROM leads
    WHERE follow_up_date IS NOT NULL
      AND follow_up_date != ''
      AND follow_up_date < ?
      AND status != 'converted'
  `).get(today).count;

  const dueToday = db.prepare(`
    SELECT COUNT(*) AS count
    FROM leads
    WHERE follow_up_date = ?
      AND status != 'converted'
  `).get(today).count;

  const upcoming = db.prepare(`
    SELECT COUNT(*) AS count
    FROM leads
    WHERE follow_up_date > ?
      AND status != 'converted'
  `).get(today).count;

  // MONTHLY COMPARISON DATES
  const [year, month] = today.split("-").map(Number);

  const currentMonthStart =
    `${year}-${String(month).padStart(2, "0")}-01`;

  const nextMonthDate = new Date(Date.UTC(year, month, 1));

  const nextMonthStart =
    nextMonthDate.toISOString().slice(0, 10);

  const previousMonthDate = new Date(Date.UTC(year, month - 2, 1));

  const previousMonthStart =
    previousMonthDate.toISOString().slice(0, 10);

  // GET LEADS CREATED DURING A PERIOD
  function getPeriodCounts(startDate, endDate) {
    return db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS newLeads,
        SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted,
        SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted
      FROM leads
      WHERE date(created_at) >= ?
        AND date(created_at) < ?
    `).get(startDate, endDate);
  }

  const currentMonth = getPeriodCounts(
    currentMonthStart,
    nextMonthStart
  );

  const previousMonth = getPeriodCounts(
    previousMonthStart,
    currentMonthStart
  );

  // CALCULATE PERCENTAGE CHANGE
  function calculateGrowth(current, previous) {
    if (previous === 0) {
      return current === 0 ? 0 : null;
    }

    return Number(
      (((current - previous) / previous) * 100).toFixed(1)
    );
  }

  const growth = {
    total: calculateGrowth(
      currentMonth.total,
      previousMonth.total
    ),

    newLeads: calculateGrowth(
      currentMonth.newLeads,
      previousMonth.newLeads
    ),

    contacted: calculateGrowth(
      currentMonth.contacted,
      previousMonth.contacted
    ),

    converted: calculateGrowth(
      currentMonth.converted,
      previousMonth.converted
    )
  };

  // SEND RESPONSE
  res.json({
    total,
    newLeads,
    contacted,
    converted,
    overdue,
    dueToday,
    upcoming,
    growth
  });
});


// ===============================
// FOLLOW-UP REMINDERS
// ===============================

app.get("/api/reminders", requireAdmin, (req, res) => {
  const today = getTodayDate();

  const reminders = db.prepare(`
    SELECT
      id,
      name,
      email,
      phone,
      status,
      notes,
      follow_up_date,

      CASE
        WHEN follow_up_date < ? THEN 'overdue'
        WHEN follow_up_date = ? THEN 'today'
        WHEN follow_up_date > ? THEN 'upcoming'
      END AS reminder_type

    FROM leads

    WHERE follow_up_date IS NOT NULL
      AND follow_up_date != ''
      AND status != 'converted'

    ORDER BY follow_up_date ASC
  `).all(today, today, today);

  res.json({
    success: true,
    today,
    reminders
  });
});

 // ===============================
 // CLIENT ACTIVITY HISTORY API
 // ===============================

app.get("/api/activities", requireAdmin, (req, res) => {
  const activities = db.prepare(`
    SELECT
      activities.id,
      activities.lead_id,
      activities.activity_type,
      activities.description,
      activities.created_at,
      leads.name AS client_name
    FROM activities
    LEFT JOIN leads ON activities.lead_id = leads.id
    ORDER BY activities.created_at DESC
    LIMIT 100
  `).all();

  res.json({
    success: true,
    activities
  });
});

// ===============================
// UPDATE LEAD STATUS
// ===============================

app.patch("/api/leads/:id/status", requireAdmin, (req, res) => {
  const { status } = req.body;

  const allowedStatuses = [
    "new",
    "contacted",
    "converted"
  ];

  if (!validLeadId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead ID."
    });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead status."
    });
  }

  const result = db.prepare(
    "UPDATE leads SET status = ? WHERE id = ?"
  ).run(status, Number(req.params.id));

  if (!result.changes) {
    return res.status(404).json({
      success: false,
      message: "Lead not found."
    });
  }

  res.json({
    success: true,
    message: "Lead status updated."
  });
});

// ===============================
// EDIT CLIENT DETAILS
// ===============================

app.patch("/api/leads/:id", requireAdmin, (req, res) => {
  const { name, email, phone } = req.body;

  if (!validLeadId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID."
    });
  }

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 100 ||
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof phone !== "string" ||
    phone.length > 30
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter valid client details."
    });
  }

  const result = db.prepare(`
    UPDATE leads
    SET name = ?, email = ?, phone = ?
    WHERE id = ?
  `).run(
    name.trim(),
    email.trim(),
    phone.trim(),
    Number(req.params.id)
  );

  if (!result.changes) {
    return res.status(404).json({
      success: false,
      message: "Client not found."
    });
  }
const lead = db.prepare(
  "SELECT name FROM leads WHERE id = ?"
).get(Number(req.params.id));

logActivity(
  Number(req.params.id),
  "edited",
  "Client details updated: " + lead.name
);
  res.json({
    success: true,
    message: "Client updated successfully."
  });
});

// ===============================
// UPDATE FOLLOW-UP NOTES
// ===============================

app.patch("/api/leads/:id/notes", requireAdmin, (req, res) => {
  const { notes } = req.body;

  if (
    !validLeadId(req.params.id) ||
    typeof notes !== "string" ||
    notes.length > 5000
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid notes."
    });
  }

  const result = db.prepare(
    "UPDATE leads SET notes = ? WHERE id = ?"
  ).run(notes, Number(req.params.id));

  if (!result.changes) {
    return res.status(404).json({
      success: false,
      message: "Lead not found."
    });
  }
const lead = db.prepare(
  "SELECT name FROM leads WHERE id = ?"
).get(Number(req.params.id));

logActivity(
  Number(req.params.id),
  "status_updated",
  "Lead status changed to " + status
);
  res.json({
    success: true,
    message: "Notes saved successfully."
  });
});

// ===============================
// UPDATE FOLLOW-UP DATE
// ===============================

app.patch("/api/leads/:id/followup", requireAdmin, (req, res) => {
  const { follow_up_date } = req.body;

  if (!validLeadId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead ID."
    });
  }

  if (
    follow_up_date !== null &&
    (
      typeof follow_up_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(follow_up_date) ||
      !Number.isFinite(Date.parse(follow_up_date + "T00:00:00Z")) ||
      new Date(follow_up_date + "T00:00:00Z")
        .toISOString().slice(0, 10) !== follow_up_date
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid follow-up date."
    });
  }

  const result = db.prepare(
    "UPDATE leads SET follow_up_date = ? WHERE id = ?"
  ).run(follow_up_date, Number(req.params.id));

  if (!result.changes) {
    return res.status(404).json({
      success: false,
      message: "Lead not found."
    });
  }
logActivity(
  Number(req.params.id),
  "followup_updated",
  "Follow-up date updated to: " + (follow_up_date || "Not scheduled")
);
  res.json({
    success: true,
    message: "Follow-up date saved successfully."
  });
});

// ===============================
// DELETE LEAD
// ===============================

app.delete("/api/leads/:id", requireAdmin, (req, res) => {
  if (!validLeadId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead ID."
    });
  }

  const result = db.prepare(
    "DELETE FROM leads WHERE id = ?"
  ).run(Number(req.params.id));

  if (!result.changes) {
    return res.status(404).json({
      success: false,
      message: "Lead not found."
    });
  }

  res.json({
    success: true,
    message: "Lead deleted successfully."
  });
});

// ===============================
// LOGOUT
// ===============================

app.post("/api/logout", requireAdmin, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);

    res.clearCookie("connect.sid");

    res.json({
      success: true,
      message: "Logged out successfully."
    });
  });
});

// ===============================
// ERROR HANDLER
// ===============================

app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    success: false,
    message: "Internal server error."
  });
});

// ===============================
// START SERVER
// ===============================

async function startServer() {
  await createAdmin();
// DOWNLOAD COMPLETE DATABASE BACKUP
app.get("/api/database-backup", requireAdmin, async (req, res) => {
  try {
    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-");

    const fileName = `LeadFlow-Database-Backup-${timestamp}.db`;
    const backupPath = path.join(backupFolder, fileName);

    await db.backup(backupPath);

    res.download(backupPath, fileName);
  } catch (error) {
    console.error("Database backup error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to create database backup."
    });
  }
});
  app.listen(PORT, () => {
    console.log(
      `Mini CRM running at http://localhost:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
