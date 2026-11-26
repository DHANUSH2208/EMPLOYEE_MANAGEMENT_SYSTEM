# Employee Management System

React and Vite frontend with a FastAPI backend.

## Structure

```text
Backend/
  main.py                # Compatibility entry point for uvicorn main:app
  app/
    api/
      dependencies.py
      routes/              # Health, auth, dashboard, employees, reports
    core/                  # Environment config and password/JWT helpers
    db/                    # SQLAlchemy base, engine, and sessions
    models/                # User, Employee, and Attendance database models
    schemas/               # Auth, employee, and attendance request schemas
    main.py                # FastAPI setup and router registration
  .env.example
  requirements.txt
Frontend/
  src/
    api/config.js          # API URL configuration
    app/App.jsx            # Application UI
    features/reports/      # Individual employee report and attendance UI
    assets/                # Images and static assets
    styles/                # Global and application styles
    main.jsx               # React entry point and OAuth provider
  .env.example
  package.json
```

## Local setup

1. Copy `Backend/.env.example` to `Backend/.env`. Set the database URL, Google
   OAuth client ID, and a private JWT secret. Create the database before starting
   the backend.
2. Copy `Frontend/.env.example` to `Frontend/.env` and set the Google OAuth
   client ID. `VITE_API_URL` can point to a different API address.
3. From `Backend`, create and activate a virtual environment, install
   `requirements.txt`, then start the API:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python -m uvicorn app.main:app --reload
   ```

4. From `Frontend`, install dependencies and start Vite:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

While the backend is running, its API documentation is at
`http://127.0.0.1:8000/docs`.

The Reports page shows each employee's stored profile details, attendance
totals, attendance rate, and dated history. It records one status per employee
per date (Present, Absent, or Leave), with optional check-in/out times and notes.
Saving another entry for the same date updates that entry.
