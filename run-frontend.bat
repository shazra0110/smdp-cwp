@echo off
REM Start a simple HTTP server for frontend on port 3000
cd frontend
python -m http.server 3000
