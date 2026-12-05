# 🌐 SkillConnect | Peer-to-Peer Learning & Skill Exchange Platform

SkillConnect is a community-driven web application where users can share their knowledge, teach skills they already know, learn new topics, and engage in direct **Skill Exchanges** without financial barriers ("Teach 1, Learn 1").

---

## 🛠️ Technology Stack

- **Frontend:** HTML5, Modern CSS3 (Design System), Vanilla JavaScript (ES6+ Modules), Lucide Icons.
- **Backend:** Node.js, Express.js REST API, JSON Web Tokens (JWT) for authentication, BcryptJS for password hashing.
- **Database:** MySQL 8.0 with relational constraints, indexes, and full-text search capability.
- **Infrastructure:** Docker & Docker Compose, Nginx reverse proxy.

---

## 📂 Project Directory Structure

```text
skillconnect/
├── docker-compose.yml          # Master orchestration file
├── Dockerfile.backend          # Node.js backend container recipe
├── Dockerfile.frontend         # Nginx frontend container recipe
├── database/
│   └── skillconnect.sql        # MySQL relational schema & seed categories
├── backend/
│   ├── server.js               # Entry point & Socket.io server
│   ├── config/db.js            # MySQL connection pool configuration
│   ├── middleware/             # Auth guards & validation handlers
│   └── modules/auth/           # Authentication controllers & routes
└── frontend/
    ├── index.html              # Landing page
    ├── login.html              # User login screen
    ├── register.html           # User registration screen
    ├── explore.html            # Skills marketplace & search
    ├── dashboard.html          # Protected user control hub
    ├── css/                    # Modular stylesheets (main, components, layout)
    └── js/                     # Core APIs, state management, components, and pages
```

## Run locally

Run the complete application, including MySQL, with Docker Desktop:

```powershell
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The default local database credentials are for development only; change them before exposing a deployment to the internet.

## Deploy on Railway

The root `Dockerfile` packages the Node API and frontend into one web service. `railway.json` configures `/api/health` as its deployment health check.

1. Push this project to a GitHub repository and create a Railway project from that repository.
2. Add a Railway MySQL service to the project.
3. Configure the web service to build with the repository's root `Dockerfile`.
4. Add these web-service variables using the values shown by the Railway MySQL service:
   - `DB_HOST` = MySQL host
   - `DB_PORT` = MySQL port
   - `DB_USER` = MySQL username
   - `DB_PASSWORD` = MySQL password
   - `DB_NAME` = MySQL database name
   - `DB_TLS_CA_B64` = base64-encoded contents of the MySQL service's `/var/lib/mysql/ca.pem`
   - `DB_TLS_SERVER_NAME` = common name on `/var/lib/mysql/server-cert.pem`
   - `JWT_SECRET` and `JWT_REFRESH_SECRET` = separate random secrets, each at least 32 characters
   - `JWT_EXPIRES_IN` = `15m`
   - `JWT_REFRESH_EXPIRES_IN` = `30d`
   - `NODE_ENV` = `production`
   - `CLIENT_URL` = the public HTTPS domain generated for the web service
5. Import `database/skillconnect.sql` into the Railway MySQL service using Railway's database connection details. Do not expose database credentials in frontend files or commit them to the repository.
6. Generate a Railway public domain for the web service, then open its `/api/health` URL to verify the API is healthy.

The backend verifies the MySQL TLS certificate against `DB_TLS_CA_B64` and uses `DB_TLS_SERVER_NAME` for server-name verification. The frontend sends API requests to the same origin (`/api`), so the Railway domain serves both the website and API.

## Build the Windows desktop installer

The desktop wrapper asks for the hosted website link once and saves it on the computer. Build the Windows installer on a Windows machine with Node.js installed:

```powershell
npm install
npm run desktop:dist
```

The installer is written to `release/`. After installation, launch SkillConnect and enter the public Railway website URL. The desktop app uses that website; it does not bundle the database or backend.
