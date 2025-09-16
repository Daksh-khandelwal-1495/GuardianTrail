import React, { useEffect, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Vibration,
  Platform
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const PanicButton = ({ onPress, isActive, isLoading }) => {
  const { t } = useTranslation();
  const scaleAnimation = useRef(new Animated.Value(1)).current;
  const rotateAnimation = useRef(new Animated.Value(0)).current;
  const glowAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActive) {
      // Start glow animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: false
          }),
          Animated.timing(glowAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: false
          })
        ])
      ).start();
    } else {
      glowAnimation.setValue(0);
    }
  }, [isActive]);

  const handlePressIn = () => {
    if (isLoading) return;
    
    Animated.timing(scaleAnimation, {
      toValue: 0.95,
      duration: 100,
      useNativeDriver: true
    }).start();

    // Provide haptic feedback
    if (Platform.OS === 'ios') {
      Vibration.vibrate();
    } else {
      Vibration.vibrate(100);
    }
  };

  const handlePressOut = () => {
    if (isLoading) return;
    
    Animated.timing(scaleAnimation, {
      toValue: 1,
      duration: 100,
      useNativeDriver: true
    }).start();
  };

  const handlePress = () => {
    if (isLoading) return;

    // Rotation animation for feedback
    Animated.sequence([
      Animated.timing(rotateAnimation, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true
      }),
      Animated.timing(rotateAnimation, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true
      })
    ]).start();

    onPress();
  };

  const glowStyle = {
    shadowOpacity: glowAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.8]
    }),
    shadowRadius: glowAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 20]
    })
  };

  const rotateStyle = {
    transform: [
      {
        rotate: rotateAnimation.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '5deg']
        })
      }
    ]
  };

  const buttonColor = isActive ? '#FF6B6B' : '#FF3333';
  const buttonSize = 150;

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.buttonContainer,
          glowStyle,
          rotateStyle,
          {
            shadowColor: buttonColor,
            transform: [{ scale: scaleAnimation }]
          }
        ]}
      >
        <TouchableOpacity
          style={[
            styles.button,
            {
              backgroundColor: buttonColor,
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize / 2
            }
          ]}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={0.8}
          disabled={isLoading}
        >
          <View style={styles.buttonContent}>
            {isLoading ? (
              <ActivityIndicator size="large" color="white" />
            ) : (
              <>
                <Ionicons
                  name={isActive ? "stop-circle" : "alert-circle"}
                  size={60}
                  color="white"
                />
                <Text style={styles.buttonText}>
                  {isActive ? t('emergency.stop') : t('emergency.sos')}
                </Text>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Animated.View>
      
      {/* Ring indicators for active state */}
      {isActive && (
        <>
          <Animated.View
            style={[
              styles.ring,
              styles.ring1,
              {
                transform: [{ scale: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.3]
                }) }],
                opacity: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 0]
                })
              }
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              styles.ring2,
              {
                transform: [{ scale: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.6]
                }) }],
                opacity: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.3, 0]
                })
              }
            ]}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  buttonContainer: {
    shadowOffset: {
      width: 0,
      height: 0
    },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 10
  },
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.3)'
  },
  buttonContent: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 8,
    textAlign: 'center'
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 150,
    borderColor: '#FF6B6B'
  },
  ring1: {
    width: 150,
    height: 150
  },
  ring2: {
    width: 150,
    height: 150
  }
});

export default PanicButton;