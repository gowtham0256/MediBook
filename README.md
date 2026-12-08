# MediBook — Doctor Appointment Booking System

A modern, responsive MERN-stack healthcare appointment booking application built with **React 19**, **Express 5**, **MongoDB**, and **CSS3**. MediBook helps patients discover verified specialists, book live clinic time slots, and manage visits, while giving doctors and administrators dedicated workspaces to manage schedules, appointments, and clinic records.

---

## Project Overview

MediBook is a MERN-stack single-page web application (SPA) paired with a RESTful Node.js/Express API and MongoDB database. Patients can browse and filter doctors, preview profiles, book or reschedule appointments against real-time slot availability, and submit reviews after completed visits. Doctors and admins sign in to role-protected dashboards to confirm, complete, or cancel appointments, configure clinic schedules, and provision doctor accounts.

---

## Tech Stack

| Technology | Purpose |
| --- | --- |
| **React 19** | Building reusable UI components and role-based dashboards |
| **React Router DOM 7** | Client-side routing and role-protected routes |
| **JavaScript (ES6+)** | Frontend and backend application logic |
| **HTML5 & CSS3** | Semantic structure, custom design tokens, and responsive layouts |
| **Vite 8** | Fast development server and optimized production builds |
| **Lucide React** | Clean vector icons across cards, modals, and dashboards |
| **Node.js & Express 5** | REST API server, middleware, and security headers |
| **MongoDB & Mongoose 9** | Data modeling, unique slot indexes, and persistence |
| **JWT & bcryptjs** | Token-based authentication and password hashing |
| **Node Test Runner (`node --test`)** | Automated unit tests for date, slot, pagination, and status rules |
| **ESLint 10** | Code quality and React Hooks linting |

---

## Key Features

### Patient Experience
- **Specialist Discovery**: Search doctors by name, specialty, or location; filter by specialty pills, consultation fee range, and saved favorites; sort by rating, fee, or experience.
- **Quick Concern Matching**: Interactive symptom/care shortcuts on the home page and an interactive 3-step booking walkthrough.
- **Doctor Quick Preview & Profiles**: Inspect doctor qualifications, experience, clinic hours, fee, patient reviews, and rating filters.
- **Live Slot Booking**: Quick 7-day date strip, morning/afternoon/evening slot grouping, and automatic double-booking prevention enforced at both API and MongoDB index levels.
- **Patient Workspace (`/dashboard`)**: View appointment counts, filter by Upcoming / Cancelled / Completed, reschedule via modal with live slot checks, cancel visits, leave 1–5 star reviews, and update profile name or password.

### Doctor & Admin Portals
- **Doctor Dashboard (`/doctor-dashboard`)**: View clinic summary, filter appointments by status (`Pending`, `Confirmed`, `Completed`, `Cancelled`), confirm/cancel/complete appointments, edit clinic profile and working hours/slot duration, and update password.
- **Admin Dashboard (`/admin-dashboard`)**: Manage doctor profiles (add, edit, deactivate, reactivate), provision doctor login accounts, search patients and inspect appointment history, and manage all clinic appointments.
- **Built-in Sample Doctors**: Automatic startup seeding (`ensureDefaultDoctors`) populates 8 specialists across 6 specialties if they are missing, without overwriting existing edits or deactivated records.

---

## React Concepts Used

1. **Component-Based Architecture**: Modular UI split into reusable components (`Navbar`, `Footer`, `DoctorCard`, `AuthShowcase`, `ProtectedRoute`) and page views.
2. **Functional Components**: All pages and UI elements are implemented as clean React functional components.
3. **`useState` Hook**: Manages form inputs, active tabs, filter/sort criteria, modal targets, loading skeletons, and error/status messages.
4. **`useEffect` Hook**: Handles API data fetching with `AbortController` cleanup, `Escape`-key modal closing, outside-click menu dismissal, and `localStorage` auth/favorites subscriptions.
5. **`useMemo` & `useCallback` Hooks**: Memoizes filtered/sorted doctor lists, slot groupings, and reusable fetch/navigation callbacks.
6. **Props & Composition**: Passes doctor records, quick-view callbacks, and auth mode/account type props between parent and child components.
7. **Conditional Rendering**: Renders role-specific navigation, skeleton loaders, empty states, active filter chips, and confirmation/review/reschedule modals.
8. **List Rendering**: Dynamically renders doctor cards, specialty pills, time slots, review items, and appointment tables with stable keys.
9. **Controlled Forms**: Manages login, registration, booking, rescheduling, review, profile editing, and password forms through React state and client-side validation.
10. **Role-Based Route Protection**: Uses `ProtectedRoute` with React Router `<Outlet />` to guard `/dashboard`, `/doctor-dashboard`, and `/admin-dashboard` by user role.

---

## Main Components & Pages

### Frontend (`src/`)

| File | Responsibility |
| --- | --- |
| `App.jsx` | Configures routes, `Navbar`, `Footer`, and role-protected routes |
| `components/Navbar.jsx` | Sticky responsive header with role-aware dashboard links and user badge |
| `components/Footer.jsx` | Multi-column footer with quick specialty and portal links |
| `components/DoctorCard.jsx` | Reusable doctor card with avatar fallback, save toggle, and quick preview |
| `components/AuthShowcase.jsx` | Side showcase panel on login and registration pages |
| `components/ProtectedRoute.jsx` | Guards routes by authentication token and allowed user roles |
| `pages/Home.jsx` | Hero search, quick concern matcher, specialties, featured doctors, and walkthrough |
| `pages/Doctors.jsx` | Search, specialty pills, fee slider, sorting, favorites filter, and quick-view modal |
| `pages/DoctorDetails.jsx` | Doctor biography, review filters, 7-day date strip, and live slot booking form |
| `pages/Login.jsx` | Patient/Doctor portal login with role validation |
| `pages/Register.jsx` | Patient and Doctor account registration |
| `pages/Dashboard.jsx` | Patient workspace with profile editor, reschedule modal, review modal, and cancel modal |
| `pages/DoctorDashboard.jsx` | Doctor workspace for managing schedule, profile, and patient appointments |
| `pages/AdminDashboard.jsx` | Admin workspace for managing doctors, doctor logins, patients, and appointments |
| `services/api.js` | Centralized `apiFetch` helper with auth headers, 401 session cleanup, and error handling |
| `utils/auth.js` | `localStorage` session persistence and cross-tab auth sync |
| `utils/avatar.js` | Deterministic initials and soft color palettes for user/doctor avatars |
| `utils/date.js` | UTC-safe date formatting, time slot generation, and past-slot checks |
| `utils/favorites.js` | Browser persistence and event sync for saved doctors |

### Backend (`server/`)

| Module | Responsibility |
| --- | --- |
| `server.js` | Express app setup, CORS, security headers, routes, and startup doctor seeding |
| `config/db.js` | MongoDB connection with `mongodb+srv://` DNS fallback |
| `models/` | Mongoose schemas for `User`, `Doctor`, `Appointment` (with unique slot indexes), and `Review` |
| `controllers/` | Route handlers for `auth`, `doctors`, `appointments`, `reviews`, and `admin` |
| `routes/` | Express routers under `/api/auth`, `/api/doctors`, `/api/appointments`, `/api/reviews`, `/api/admin` |
| `middleware/` | JWT verification (`authMiddleware`), role checks (`roleMiddleware`), rate limiting, security headers, and error handler |
| `utils/` | Date/slot/status/pagination validators (`appointmentHelpers.js`) and built-in doctor seeder (`seedDefaultDoctors.js`) |
| `scripts/` | CLI utilities to seed doctors (`seedDoctors.js`), create an admin (`createAdminAccount.js`), or link a doctor login (`createDoctorAccount.js`) |

---

## Project Structure

```text
Apointment/
├── public/
│   ├── _redirects
│   ├── favicon.svg
│   └── icons.svg
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── appointmentController.js
│   │   ├── authController.js
│   │   ├── doctorController.js
│   │   └── reviewController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   ├── rateLimitMiddleware.js
│   │   ├── roleMiddleware.js
│   │   └── securityMiddleware.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   ├── Review.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   ├── doctorRoutes.js
│   │   └── reviewRoutes.js
│   ├── scripts/
│   │   ├── createAdminAccount.js
│   │   ├── createDoctorAccount.js
│   │   └── seedDoctors.js
│   ├── utils/
│   │   ├── appointmentHelpers.js
│   │   └── seedDefaultDoctors.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── src/
│   ├── components/
│   │   ├── AuthShowcase.jsx
│   │   ├── DoctorCard.jsx
│   │   ├── Footer.jsx
│   │   ├── Navbar.jsx
│   │   └── ProtectedRoute.jsx
│   ├── data/
│   │   └── doctors.js
│   ├── pages/
│   │   ├── AdminDashboard.css
│   │   ├── AdminDashboard.jsx
│   │   ├── Dashboard.css
│   │   ├── Dashboard.jsx
│   │   ├── DoctorDashboard.css
│   │   ├── DoctorDashboard.jsx
│   │   ├── DoctorDetails.jsx
│   │   ├── Doctors.jsx
│   │   ├── Home.jsx
│   │   ├── Login.jsx
│   │   └── Register.jsx
│   ├── services/
│   │   └── api.js
│   ├── utils/
│   │   ├── auth.js
│   │   ├── avatar.js
│   │   ├── date.js
│   │   └── favorites.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── tests/
│   └── helpers.test.js
├── .env.example
├── eslint.config.js
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

---

## How the Application Works

- **Authentication & Authorization**: Users register or log in as a `patient` or `doctor` (admins are created via CLI script). Passwords are hashed with `bcryptjs` and sessions use signed JWTs verified against the database on protected requests.
- **Real-Time Slot Availability**: `DoctorDetails` fetches `/api/doctors/:id/booked-slots?date=YYYY-MM-DD`, generates clinic slots from `workingHours` and `slotDuration`, and disables past or already-booked slots. MongoDB partial unique indexes prevent concurrent double-booking for both doctor and patient.
- **Appointment Lifecycle**: Appointments start as `pending`, can be `confirmed`, `cancelled`, or marked `completed` once their scheduled time has passed. Patients can reschedule active upcoming visits or submit one review per completed visit, which updates the doctor's average rating and review count.
- **Responsive Design**: Built with CSS Grid, Flexbox, and breakpoints at `960px`, `820px`, `760px`, and `680px` to adapt seamlessly across desktop, tablet, and mobile screens.

---

## Installation and Setup

### Prerequisites
- **Node.js** (v20.19+ or v22.12+ recommended for Vite 8)
- **npm**
- **MongoDB** (local instance or MongoDB Atlas cluster)

### 1. Install Dependencies

Frontend (root directory):
```bash
npm install
```

Backend (`server/` directory):
```bash
cd server
npm install
```

### 2. Configure Environment Variables

Create `.env` in the root directory (based on `.env.example`):
```env
VITE_API_URL=http://localhost:5000/api
```

Create `server/.env` (based on `server/.env.example`):
```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
```

### 3. Optional CLI Scripts (`server/`)

Seed built-in doctors manually (also runs automatically on server startup):
```bash
node scripts/seedDoctors.js
```

Create an admin account:
```bash
node scripts/createAdminAccount.js
```

### 4. Start Development Servers

Run backend (`server/`):
```bash
npm run dev
```

Run frontend (root directory):
```bash
npm run dev
```

### 5. Build and Preview Frontend

```bash
npm run build
npm run preview
```

---

## Testing & Linting

Run the automated test suite covering date normalization, future-slot validation, appointment status transitions, pagination parsing, and frontend slot utilities:
```bash
npm test
```

Run ESLint across frontend, server, and test files:
```bash
npm run lint
```

---

## Deployment

- **Frontend (Vercel / Netlify / Render Static Site)**:
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variable: `VITE_API_URL=https://<your-backend-domain>/api`
  - SPA routing fallback is preconfigured via `vercel.json` and `public/_redirects`.
- **Backend (Render / Railway / Fly.io)**:
  - Root directory: `server`
  - Start command: `npm start`
  - Environment variables: `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL=https://<your-frontend-domain>`

---

## Future Improvements

- Email/SMS appointment reminders and notifications
- Automated CI/CD test pipeline and end-to-end tests
- Teleconsultation video visit links
- Patient medical notes and prescription history
- Calendar export (`.ics`) for confirmed appointments

---

## Author

**E. Gowtham**  
GitHub: [gowtham0256](https://github.com/gowtham0256)

*MediBook — Making healthcare appointments simpler.*
