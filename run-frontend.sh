#!/bin/bash

# Start frontend HTTP server
echo "Starting SMDP Frontend on port 3000..."
cd frontend
python -m http.server 3000
