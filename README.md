# Smart Meter Data Platform (SMDP) + Customer Web Portal (CWP)

A complete IoT smart meter management system with admin and user dashboards, built with Python Flask backend and HTML/CSS/JS frontend. Fully containerized with Docker.

## Features

### Admin Dashboard
- View all meters and their status
- Monitor all users
- Review all IoT readings
- System alerts and monitoring
- Real-time consumption analytics

### User Dashboard
- Personal meter details
- Daily/weekly consumption tracking
- Usage history with charts
- Personal alerts
- Location and meter information

### Backend API
- REST API for all operations
- JWT-based authentication
- IoT data ingestion endpoints (single and batch)
- Admin and user role-based access control
- Health check and system stats endpoints

### Data Features
- IoT data ingestion from smart meters
- Mock readings generation for testing
- Real-time and historical data access
- Consumption analytics

## Project Structure

```
smdp-cwp/
├── backend/
│   ├── app.py              # Flask application
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── login.html          # Login page
│   ├── admin.html          # Admin dashboard
│   ├── user.html           # User dashboard
│   ├── admin.js            # Admin dashboard logic
│   ├── user.js             # User dashboard logic
│   ├── login.js            # Login logic
│   └── styles.css          # Global styles
├── Dockerfile.backend      # Backend Docker image
├── Dockerfile.frontend     # Frontend Docker image
├── docker-compose.yml      # Multi-container orchestration
└── .dockerignore          # Docker build exclusions
```

## Quick Start

### Prerequisites
- Docker
- Docker Compose

### Run the Application

```bash
cd smdp-cwp
docker-compose up --build
```

The application will be available at:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000

### Test Credentials

**Admin Account:**
- Email: `admin@smdp.com`
- Password: `password`

**User Account:**
- Email: `user@smdp.com`
- Password: `password`

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### Admin Routes
- `GET /api/admin/dashboard` - Admin dashboard stats
- `GET /api/admin/meters` - All meters
- `GET /api/admin/users` - All users
- `GET /api/admin/readings` - All readings
- `GET /api/admin/alerts` - System alerts

### User Routes
- `GET /api/user/dashboard` - User dashboard stats
- `GET /api/user/meter` - User's meter
- `GET /api/user/readings` - User's readings
- `GET /api/user/alerts` - User's alerts

### IoT Data Ingestion
- `POST /api/iot/readings` - Single reading ingestion
- `POST /api/iot/batch` - Batch reading ingestion

### System
- `GET /api/health` - Health check
- `GET /api/system/stats` - System statistics

## Docker Commands

### Build and Run
```bash
docker-compose up --build
```

### Stop Services
```bash
docker-compose down
```

### View Logs
```bash
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Rebuild Specific Service
```bash
docker-compose build backend
docker-compose up backend
```

## Architecture

### Backend (Flask)
- Runs on port 5000
- Manages API, authentication, and data processing
- In-memory mock database (replace with real DB for production)
- JWT token-based authentication

### Frontend (Node.js HTTP Server)
- Runs on port 3000
- Static HTML/CSS/JS files
- Client-side logic for admin and user dashboards
- Communicates with backend API via REST

### Network
- Both services connected via Docker bridge network
- Backend accessible to frontend
- Frontend accessible via localhost:3000

## Development

### Backend Changes
1. Edit `backend/app.py`
2. Rebuild: `docker-compose build backend`
3. Restart: `docker-compose up backend`

### Frontend Changes
1. Edit frontend files (`*.html`, `*.js`, `*.css`)
2. Rebuild: `docker-compose build frontend`
3. Restart: `docker-compose up frontend`

### Add Dependencies
- **Python**: Add to `backend/requirements.txt`, rebuild backend
- **Node.js**: Would need to modify `Dockerfile.frontend`

## Production Considerations

1. **Replace mock database** with real PostgreSQL/MongoDB
2. **Implement real Firebase/OAuth authentication**
3. **Use environment variables** for sensitive config
4. **Enable HTTPS/TLS** for API communication
5. **Implement proper logging** with ELK stack or CloudWatch
6. **Add monitoring** with Prometheus/Grafana
7. **Set up CI/CD** with GitHub Actions or GitLab CI
8. **Use secrets management** (AWS Secrets Manager, HashiCorp Vault)
9. **Implement rate limiting** and DDoS protection (AWS WAF)
10. **Enable database backup and replication**

## Next Steps

1. **Database Integration**: Replace mock data with PostgreSQL/MongoDB
2. **Firebase Setup**: Implement real Firebase authentication
3. **Kubernetes Deployment**: Add Helm charts for K8s deployment
4. **Monitoring**: Add Prometheus metrics and Grafana dashboards
5. **Tests**: Add unit and integration tests
6. **API Documentation**: Generate OpenAPI/Swagger documentation

## License

MIT
