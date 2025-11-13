import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function ConsentScreen() {
  const router = useRouter();
  const [localOnly, setLocalOnly] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleConsent = async (consentGiven: boolean) => {
    setIsProcessing(true);
    try {
      const userId = await AsyncStorage.getItem('user_id') || `user_${Date.now()}`;
      await AsyncStorage.setItem('user_id', userId);
      await AsyncStorage.setItem('consent_given', consentGiven.toString());
      await AsyncStorage.setItem('local_only', localOnly.toString());

      // Save to backend
      await axios.post(`${BACKEND_URL}/api/consent`, {
        user_id: userId,
        consent_given: consentGiven,
        local_only: localOnly,
      });

      if (consentGiven) {
        router.replace('/chat');
      } else {
        router.replace('/');
      }
    } catch (error) {
      console.error('Error saving consent:', error);
      alert('Error saving preferences. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.iconContainer}>
          <Ionicons name="shield-checkmark" size={64} color="#667eea" />
        </View>

        <Text style={styles.title}>Privacy & Consent</Text>
        
        <View style={styles.card}>
          <Text style={styles.heading}>How NeuroLens Works</Text>
          <Text style={styles.text}>
            NeuroLens analyzes your text messages (and optionally camera/voice in future) to understand your emotional state and adapt conversations accordingly.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Data Processing</Text>
          <Text style={styles.text}>
            • Text is analyzed to detect emotions{"\n"}
            • Conversations are stored to improve your experience{"\n"}
            • Emotion patterns help us provide better support{"\n"}
            • You can delete your data anytime
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Your Choice</Text>
          <View style={styles.switchContainer}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Local Processing Only</Text>
                <Text style={styles.switchDescription}>
                  Process data on your device when possible
                </Text>
              </View>
              <Switch
                value={localOnly}
                onValueChange={setLocalOnly}
                trackColor={{ false: '#ccc', true: '#667eea' }}
                thumbColor={localOnly ? '#764ba2' : '#f4f3f4'}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Important Notes</Text>
          <Text style={styles.text}>
            • NeuroLens is not a medical tool{"\n"}
            • We don't diagnose mental health conditions{"\n"}
            • For emergencies, contact professional help{"\n"}
            • Your privacy is our priority
          </Text>
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, styles.acceptButton]}
            onPress={() => handleConsent(true)}
            disabled={isProcessing}
          >
            <Text style={styles.acceptButtonText}>
              {isProcessing ? 'Processing...' : 'Agree & Continue'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.declineButton]}
            onPress={() => handleConsent(false)}
            disabled={isProcessing}
          >
            <Text style={styles.declineButtonText}>Decline</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    padding: 24,
  },
  iconContainer: {
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 24,
  },
  card: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  heading: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  text: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
  },
  switchContainer: {
    marginTop: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  switchDescription: {
    fontSize: 13,
    color: '#999',
  },
  buttonContainer: {
    marginTop: 16,
    marginBottom: 32,
  },
  button: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  acceptButton: {
    backgroundColor: '#667eea',
  },
  acceptButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  declineButton: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#ddd',
  },
  declineButtonText: {
    color: '#666',
    fontSize: 18,
    fontWeight: '600',
  },
});