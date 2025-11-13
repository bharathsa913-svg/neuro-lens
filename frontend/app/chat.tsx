import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  emotion?: {
    label: string;
    confidence: number;
    valence: number;
    arousal: number;
  };
  ui_hint?: string;
  timestamp: Date;
}

interface ColorTheme {
  primary: string[];
  background: string;
  text: string;
}

const THEMES: { [key: string]: ColorTheme } = {
  calm_blue: {
    primary: ['#4facfe', '#00f2fe'],
    background: '#e3f2fd',
    text: '#0277bd',
  },
  warm_orange: {
    primary: ['#fa709a', '#fee140'],
    background: '#fff3e0',
    text: '#e65100',
  },
  neutral_gray: {
    primary: ['#667eea', '#764ba2'],
    background: '#f5f5f5',
    text: '#424242',
  },
};

export default function ChatScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ColorTheme>(THEMES.neutral_gray);
  const [userId, setUserId] = useState('');
  const [sessionId] = useState(`session_${Date.now()}`);

  useEffect(() => {
    loadUserId();
    addWelcomeMessage();
  }, []);

  const loadUserId = async () => {
    try {
      const id = await AsyncStorage.getItem('user_id');
      if (id) {
        setUserId(id);
      }
    } catch (error) {
      console.error('Error loading user ID:', error);
    }
  };

  const addWelcomeMessage = () => {
    setMessages([
      {
        role: 'assistant',
        text: "Hi! I'm NeuroLens, your emotionally intelligent assistant. I can sense how you're feeling and adapt my responses to support you better. How are you today?",
        timestamp: new Date(),
      },
    ]);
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

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      text: inputText.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await axios.post(`${BACKEND_URL}/api/chat`, {
        user_id: userId,
        text: userMessage.text,
        session_id: sessionId,
      });

      const assistantMessage: Message = {
        role: 'assistant',
        text: response.data.response,
        emotion: {
          label: response.data.emotion_analysis.emotion_label,
          confidence: response.data.emotion_analysis.confidence,
          valence: response.data.emotion_analysis.valence,
          arousal: response.data.emotion_analysis.arousal,
        },
        ui_hint: response.data.ui_hint,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // Update theme based on emotion
      const theme = THEMES[response.data.color_theme] || THEMES.neutral_gray;
      setCurrentTheme(theme);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        role: 'assistant',
        text: "I'm sorry, I'm having trouble connecting right now. Please try again.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  const renderMessage = (message: Message, index: number) => {
    const isUser = message.role === 'user';

    return (
      <View
        key={index}
        style={[
          styles.messageContainer,
          isUser ? styles.userMessageContainer : styles.assistantMessageContainer,
        ]}
      >
        {!isUser && message.emotion && (
          <View style={styles.emotionBadge}>
            <Ionicons
              name={getEmotionIcon(message.emotion.label) as any}
              size={16}
              color={currentTheme.text}
            />
            <Text style={[styles.emotionText, { color: currentTheme.text }]}>
              {message.emotion.label} ({Math.round(message.emotion.confidence * 100)}%)
            </Text>
          </View>
        )}

        <View
          style={[
            styles.messageBubble,
            isUser ? styles.userBubble : styles.assistantBubble,
            { backgroundColor: isUser ? currentTheme.primary[0] : 'white' },
          ]}
        >
          <Text
            style={[
              styles.messageText,
              { color: isUser ? 'white' : '#333' },
            ]}
          >
            {message.text}
          </Text>
        </View>

        {!isUser && message.ui_hint && (
          <TouchableOpacity style={styles.hintButton}>
            <Ionicons name="bulb-outline" size={16} color={currentTheme.text} />
            <Text style={[styles.hintText, { color: currentTheme.text }]}>
              {message.ui_hint}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <LinearGradient
        colors={currentTheme.primary}
        style={styles.header}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>NeuroLens Chat</Text>
          <Text style={styles.headerSubtitle}>Emotionally Adaptive</Text>
        </View>
        <TouchableOpacity
          style={styles.statsButton}
          onPress={() => router.push('/stats')}
        >
          <Ionicons name="stats-chart" size={24} color="white" />
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView
        ref={scrollViewRef}
        style={[styles.messagesContainer, { backgroundColor: currentTheme.background }]}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((message, index) => renderMessage(message, index))}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={currentTheme.text} />
            <Text style={[styles.loadingText, { color: currentTheme.text }]}>
              Analyzing emotion...
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Share how you're feeling..."
          placeholderTextColor="#999"
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            { backgroundColor: inputText.trim() ? currentTheme.primary[0] : '#ccc' },
          ]}
          onPress={sendMessage}
          disabled={!inputText.trim() || isLoading}
        >
          <Ionicons name="send" size={24} color="white" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
  },
  statsButton: {
    padding: 8,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
  messageContainer: {
    marginBottom: 16,
  },
  userMessageContainer: {
    alignItems: 'flex-end',
  },
  assistantMessageContainer: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  emotionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  emotionText: {
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '600',
  },
  hintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  hintText: {
    fontSize: 13,
    marginLeft: 6,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  loadingText: {
    marginLeft: 12,
    fontSize: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  input: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    maxHeight: 100,
    marginRight: 8,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});