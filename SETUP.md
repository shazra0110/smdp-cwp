# Quick Setup Guide

## Windows Users

Open **two PowerShell/Command Prompt windows**:

### Terminal 1 - Backend (Port 5000)
```powershell
cd smdp-cwp
pip install Flask Flask-CORS Flask-JWT-Extended python-dotenv
python backend/app.py
```

### Terminal 2 - Frontend (Port 3000)
```powershell
cd smdp-cwp/frontend
python -m http.server 3000
```

## macOS/Linux Users

Open **two terminal windows**:

### Terminal 1 - Backend
```bash
cd smdp-cwp
bash run-backend.sh
```

### Terminal 2 - Frontend
```bash
cd smdp-cwp
bash run-frontend.sh
```

## Access the Application

- **Frontend**: http://localhost:3000/login.html
- **Backend API**: http://localhost:5000/api/health

## Test Credentials

| Role  | Email           | Password |
|-------|-----------------|----------|
| Admin | admin@smdp.com  | password |
| User  | user@smdp.com   | password |

## Troubleshooting

### Port already in use
- Backend (5000): `netstat -ano | findstr :5000` (Windows) or `lsof -i :5000` (Mac/Linux)
- Frontend (3000): `netstat -ano | findstr :3000` (Windows) or `lsof -i :3000` (Mac/Linux)

### Flask not found
```bash
pip install --upgrade pip
pip install Flask Flask-CORS Flask-JWT-Extended python-dotenv
```

### CORS errors
Ensure both services are running on the correct ports (backend: 5000, frontend: 3000).

### JavaScript Console Errors
Open browser DevTools (F12) to check for API connection issues.
