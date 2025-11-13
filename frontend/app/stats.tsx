import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface EmotionStats {
  avg_valence: number;
  avg_arousal: number;
  emotion_distribution: { [key: string]: number };
  recent_emotions: any[];
}

export default function StatsScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<EmotionStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const userId = await AsyncStorage.getItem('user_id');
      if (!userId) {
        setIsLoading(false);
        return;
      }

      const response = await axios.get(`${BACKEND_URL}/api/emotion-stats/${userId}`);
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getEmotionIcon = (emotion: string) => {
    const icons: { [key: string]: string } = {
      happy: 'happy-outline',
      sad: 'sad-outline',
      anxious: 'alert-circle-outline',
      angry: 'flash-outline',
      fearful: 'warning-outline',
      excited: 'star-outline',
      bored: 'moon-outline',
      neutral: 'ellipse-outline',
    };
    return icons[emotion] || 'help-circle-outline';
  };

  const getEmotionColor = (emotion: string) => {
    const colors: { [key: string]: string } = {
      happy: '#4caf50',
      sad: '#2196f3',
      anxious: '#ff9800',
      angry: '#f44336',
      fearful: '#9c27b0',
      excited: '#ff5722',
      bored: '#607d8b',
      neutral: '#9e9e9e',
    };
    return colors[emotion] || '#9e9e9e';
  };

  const getValenceLabel = (valence: number) => {
    if (valence > 0.3) return 'Positive';
    if (valence < -0.3) return 'Negative';
    return 'Neutral';
  };

  const getArousalLabel = (arousal: number) => {
    if (arousal > 0.7) return 'High Energy';
    if (arousal < 0.3) return 'Calm';
    return 'Moderate';
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  if (!stats || stats.recent_emotions.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Emotion Stats</Text>
        </View>
        <View style={styles.emptyState}>
          <Ionicons name="stats-chart-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No emotion data yet</Text>
          <Text style={styles.emptySubtext}>Start chatting to see your emotion patterns</Text>
          <TouchableOpacity
            style={styles.startButton}
            onPress={() => router.push('/chat')}
          >
            <Text style={styles.startButtonText}>Start Chat</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.gradientHeader}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.gradientHeaderTitle}>Emotion Insights</Text>
      </LinearGradient>

      <ScrollView style={styles.content}>
        {/* Overall Mood */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Overall Emotional State</Text>
          <View style={styles.moodRow}>
            <View style={styles.moodItem}>
              <Text style={styles.moodLabel}>Valence</Text>
              <View
                style={[
                  styles.moodIndicator,
                  {
                    backgroundColor:
                      stats.avg_valence > 0 ? '#4caf50' : stats.avg_valence < 0 ? '#f44336' : '#9e9e9e',
                  },
                ]}
              >
                <Text style={styles.moodValue}>
                  {getValenceLabel(stats.avg_valence)}
                </Text>
              </View>
            </View>
            <View style={styles.moodItem}>
              <Text style={styles.moodLabel}>Energy</Text>
              <View
                style={[
                  styles.moodIndicator,
                  {
                    backgroundColor:
                      stats.avg_arousal > 0.7 ? '#ff9800' : stats.avg_arousal < 0.3 ? '#2196f3' : '#9c27b0',
                  },
                ]}
              >
                <Text style={styles.moodValue}>
                  {getArousalLabel(stats.avg_arousal)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Emotion Distribution */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Emotion Distribution</Text>
          {Object.entries(stats.emotion_distribution)
            .sort((a, b) => b[1] - a[1])
            .map(([emotion, count]) => {
              const total = Object.values(stats.emotion_distribution).reduce((a, b) => a + b, 0);
              const percentage = (count / total) * 100;
              return (
                <View key={emotion} style={styles.emotionRow}>
                  <View style={styles.emotionInfo}>
                    <Ionicons
                      name={getEmotionIcon(emotion) as any}
                      size={24}
                      color={getEmotionColor(emotion)}
                    />
                    <Text style={styles.emotionLabel}>{emotion}</Text>
                  </View>
                  <View style={styles.emotionBar}>
                    <View
                      style={[
                        styles.emotionBarFill,
                        {
                          width: `${percentage}%`,
                          backgroundColor: getEmotionColor(emotion),
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.emotionCount}>{count}</Text>
                </View>
              );
            })}
        </View>

        {/* Recent Emotions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Emotions</Text>
          {stats.recent_emotions.slice(0, 5).map((emotion, index) => (
            <View key={index} style={styles.recentEmotionRow}>
              <Ionicons
                name={getEmotionIcon(emotion.emotion_label) as any}
                size={20}
                color={getEmotionColor(emotion.emotion_label)}
              />
              <Text style={styles.recentEmotionLabel}>{emotion.emotion_label}</Text>
              <Text style={styles.recentEmotionConfidence}>
                {Math.round(emotion.confidence * 100)}%
              </Text>
            </View>
          ))}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 40,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  gradientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 40,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 12,
  },
  gradientHeaderTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginLeft: 12,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  moodRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  moodItem: {
    alignItems: 'center',
  },
  moodLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  moodIndicator: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  moodValue: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  emotionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  emotionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 120,
  },
  emotionLabel: {
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  emotionBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  emotionBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  emotionCount: {
    fontSize: 14,
    color: '#666',
    width: 30,
    textAlign: 'right',
  },
  recentEmotionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  recentEmotionLabel: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    marginLeft: 12,
    textTransform: 'capitalize',
  },
  recentEmotionConfidence: {
    fontSize: 14,
    color: '#666',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  startButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 24,
  },
  startButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});