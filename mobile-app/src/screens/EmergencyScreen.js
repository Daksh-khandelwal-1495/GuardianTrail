import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Animated,
  Vibration,
  Platform
} from 'react-native';
import { Text, Button, Card, ActivityIndicator } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../context/AuthContext';
import { useLocation } from '../context/LocationContext';
import { EmergencyService } from '../services/EmergencyService';
import { SocketService } from '../services/SocketService';
import PanicButton from '../components/PanicButton';

export default function EmergencyScreen({ navigation }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { currentLocation } = useLocation();
  
  const [isEmergencyActive, setIsEmergencyActive] = useState(false);
  const [emergencyStartTime, setEmergencyStartTime] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [emergencyId, setEmergencyId] = useState(null);
  
  const pulseAnimation = new Animated.Value(1);

  useEffect(() => {
    // Check if there's an active emergency
    checkActiveEmergency();
    
    // Setup socket listeners for emergency responses
    setupSocketListeners();
    
    return () => {
      SocketService.removeAllListeners();
    };
  }, []);

  useEffect(() => {
    if (isEmergencyActive) {
      startPulseAnimation();
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isEmergencyActive]);

  const checkActiveEmergency = async () => {
    try {
      const activeEmergency = await EmergencyService.getActiveEmergency(user.id);
      if (activeEmergency) {
        setIsEmergencyActive(true);
        setEmergencyId(activeEmergency.id);
        setEmergencyStartTime(new Date(activeEmergency.startTime));
      }
    } catch (error) {
      console.error('Failed to check active emergency:', error);
    }
  };

  const setupSocketListeners = () => {
    SocketService.on('emergency-response', (data) => {
      Alert.alert(
        t('emergency.responseReceived'),
        `${t('emergency.helpOnWay')}\n${t('emergency.estimatedTime')}: ${data.estimatedTime} ${t('common.minutes')}`,
        [{ text: t('common.ok') }]
      );
    });

    SocketService.on('emergency-cancelled', () => {
      setIsEmergencyActive(false);
      setEmergencyId(null);
      setEmergencyStartTime(null);
    });
  };

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  const handleEmergencyTrigger = async () => {
    if (isEmergencyActive) {
      handleCancelEmergency();
      return;
    }

    try {
      setIsLoading(true);

      // Get current location
      let location = currentLocation;
      if (!location) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High
          });
        }
      }

      // Trigger emergency
      const emergencyData = {
        userId: user.id,
        touristId: user.touristId,
        location: location ? {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy
        } : null,
        timestamp: new Date().toISOString(),
        deviceInfo: {
          platform: Platform.OS,
          version: Platform.Version
        }
      };

      const response = await EmergencyService.triggerSOS(emergencyData);
      
      if (response.success) {
        setIsEmergencyActive(true);
        setEmergencyId(response.emergencyId);
        setEmergencyStartTime(new Date());
        
        // Vibrate to confirm
        Vibration.vibrate([0, 500, 200, 500]);
        
        // Show confirmation
        Alert.alert(
          t('emergency.sosActivated'),
          t('emergency.helpNotified'),
          [{ text: t('common.ok') }]
        );

        // Send to blockchain for permanent record
        try {
          await EmergencyService.recordOnBlockchain(response.emergencyId);
        } catch (blockchainError) {
          console.warn('Failed to record on blockchain:', blockchainError);
        }
      } else {
        Alert.alert(t('common.error'), response.message);
      }
    } catch (error) {
      console.error('Emergency trigger failed:', error);
      Alert.alert(
        t('common.error'),
        t('emergency.failedToTrigger')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEmergency = () => {
    Alert.alert(
      t('emergency.cancelTitle'),
      t('emergency.cancelMessage'),
      [
        { text: t('common.no'), style: 'cancel' },
        {
          text: t('common.yes'),
          style: 'destructive',
          onPress: async () => {
            try {
              await EmergencyService.cancelSOS(emergencyId);
              setIsEmergencyActive(false);
              setEmergencyId(null);
              setEmergencyStartTime(null);
            } catch (error) {
              Alert.alert(t('common.error'), t('emergency.failedToCancel'));
            }
          }
        }
      ]
    );
  };

  const handleQuickActions = (action) => {
    switch (action) {
      case 'call-police':
        // Direct call to local emergency number
        // This should be configurable based on region
        break;
      case 'medical':
        // Trigger medical emergency
        break;
      case 'fire':
        // Trigger fire emergency
        break;
      case 'send-location':
        // Send location to emergency contacts
        EmergencyService.sendLocationToContacts(user.emergencyContacts, currentLocation);
        break;
    }
  };

  const formatElapsedTime = () => {
    if (!emergencyStartTime) return '';
    
    const now = new Date();
    const elapsed = Math.floor((now - emergencyStartTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{t('emergency.title')}</Text>
        {isEmergencyActive && (
          <View style={styles.statusContainer}>
            <View style={styles.activeIndicator} />
            <Text style={styles.activeText}>
              {t('emergency.active')} - {formatElapsedTime()}
            </Text>
          </View>
        )}
      </View>

      {/* Main Emergency Button */}
      <View style={styles.mainButtonContainer}>
        <Animated.View
          style={[
            styles.panicButtonContainer,
            { transform: [{ scale: pulseAnimation }] }
          ]}
        >
          <PanicButton
            onPress={handleEmergencyTrigger}
            isActive={isEmergencyActive}
            isLoading={isLoading}
          />
        </Animated.View>
        
        <Text style={styles.panicButtonText}>
          {isEmergencyActive ? t('emergency.cancelSOS') : t('emergency.triggerSOS')}
        </Text>
        
        <Text style={styles.instructionText}>
          {t('emergency.instruction')}
        </Text>
      </View>

      {/* Quick Action Buttons */}
      <View style={styles.quickActions}>
        <Text style={styles.quickActionsTitle}>{t('emergency.quickActions')}</Text>
        
        <View style={styles.actionGrid}>
          <Button
            mode="outlined"
            icon="phone"
            onPress={() => handleQuickActions('call-police')}
            style={styles.actionButton}
            compact
          >
            {t('emergency.callPolice')}
          </Button>
          
          <Button
            mode="outlined"
            icon="medical-bag"
            onPress={() => handleQuickActions('medical')}
            style={styles.actionButton}
            compact
          >
            {t('emergency.medical')}
          </Button>
          
          <Button
            mode="outlined"
            icon="fire"
            onPress={() => handleQuickActions('fire')}
            style={styles.actionButton}
            compact
          >
            {t('emergency.fire')}
          </Button>
          
          <Button
            mode="outlined"
            icon="map-marker"
            onPress={() => handleQuickActions('send-location')}
            style={styles.actionButton}
            compact
          >
            {t('emergency.sendLocation')}
          </Button>
        </View>
      </View>

      {/* Emergency Contacts */}
      <Card style={styles.contactsCard}>
        <Card.Title
          title={t('emergency.emergencyContacts')}
          left={(props) => <Ionicons {...props} name="people" size={24} />}
        />
        <Card.Content>
          {user.emergencyContacts?.map((contact, index) => (
            <View key={index} style={styles.contactRow}>
              <Text style={styles.contactName}>{contact.name}</Text>
              <Text style={styles.contactPhone}>{contact.phone}</Text>
            </View>
          ))}
          {(!user.emergencyContacts || user.emergencyContacts.length === 0) && (
            <Text style={styles.noContacts}>
              {t('emergency.noContacts')}
            </Text>
          )}
        </Card.Content>
      </Card>

      {/* Loading Overlay */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#FF6B6B" />
          <Text style={styles.loadingText}>{t('emergency.activating')}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 20
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
    marginTop: 40
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333'
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10
  },
  activeIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF6B6B',
    marginRight: 8
  },
  activeText: {
    color: '#FF6B6B',
    fontWeight: 'bold'
  },
  mainButtonContainer: {
    alignItems: 'center',
    marginBottom: 40
  },
  panicButtonContainer: {
    marginBottom: 20
  },
  panicButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10
  },
  instructionText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 40
  },
  quickActions: {
    marginBottom: 20
  },
  quickActionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333'
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },
  actionButton: {
    width: '48%',
    marginBottom: 10
  },
  contactsCard: {
    marginBottom: 20
  },
  contactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5
  },
  contactName: {
    fontWeight: 'bold'
  },
  contactPhone: {
    color: '#666'
  },
  noContacts: {
    fontStyle: 'italic',
    color: '#999',
    textAlign: 'center'
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16
  }
});