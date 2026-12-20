# UniPath – Study Abroad Application Tracker

UniPath is a full-stack MERN application that helps students organize and manage their study-abroad application journey in one workspace. It brings together university applications, documents, Statements of Purpose (SOPs), recommendation letters, scholarships, deadlines, and university comparisons.

**GitHub Repository:** https://github.com/Sanobar22/unipath

## Key Features

- **Authentication:** User registration and login with JWT-based authentication.
- **Application Management:** Create, view, update, archive, restore, and manage university applications.
- **Dashboard:** View application analytics, progress, and recent activity.
- **Document Management:** Organize application documents and track their readiness and submission status.
- **SOP Management:** Maintain master and university-specific SOP drafts.
- **Recommendation Management:** Manage recommenders and track recommendation request status and reminders.
- **Scholarship Dashboard:** View scholarship totals, statuses, progress, deadlines, and saved eligibility summaries.
- **University Comparison:** Compare university application information side by side.
- **Data Isolation:** Authenticated users can access only their own application records.
- **Validation and Error Handling:** Server-side request validation and centralized API error handling.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT) |
| Validation | Zod |
| Testing | Node.js built-in test runner |
| Development Tools | VS Code, Code0 |

## Project Architecture

The project follows a separated frontend and backend architecture.

```text
unipath/
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   └── pages/
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
└── README.md
```

### Request Flow

1. The React frontend sends API requests to the Express backend.
2. Express routes direct requests to the relevant controllers and services.
3. Middleware handles authentication, validation, and errors.
4. Mongoose communicates with MongoDB.
5. The backend returns responses to the frontend for display.

## Prerequisites

Install the following before running the project:

- Node.js and npm
- MongoDB Atlas account or an accessible MongoDB deployment
- Git

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Sanobar22/unipath.git
cd unipath
```

### 2. Configure the backend

```bash
cd server
npm install
```

Create a private environment file from the example:

```powershell
Copy-Item .env.example .env
```

Configure `server/.env`:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_private_jwt_secret
JWT_EXPIRES_IN=7d
```

Replace the MongoDB URI and JWT secret with your own values. Never commit the private `.env` file or expose credentials publicly.

Start the backend:

```bash
npm run dev
```

The backend runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

### 3. Configure the frontend

Open a second terminal:

```bash
cd client
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

The example configuration is:

```env
VITE_API_URL=/api
```

Start the frontend:

```bash
npm run dev
```

Open:

`http://localhost:5173`

The frontend proxies `/api` requests to the backend.

## Testing

Run backend tests:

```bash
cd server
npm test
```

The backend test suite currently contains **39 passing tests** across 8 test suites.

Testing covers areas including:

- Authentication and user models
- Application operations and status transitions
- Application comparison and safe deletion
- Dashboard analytics
- Document management
- Scholarship validation
- SOP and recommender workflows
- Zod validation compatibility

Build the frontend:

```bash
cd client
npm run build
```

The production build has been verified successfully.

## Security and Dependency Checks

The following dependency audit commands were run:

```bash
npm audit
npm audit --omit=dev
```

Both frontend and backend audit checks reported zero vulnerabilities at the time of testing.

These results reflect the dependency audit at the time it was run and are not a guarantee against future vulnerabilities.

## Code0-Assisted Development

The Code0 VS Code extension was used as an AI development assistant during selected development activities.

1. **Application understanding and architecture:** Assisted with understanding the existing project structure, API flow, and relationships between frontend and backend components. The implementation was independently reviewed.
2. **Scholarship dashboard integration:** Assisted with dashboard integration for scholarship statistics, progress, deadlines, eligibility summaries, and activity. The resulting implementation and tests were reviewed.
3. **Mongoose compatibility:** Assisted with compatibility-related updates. Authentication, model behavior, and the complete backend test suite were independently verified.
4. **Application deletion debugging:** Assisted with investigating MongoDB transaction behavior and safe deletion handling. Transaction and fallback behavior were tested.
5. **Zod validation migration:** Assisted with updating validation and error-handling code for Zod 4 compatibility. The updated validators and regression tests were independently checked.

**Code0 Extension:** https://marketplace.visualstudio.com/items?itemName=frigga.code0

AI assistance supported development and debugging; code review, testing, and verification were performed independently.

## Screenshots

Application screenshots will be added here to demonstrate the actual running interface.

Suggested screenshots:

- Dashboard
- Applications
- Documents
- Scholarships
- SOPs and Recommenders
- Login and Registration

## Known Limitations

- Scholarship eligibility information is stored as summaries; the current application does not provide a complete personalized eligibility decision engine.
- Recommendation reminders are tracked in the application; this does not imply that external email delivery is configured.
- The project is documented for local development. No public production deployment is claimed.

## Future Improvements

- Personalized scholarship matching and eligibility analysis.
- External email and notification integrations.
- Additional university and scholarship data integrations.
- Production deployment and monitoring.
- More automated end-to-end frontend tests.

## Author

**Sanobar Shaikh**

GitHub: https://github.com/Sanobar22

---

*UniPath – Organize your study-abroad journey in one place.*