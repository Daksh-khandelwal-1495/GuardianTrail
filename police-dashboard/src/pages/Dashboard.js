import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Chip,
  Alert,
  Button
} from '@mui/material';
import {
  People,
  Warning,
  LocationOn,
  TrendingUp,
  Emergency,
  Shield
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

import { DashboardService } from '../services/DashboardService';
import { useSocket } from '../context/SocketContext';
import TouristHeatMap from '../components/Maps/TouristHeatMap';
import EmergencyAlert from '../components/Alerts/EmergencyAlert';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

function Dashboard() {
  const [stats, setStats] = useState({
    totalTourists: 0,
    activeTourists: 0,
    emergencyAlerts: 0,
    riskZones: 0
  });
  
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [touristData, setTouristData] = useState([]);
  const [alertTrends, setAlertTrends] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newEmergency, setNewEmergency] = useState(null);
  
  const socket = useSocket();

  useEffect(() => {
    loadDashboardData();
    setupSocketListeners();
  }, []);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      const [statsData, alertsData, trendsData, touristsData] = await Promise.all([
        DashboardService.getStats(),
        DashboardService.getRecentAlerts(),
        DashboardService.getAlertTrends(),
        DashboardService.getTouristDistribution()
      ]);
      
      setStats(statsData);
      setRecentAlerts(alertsData);
      setAlertTrends(trendsData);
      setTouristData(touristsData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setupSocketListeners = () => {
    if (!socket) return;

    socket.on('new-sos', (emergencyData) => {
      setNewEmergency(emergencyData);
      // Update stats
      setStats(prev => ({
        ...prev,
        emergencyAlerts: prev.emergencyAlerts + 1
      }));
    });

    socket.on('location-updated', (locationData) => {
      // Update tourist locations in real-time
      // This would trigger map updates
    });

    socket.on('stats-updated', (updatedStats) => {
      setStats(updatedStats);
    });

    return () => {
      socket.off('new-sos');
      socket.off('location-updated');
      socket.off('stats-updated');
    };
  };

  const handleEmergencyResponse = (emergencyId, action) => {
    // Handle emergency response actions
    setNewEmergency(null);
    
    if (socket) {
      socket.emit('emergency-response', {
        emergencyId,
        action,
        responderId: 'current-user-id',
        timestamp: new Date().toISOString()
      });
    }
  };

  const StatCard = ({ title, value, icon, color, trend }) => (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography color="textSecondary" variant="h6">
              {title}
            </Typography>
            <Typography variant="h3" component="div">
              {value}
            </Typography>
            {trend && (
              <Typography color={trend > 0 ? 'error.main' : 'success.main'}>
                {trend > 0 ? '+' : ''}{trend}% from yesterday
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              backgroundColor: color,
              borderRadius: '50%',
              p: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {React.cloneElement(icon, { sx: { color: 'white', fontSize: 30 } })}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  const getAlertSeverity = (type) => {
    switch (type) {
      case 'emergency': return 'error';
      case 'warning': return 'warning';
      case 'info': return 'info';
      default: return 'info';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'error';
      case 'responding': return 'warning';
      case 'resolved': return 'success';
      default: return 'default';
    }
  };

  return (
    <Box>
      {/* Emergency Alert Modal */}
      {newEmergency && (
        <EmergencyAlert
          emergency={newEmergency}
          onRespond={(action) => handleEmergencyResponse(newEmergency.id, action)}
          onDismiss={() => setNewEmergency(null)}
        />
      )}

      {/* Page Title */}
      <Typography variant="h4" component="h1" gutterBottom>
        Tourism Safety Dashboard
      </Typography>
      
      <Typography variant="body1" color="textSecondary" gutterBottom sx={{ mb: 3 }}>
        Real-time monitoring and incident response system
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Tourists"
            value={stats.totalTourists}
            icon={<People />}
            color="#1976d2"
            trend={5}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Now"
            value={stats.activeTourists}
            icon={<LocationOn />}
            color="#4caf50"
            trend={2}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Emergency Alerts"
            value={stats.emergencyAlerts}
            icon={<Emergency />}
            color="#f44336"
            trend={-10}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Risk Zones"
            value={stats.riskZones}
            icon={<Warning />}
            color="#ff9800"
            trend={0}
          />
        </Grid>
      </Grid>

      {/* Main Content Grid */}
      <Grid container spacing={3}>
        {/* Tourist Heat Map */}
        <Grid item xs={12} lg={8}>
          <Paper sx={{ p: 2, height: 400 }}>
            <Typography variant="h6" gutterBottom>
              Tourist Distribution
            </Typography>
            <TouristHeatMap />
          </Paper>
        </Grid>

        {/* Tourist Distribution Chart */}
        <Grid item xs={12} lg={4}>
          <Paper sx={{ p: 2, height: 400 }}>
            <Typography variant="h6" gutterBottom>
              Tourist by Region
            </Typography>
            <ResponsiveContainer width="100%" height="85%">
              <PieChart>
                <Pie
                  data={touristData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {touristData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Alert Trends */}
        <Grid item xs={12} lg={8}>
          <Paper sx={{ p: 2, height: 300 }}>
            <Typography variant="h6" gutterBottom>
              Alert Trends (Last 7 Days)
            </Typography>
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={alertTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="alerts" stroke="#f44336" strokeWidth={2} />
                <Line type="monotone" dataKey="resolved" stroke="#4caf50" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Recent Alerts */}
        <Grid item xs={12} lg={4}>
          <Paper sx={{ p: 2, height: 300 }}>
            <Typography variant="h6" gutterBottom>
              Recent Alerts
            </Typography>
            <List sx={{ maxHeight: 240, overflow: 'auto' }}>
              {recentAlerts.map((alert, index) => (
                <ListItem key={index} divider>
                  <ListItemIcon>
                    {alert.type === 'emergency' ? (
                      <Emergency color="error" />
                    ) : alert.type === 'warning' ? (
                      <Warning color="warning" />
                    ) : (
                      <Shield color="info" />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={alert.message}
                    secondary={
                      <Box display="flex" alignItems="center" gap={1} mt={1}>
                        <Typography variant="caption">
                          {new Date(alert.timestamp).toLocaleString()}
                        </Typography>
                        <Chip
                          label={alert.status}
                          size="small"
                          color={getStatusColor(alert.status)}
                          variant="outlined"
                        />
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Quick Actions */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Box display="flex" gap={2} flexWrap="wrap">
              <Button variant="outlined" startIcon={<Emergency />} color="error">
                View Active Emergencies
              </Button>
              <Button variant="outlined" startIcon={<People />}>
                Generate Tourist Report
              </Button>
              <Button variant="outlined" startIcon={<Warning />}>
                Update Risk Zones
              </Button>
              <Button variant="outlined" startIcon={<Shield />}>
                System Health Check
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Dashboard;