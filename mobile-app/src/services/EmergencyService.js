import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SocketService } from './SocketService';
import { BlockchainService } from './BlockchainService';
import { NotificationService } from './NotificationService';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

export class EmergencyService {
  /**
   * Trigger SOS emergency alert
   */
  static async triggerSOS(emergencyData) {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.post(
        `${API_BASE_URL}/alerts/sos`,
        emergencyData,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        // Emit real-time alert via socket
        SocketService.emit('sos-alert', {
          emergencyId: response.data.emergencyId,
          location: emergencyData.location,
          timestamp: emergencyData.timestamp,
          touristId: emergencyData.touristId
        });

        // Store emergency info locally
        await AsyncStorage.setItem(
          'activeEmergency', 
          JSON.stringify({
            id: response.data.emergencyId,
            startTime: emergencyData.timestamp,
            location: emergencyData.location
          })
        );

        // Schedule local notifications as backup
        await NotificationService.scheduleEmergencyBackup(response.data.emergencyId);
      }

      return response.data;
    } catch (error) {
      console.error('SOS trigger failed:', error);
      
      // Fallback to local emergency protocols
      await this.triggerOfflineEmergency(emergencyData);
      
      throw new Error(
        error.response?.data?.message || 'Failed to trigger SOS alert'
      );
    }
  }

  /**
   * Cancel active SOS alert
   */
  static async cancelSOS(emergencyId) {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.post(
        `${API_BASE_URL}/alerts/cancel/${emergencyId}`,
        {},
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (response.data.success) {
        // Emit cancellation via socket
        SocketService.emit('sos-cancelled', { emergencyId });

        // Remove from local storage
        await AsyncStorage.removeItem('activeEmergency');

        // Cancel scheduled notifications
        await NotificationService.cancelEmergencyBackup(emergencyId);
      }

      return response.data;
    } catch (error) {
      console.error('SOS cancellation failed:', error);
      throw new Error(
        error.response?.data?.message || 'Failed to cancel SOS alert'
      );
    }
  }

  /**
   * Get active emergency for user
   */
  static async getActiveEmergency(userId) {
    try {
      // First check local storage
      const localEmergency = await AsyncStorage.getItem('activeEmergency');
      if (localEmergency) {
        return JSON.parse(localEmergency);
      }

      // Check with server
      const token = await AsyncStorage.getItem('authToken');
      const response = await axios.get(
        `${API_BASE_URL}/alerts/active/${userId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data.emergency;
    } catch (error) {
      console.error('Failed to get active emergency:', error);
      return null;
    }
  }

  /**
   * Send location to emergency contacts
   */
  static async sendLocationToContacts(contacts, location) {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.post(
        `${API_BASE_URL}/alerts/send-location`,
        {
          contacts,
          location,
          message: 'Emergency: Current location shared'
        },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data;
    } catch (error) {
      console.error('Failed to send location:', error);
      throw error;
    }
  }

  /**
   * Record emergency on blockchain for permanent record
   */
  static async recordOnBlockchain(emergencyId) {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.post(
        `${API_BASE_URL}/blockchain/record-emergency`,
        { emergencyId },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data;
    } catch (error) {
      console.warn('Blockchain recording failed (non-critical):', error);
      // Don't throw - blockchain recording is nice-to-have
      return { success: false, error: error.message };
    }
  }

  /**
   * Trigger offline emergency protocols when network is unavailable
   */
  static async triggerOfflineEmergency(emergencyData) {
    try {
      // Store emergency locally
      const offlineEmergency = {
        id: `offline_${Date.now()}`,
        ...emergencyData,
        isOffline: true,
        needsSync: true
      };

      await AsyncStorage.setItem(
        'offlineEmergency',
        JSON.stringify(offlineEmergency)
      );

      // Show local notification
      await NotificationService.showOfflineEmergencyNotification();

      // Try to use device's native emergency features
      this.triggerDeviceEmergency();

      console.log('Offline emergency protocols activated');
    } catch (error) {
      console.error('Offline emergency failed:', error);
    }
  }

  /**
   * Trigger device-native emergency features
   */
  static triggerDeviceEmergency() {
    // This would integrate with device-specific emergency features
    // For iOS: Emergency SOS
    // For Android: Emergency location service
    
    // Placeholder for future implementation
    console.log('Device emergency features would be triggered here');
  }

  /**
   * Sync offline emergencies when connectivity returns
   */
  static async syncOfflineEmergencies() {
    try {
      const offlineEmergency = await AsyncStorage.getItem('offlineEmergency');
      
      if (offlineEmergency) {
        const emergencyData = JSON.parse(offlineEmergency);
        
        if (emergencyData.needsSync) {
          // Try to sync with server
          await this.triggerSOS(emergencyData);
          
          // Mark as synced
          await AsyncStorage.removeItem('offlineEmergency');
          
          console.log('Offline emergency synced successfully');
        }
      }
    } catch (error) {
      console.error('Failed to sync offline emergency:', error);
    }
  }

  /**
   * Get emergency history for user
   */
  static async getEmergencyHistory(userId) {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.get(
        `${API_BASE_URL}/alerts/history/${userId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data.history;
    } catch (error) {
      console.error('Failed to get emergency history:', error);
      throw error;
    }
  }

  /**
   * Update emergency status
   */
  static async updateEmergencyStatus(emergencyId, status, notes = '') {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.patch(
        `${API_BASE_URL}/alerts/${emergencyId}/status`,
        { status, notes },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data;
    } catch (error) {
      console.error('Failed to update emergency status:', error);
      throw error;
    }
  }

  /**
   * Test emergency system
   */
  static async testEmergencySystem() {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      const response = await axios.post(
        `${API_BASE_URL}/alerts/test`,
        { type: 'system_test' },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      return response.data;
    } catch (error) {
      console.error('Emergency system test failed:', error);
      throw error;
    }
  }
}