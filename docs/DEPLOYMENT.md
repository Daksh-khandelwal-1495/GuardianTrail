# 🚀 GuardianTrail Deployment Guide

This guide provides step-by-step instructions for deploying the GuardianTrail Smart Tourist Safety Monitoring System.

## 📋 Prerequisites

### System Requirements
- Docker and Docker Compose installed
- Node.js 16+ (for local development)
- Python 3.8+ (for ML service development)
- PostgreSQL 13+ (if running without Docker)
- Git

### Required Accounts/Services
- Infura or Alchemy account (for blockchain)
- MapBox account (for maps)
- Twilio account (for SMS alerts)
- Email service (Gmail/SendGrid)

## 🔧 Environment Setup

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd GuardianTrail
```

### 2. Environment Configuration

Copy environment files and configure:

```bash
# Backend environment
cp backend/.env.example backend/.env

# Blockchain environment  
cp blockchain/.env.example blockchain/.env

# ML Service environment
cp ml-service/.env.example ml-service/.env
```

### 3. Configure Environment Variables

Edit each `.env` file with your specific values:

#### Backend (.env)
```env
# Database
DB_HOST=postgres
DB_PORT=5432
DB_NAME=guardiantrail
DB_USER=admin
DB_PASS=your-secure-password

# JWT
JWT_SECRET=your-super-secret-jwt-key-256-bit-minimum

# External APIs
MAPBOX_ACCESS_TOKEN=your-mapbox-token
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token

# Blockchain
BLOCKCHAIN_RPC=http://ganache:8545
TOURIST_DIGITAL_ID_ADDRESS=contract-address-after-deployment
```

#### Blockchain (.env)
```env
PRIVATE_KEY=your-ethereum-private-key-for-deployment
INFURA_PROJECT_ID=your-infura-project-id
ETHERSCAN_API_KEY=your-etherscan-api-key
```

## 🐳 Docker Deployment (Recommended)

### Quick Start
```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

### Step-by-Step Deployment

1. **Start Database and Redis**
```bash
docker-compose up -d postgres redis
```

2. **Deploy Smart Contracts**
```bash
# Start local blockchain
docker-compose up -d ganache

# Deploy contracts
cd blockchain
npm install
npm run deploy:local

# Note the contract address from output
```

3. **Update Backend Configuration**
```bash
# Update backend/.env with deployed contract address
TOURIST_DIGITAL_ID_ADDRESS=0x...deployed-address...
```

4. **Start All Services**
```bash
docker-compose up -d
```

5. **Verify Deployment**
```bash
# Check service health
curl http://localhost:3000/health      # Backend API
curl http://localhost:5000/health      # ML Service
curl http://localhost:3001             # Police Dashboard
```

## 🌐 Production Deployment

### AWS Deployment

#### 1. EC2 Setup
```bash
# Launch EC2 instance (t3.large or higher recommended)
# Install Docker and Docker Compose
sudo yum update -y
sudo amazon-linux-extras install docker
sudo service docker start
sudo usermod -a -G docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/1.29.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

#### 2. Database Setup
```bash
# Use RDS for production PostgreSQL
# Create RDS instance and update DB_HOST in .env files
```

#### 3. Load Balancer Configuration
```bash
# Create Application Load Balancer
# Configure target groups for different services
# Backend: Port 3000
# Dashboard: Port 3001
# ML Service: Port 5000
```

### Kubernetes Deployment

#### 1. Create Namespace
```bash
kubectl create namespace guardiantrail
```

#### 2. Deploy Services
```bash
# Apply Kubernetes manifests
kubectl apply -f k8s/ -n guardiantrail

# Check deployment status
kubectl get pods -n guardiantrail
```

## 📱 Mobile App Deployment

### React Native App

#### 1. Development Build
```bash
cd mobile-app
npm install
expo start
```

#### 2. Production Build
```bash
# For Android
expo build:android

# For iOS  
expo build:ios
```

#### 3. App Store Submission
- Follow Expo's guidelines for store submission
- Configure app signing certificates
- Submit for review

## 🔒 Security Configuration

### SSL/TLS Setup
```bash
# Use Let's Encrypt for free SSL certificates
sudo certbot --nginx -d your-domain.com
```

### Firewall Rules
```bash
# Allow only necessary ports
sudo ufw allow 22      # SSH
sudo ufw allow 80      # HTTP
sudo ufw allow 443     # HTTPS
sudo ufw enable
```

### Environment Security
- Never commit `.env` files to version control
- Use AWS Secrets Manager or similar for production secrets
- Enable 2FA for all service accounts
- Regular security audits and updates

## 📊 Monitoring and Logging

### Health Monitoring
```bash
# Setup health check endpoints monitoring
# Backend: GET /health
# ML Service: GET /health
# Database: Connection check
```

### Log Management
```bash
# Configure log aggregation (ELK Stack or CloudWatch)
# Set up log rotation
# Monitor error rates and response times
```

## 🧪 Testing the Deployment

### 1. API Testing
```bash
# Test backend API
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpass"}'
```

### 2. Smart Contract Testing
```bash
cd blockchain
npm test
```

### 3. ML Service Testing
```bash
curl -X POST http://localhost:5000/analyze-movement \
  -H "Content-Type: application/json" \
  -d '{"tourist_id":"123","current_location":{"latitude":28.6139,"longitude":77.2090}}'
```

### 4. Mobile App Testing
```bash
# Use Expo client for testing
# Install Expo Go on mobile device
# Scan QR code from expo start
```

## 🔄 Updates and Maintenance

### Rolling Updates
```bash
# Update single service
docker-compose up -d --no-deps backend

# Update all services
docker-compose pull
docker-compose up -d
```

### Database Migrations
```bash
# Run database migrations
docker-compose exec backend npm run migrate
```

### Backup Strategy
```bash
# Database backup
docker-compose exec postgres pg_dump -U admin guardiantrail > backup.sql

# Restore database
docker-compose exec -i postgres psql -U admin guardiantrail < backup.sql
```

## 🚨 Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
docker-compose logs service-name

# Check resource usage
docker stats

# Restart specific service
docker-compose restart service-name
```

#### Database Connection Issues
```bash
# Check database status
docker-compose exec postgres pg_isready -U admin

# Reset database (CAUTION: DATA LOSS)
docker-compose down -v
docker-compose up -d postgres
```

#### Blockchain Issues
```bash
# Reset local blockchain
docker-compose restart ganache

# Redeploy contracts
cd blockchain
npm run deploy:local
```

## 📞 Support

For deployment issues:
1. Check logs: `docker-compose logs -f`
2. Verify environment variables
3. Check network connectivity
4. Review firewall settings
5. Contact support team

## 🎯 Performance Optimization

### Production Optimizations
- Enable Redis caching
- Configure CDN for static assets
- Optimize database queries
- Use connection pooling
- Enable gzip compression
- Configure horizontal scaling

---

**🏆 Congratulations!** Your GuardianTrail system should now be fully deployed and operational. The system provides comprehensive tourist safety monitoring with real-time alerts, blockchain-based identity verification, and AI-powered anomaly detection.

Remember to regularly update dependencies, monitor system health, and backup your data!