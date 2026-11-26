# Frontend

React 19 and Vite client for the Employee Management System.

Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID`. The API address
defaults to `http://127.0.0.1:8000`; set `VITE_API_URL` to override it.

```powershell
npm.cmd install
npm.cmd run dev
```

The application entry is `src/main.jsx`, the UI is in `src/app/App.jsx`, the
API configuration is in `src/api/config.js`, and styles are in `src/styles/`.
The individual employee report and attendance page is in
`src/features/reports/EmployeeReport.jsx`.
