# LeadFlow CRM

A modern, responsive Customer Relationship Management (CRM) system built to manage clients, track leads, organize follow-ups and monitor customer activities.

## Features

- Admin login and authentication
- Dashboard with CRM overview
- Add and manage clients
- View and search leads
- Filter leads by status and source
- Update lead status and notes
- Manage follow-up dates
- Customer activity timeline
- Analytics dashboard
- Admin profile and password settings
- Database management
- Export client records to CSV
- Download SQLite database backups
- Light and dark mode

## Technologies Used

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Node.js
- Express.js

**Database**
- SQLite
- Better-SQLite3

**Security**
- Bcrypt
- Express Session
- Helmet

## Project Structure

```text
leadflow-crm/
│
├── database/
│   └── crm.db
│
├── backups/
│
├── public/
│   ├── dashboard.html
│   ├── analytics.html
│   ├── add-client.html
│   ├── leads.html
│   ├── reminders.html
│   ├── activity.html
│   ├── settings.html
│   ├── database.html
│   ├── style.css
│   └── JavaScript files
│
├── server.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── README.md
```

## Installation

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Open the project folder

```bash
cd leadflow-crm
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file using `.env.example` as a template.

Add your own secure credentials and session secret.

### 5. Start the server

```bash
npm start
```

### 6. Open the application

Visit:

```text
http://localhost:3000
```

## Database

LeadFlow CRM uses SQLite to store:

- Administrator information
- Client and lead records
- Customer activities
- Follow-up information

Database backups can be downloaded from the Database Management page.

## Security Notes

- Passwords are hashed using bcrypt.
- Admin routes require authentication.
- Environment secrets should never be uploaded to GitHub.
- Database files and backups should remain private.

## Deployment

The application can be deployed using Render with a persistent disk for SQLite database storage.

## Project

**Project Name:** LeadFlow CRM  
**Type:** Customer Relationship Management System  
**Backend:** Node.js and Express.js  
**Database:** SQLite

---

*LeadFlow CRM – Manage Leads. Build Relationships. Grow Better.*