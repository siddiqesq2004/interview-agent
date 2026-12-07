# Deployment Guide

This platform is containerized and ready for deployment on a Linux VPS.

## Prerequisites
- A Linux VPS (Ubuntu 22.04 LTS recommended)
- Minimum 4GB RAM (8GB+ recommended for AI/Whisper processing)
- Docker and Docker Compose installed
- Domain name pointing to the VPS IP (e.g., `interviewagent.rademics.ai`)

## 1. Domain Configuration
Point your DNS A-Record for `interviewagent.rademics.ai` to your VPS public IP address.

## 2. Server Setup
SSH into your VPS and install Docker:
```bash
sudo apt update
sudo apt install docker.io docker-compose -y
```

## 3. Clone Repository
```bash
git clone <your-repo-url> interview-platform
cd interview-platform
```

## 4. Environment Variables
Copy `.env.example` to `.env` and fill in secure passwords, JWT secrets, and API Keys.
```bash
cp .env.example .env
nano .env
```
Ensure `POSTGRES_SERVER=db` is set correctly for Docker internal routing.

## 5. Build and Deploy
```bash
docker-compose up -d --build
```
This will start:
- PostgreSQL (Database)
- Redis (Broker)
- FastAPI (Backend API)
- Celery Worker (AI Processing)
- Next.js (Frontend)
- Nginx (Reverse Proxy)

## 6. SSL Configuration (Certbot)
To secure the platform with HTTPS:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d interviewagent.rademics.ai
```

## 7. Run Database Migrations
Once containers are up, run the initial database migrations:
```bash
docker-compose exec backend alembic revision --autogenerate -m "Initial structure"
docker-compose exec backend alembic upgrade head
```

The platform is now live! Access the Super Admin dashboard at `https://interviewagent.rademics.ai/admin/dashboard` (you will need to insert a superadmin user directly into the database for the first login).
