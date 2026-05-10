#!/bin/bash

# Install dependencies
pip install Flask Flask-CORS Flask-JWT-Extended python-dotenv

# Start backend
echo "Starting SMDP Backend on port 5000..."
python backend/app.py
