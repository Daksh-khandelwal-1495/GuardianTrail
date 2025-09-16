# GuardianTrail - Smart Tourist Safety Monitoring System 🛡️

A comprehensive AI-powered tourist safety monitoring and incident response system leveraging Blockchain, Geo-Fencing, and Machine Learning technologies.

## 🚀 Project Overview

GuardianTrail addresses the critical need for tourist safety in high-risk and remote areas, particularly in regions like Northeast India. The system provides real-time monitoring, rapid response capabilities, and secure identity verification while maintaining privacy and ease of travel.

## 🏗️ Architecture

```
GuardianTrail/
├── backend/           # Node.js/Express API server
├── mobile-app/        # React Native tourist mobile app
├── police-dashboard/  # React.js police/admin dashboard
├── ml-service/        # Python AI/ML microservice
├── blockchain/        # Solidity smart contracts
├── docs/             # Documentation and API specs
├── docker-compose.yml # Multi-service deployment
└── README.md         # This file
```

## 🔧 Technology Stack

### Backend
- **Node.js + Express.js** - REST API server
- **PostgreSQL** - Primary database
- **Socket.io** - Real-time communications
- **JWT** - Authentication
- **Web3.js** - Blockchain integration

### Mobile App
- **React Native** - Cross-platform mobile development
- **React Navigation** - Navigation
- **React Native Maps** - Geo-fencing and mapping
- **AsyncStorage** - Local data persistence

### Police Dashboard
- **React.js** - Web dashboard
- **Mapbox/Leaflet** - Interactive maps
- **Chart.js** - Data visualizations
- **Socket.io-client** - Real-time updates

### AI/ML Service
- **Python + Flask** - ML microservice
- **Scikit-learn** - Machine learning algorithms
- **NumPy/Pandas** - Data processing
- **Geopy** - Geospatial calculations

### Blockchain
- **Solidity** - Smart contracts
- **Ethereum/Polygon** - Blockchain network
- **Hardhat** - Development framework

## 🌟 Key Features

### Digital Tourist ID Platform
- Blockchain-based secure digital IDs
- KYC integration (Aadhaar/Passport)
- Time-bound validity
- QR code generation and verification

### Mobile Application
- Tourist Safety Score calculation
- Geo-fencing alerts for high-risk zones
- Panic button with live location sharing
- Optional real-time tracking (opt-in)
- Multi-language support (10+ Indian languages)

### AI-Powered Anomaly Detection
- Route deviation detection
- Prolonged inactivity monitoring
- Sudden location drop-off alerts
- Behavioral pattern analysis

### Police & Tourism Dashboard
- Real-time tourist heat maps
- Risk zone visualizations
- Alert management system
- Automated E-FIR generation
- Digital ID verification

### IoT Integration (Optional)
- Smart wearable devices
- Health monitoring
- Manual SOS triggers
- MQTT communication

## 🚀 Getting Started

### Prerequisites
- Node.js (v16+)
- Python (v3.8+)
- PostgreSQL (v13+)
- React Native development environment
- Blockchain wallet (MetaMask)

### Quick Setup
```bash
# Clone the repository
git clone <repository-url>
cd GuardianTrail

# Start all services with Docker
docker-compose up -d

# Or run individual services:
# Backend
cd backend && npm install && npm start

# Mobile App (requires Expo CLI)
cd mobile-app && npm install && expo start

# Police Dashboard
cd police-dashboard && npm install && npm start

# ML Service
cd ml-service && pip install -r requirements.txt && python app.py
```

## 📱 Application Flow

1. **Tourist Registration**: Digital ID creation at entry points
2. **Journey Tracking**: Real-time location monitoring with geo-fencing
3. **Safety Scoring**: Dynamic risk assessment based on travel patterns
4. **Alert System**: Automated notifications for high-risk situations
5. **Emergency Response**: Panic button triggers immediate assistance
6. **Authority Dashboard**: Real-time monitoring and incident management

## 🛡️ Security & Privacy

- End-to-end encryption for all communications
- Blockchain-based tamper-proof records
- GDPR/Data Protection Act compliance
- Opt-in tracking with granular permissions
- Secure key management

## 🎯 Development Phases

### Phase 1 - MVP Core (Week 1-2)
- [ ] Basic API endpoints
- [ ] Digital ID smart contracts
- [ ] Mobile app core features
- [ ] Police dashboard basics

### Phase 2 - AI Integration (Week 3)
- [ ] ML anomaly detection service
- [ ] Predictive analytics
- [ ] Risk scoring algorithms

### Phase 3 - Advanced Features (Week 4)
- [ ] IoT integration
- [ ] Multi-language support
- [ ] Advanced dashboard features
- [ ] Performance optimization

## 🤝 Contributing

This project is being developed for a national-level hackathon. Contributions, suggestions, and feedback are welcome!

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🏆 Hackathon Information

**Team**: [Your Team Name]  
**Event**: [Hackathon Name]  
**Theme**: Digital India & Public Safety Innovation  
**Tech Stack**: AI/ML, Blockchain, IoT, Mobile Development

---

**Built with ❤️ for safer tourism experiences across India**