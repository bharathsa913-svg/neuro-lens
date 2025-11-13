import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function HomeScreen() {
  const router = useRouter();
  const [hasConsent, setHasConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkConsent();
  }, []);

  const checkConsent = async () => {
    try {
      const consent = await AsyncStorage.getItem('consent_given');
      setHasConsent(consent === 'true');
    } catch (error) {
      console.error('Error checking consent:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const navigateToChat = () => {
    if (hasConsent) {
      router.push('/chat');
    } else {
      router.push('/consent');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={['#667eea', '#764ba2']}
      style={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="pulse" size={80} color="white" />
        </View>
        
        <Text style={styles.title}>NeuroLens</Text>
        <Text style={styles.subtitle}>Emotionally Intelligent Assistant</Text>
        
        <View style={styles.featureContainer}>
          <View style={styles.feature}>
            <Ionicons name="chatbubbles-outline" size={32} color="white" />
            <Text style={styles.featureText}>Text Analysis</Text>
          </View>
          
          <View style={styles.feature}>
            <Ionicons name="camera-outline" size={32} color="white" />
            <Text style={styles.featureText}>Facial Detection</Text>
            <Text style={styles.comingSoon}>(Coming Soon)</Text>
          </View>
          
          <View style={styles.feature}>
            <Ionicons name="mic-outline" size={32} color="white" />
            <Text style={styles.featureText}>Voice Analysis</Text>
            <Text style={styles.comingSoon}>(Coming Soon)</Text>
          </View>
        </View>
        
        <TouchableOpacity
          style={styles.startButton}
          onPress={navigateToChat}
        >
          <Text style={styles.startButtonText}>Start Chat</Text>
          <Ionicons name="arrow-forward" size={24} color="#667eea" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.linkButton}
          onPress={() => router.push('/stats')}
        >
          <Text style={styles.linkText}>View Emotion Stats</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: 48,
  },
  featureContainer: {
    width: '100%',
    marginBottom: 48,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  featureText: {
    color: 'white',
    fontSize: 16,
    marginLeft: 16,
    fontWeight: '600',
    flex: 1,
  },
  comingSoon: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontStyle: 'italic',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#667eea',
    marginRight: 8,
  },
  linkButton: {
    marginTop: 24,
  },
  linkText: {
    color: 'white',
    fontSize: 16,
    textDecorationLine: 'underline',
  },
  loadingText: {
    fontSize: 18,
    color: '#667eea',
  },
});