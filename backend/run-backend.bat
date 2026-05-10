@echo off
REM Install dependencies
pip install Flask Flask-CORS Flask-JWT-Extended python-dotenv

REM Run backend on port 5000
python backend/app.py
