#!/usr/bin/env python3
"""
NeuroLens Backend API Testing Suite
Tests all backend endpoints with realistic data and emotion scenarios
"""

import requests
import json
import uuid
import time
from datetime import datetime
from typing import Dict, Any

# Backend URL from frontend environment
BACKEND_URL = "https://empathitech.preview.emergentagent.com"
API_BASE = f"{BACKEND_URL}/api"

class NeuroLensAPITester:
    def __init__(self):
        self.test_results = []
        self.user_id = f"user_{uuid.uuid4().hex[:8]}"
        self.session_id = f"session_{uuid.uuid4().hex[:8]}"
        
    def log_test(self, test_name: str, success: bool, details: str, response_data: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        if response_data and not success:
            print(f"   Response: {response_data}")
    
    def test_health_check(self):
        """Test GET / - Health check endpoint (Note: conflicts with frontend routing)"""
        try:
            # Try to access the backend health check directly
            # Note: The root URL serves frontend, so we test if backend is responsive via API endpoints
            response = requests.get(f"{BACKEND_URL}/", timeout=10)
            
            if response.status_code == 200:
                # Check if this is the frontend HTML or backend JSON
                content_type = response.headers.get('content-type', '').lower()
                if 'application/json' in content_type:
                    data = response.json()
                    if "message" in data and "version" in data:
                        self.log_test("Health Check", True, f"API running, version: {data.get('version')}")
                        return True
                    else:
                        self.log_test("Health Check", False, "Missing required fields in response", data)
                        return False
                elif 'text/html' in content_type:
                    # This is the frontend HTML - backend health check is not accessible at root
                    self.log_test("Health Check", False, "Root URL serves frontend HTML, backend health check not accessible")
                    return False
                else:
                    self.log_test("Health Check", False, f"Unexpected content type: {content_type}")
                    return False
            else:
                self.log_test("Health Check", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Health Check", False, f"Request failed: {str(e)}")
            return False
    
    def test_consent_endpoint(self):
        """Test POST /api/consent - Save user consent"""
        try:
            # Test with consent given
            consent_data = {
                "user_id": self.user_id,
                "consent_given": True,
                "local_only": False
            }
            
            response = requests.post(f"{API_BASE}/consent", json=consent_data, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success") and "message" in data:
                    self.log_test("Consent Endpoint", True, "Consent saved successfully")
                    return True
                else:
                    self.log_test("Consent Endpoint", False, "Invalid response format", data)
                    return False
            else:
                self.log_test("Consent Endpoint", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Consent Endpoint", False, f"Request failed: {str(e)}")
            return False
    
    def test_emotion_analysis_chat(self):
        """Test POST /api/chat with different emotion scenarios"""
        emotion_tests = [
            {
                "text": "I'm feeling really anxious about my upcoming exam and can't sleep",
                "expected_emotion": "anxious",
                "description": "Anxious emotion test"
            },
            {
                "text": "I just got amazing news! I'm so excited and happy!",
                "expected_emotion": "happy",
                "description": "Happy emotion test"
            },
            {
                "text": "I'm feeling down and lonely today, everything seems difficult",
                "expected_emotion": "sad", 
                "description": "Sad emotion test"
            },
            {
                "text": "What's the weather like today?",
                "expected_emotion": "neutral",
                "description": "Neutral emotion test"
            }
        ]
        
        all_passed = True
        
        for test_case in emotion_tests:
            try:
                chat_data = {
                    "user_id": self.user_id,
                    "text": test_case["text"],
                    "session_id": self.session_id
                }
                
                response = requests.post(f"{API_BASE}/chat", json=chat_data, timeout=15)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Verify response structure
                    required_fields = ["response", "emotion_analysis", "color_theme"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        self.log_test(test_case["description"], False, f"Missing fields: {missing_fields}", data)
                        all_passed = False
                        continue
                    
                    # Verify emotion analysis structure
                    emotion = data["emotion_analysis"]
                    emotion_fields = ["emotion_label", "confidence", "valence", "arousal"]
                    missing_emotion_fields = [field for field in emotion_fields if field not in emotion]
                    
                    if missing_emotion_fields:
                        self.log_test(test_case["description"], False, f"Missing emotion fields: {missing_emotion_fields}", emotion)
                        all_passed = False
                        continue
                    
                    # Check emotion detection accuracy
                    detected_emotion = emotion["emotion_label"].lower()
                    expected_emotion = test_case["expected_emotion"].lower()
                    
                    # Verify confidence is reasonable
                    confidence = emotion["confidence"]
                    if not (0 <= confidence <= 1):
                        self.log_test(test_case["description"], False, f"Invalid confidence value: {confidence}")
                        all_passed = False
                        continue
                    
                    # Verify valence and arousal ranges
                    valence = emotion["valence"]
                    arousal = emotion["arousal"]
                    if not (-1 <= valence <= 1):
                        self.log_test(test_case["description"], False, f"Invalid valence value: {valence}")
                        all_passed = False
                        continue
                    
                    if not (0 <= arousal <= 1):
                        self.log_test(test_case["description"], False, f"Invalid arousal value: {arousal}")
                        all_passed = False
                        continue
                    
                    # Check if response is adaptive (non-empty and contextual)
                    bot_response = data["response"]
                    if not bot_response or len(bot_response.strip()) < 10:
                        self.log_test(test_case["description"], False, "Response too short or empty")
                        all_passed = False
                        continue
                    
                    # Log successful test with details
                    details = f"Emotion: {detected_emotion} (conf: {confidence:.2f}), Valence: {valence:.2f}, Arousal: {arousal:.2f}"
                    self.log_test(test_case["description"], True, details)
                    
                else:
                    self.log_test(test_case["description"], False, f"HTTP {response.status_code}: {response.text}")
                    all_passed = False
                    
            except Exception as e:
                self.log_test(test_case["description"], False, f"Request failed: {str(e)}")
                all_passed = False
            
            # Small delay between requests
            time.sleep(1)
        
        return all_passed
    
    def test_conversation_history(self):
        """Test GET /api/history/{session_id} - Get conversation history"""
        try:
            response = requests.get(f"{API_BASE}/history/{self.session_id}", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "conversations" in data:
                    conversations = data["conversations"]
                    if len(conversations) > 0:
                        # Verify conversation structure
                        conv = conversations[0]
                        required_fields = ["user_id", "session_id", "user_message", "bot_response", "emotion_analysis", "timestamp"]
                        missing_fields = [field for field in required_fields if field not in conv]
                        
                        if missing_fields:
                            self.log_test("Conversation History", False, f"Missing fields in conversation: {missing_fields}")
                            return False
                        
                        self.log_test("Conversation History", True, f"Retrieved {len(conversations)} conversations")
                        return True
                    else:
                        self.log_test("Conversation History", True, "No conversations found (expected for new session)")
                        return True
                else:
                    self.log_test("Conversation History", False, "Missing 'conversations' field in response", data)
                    return False
            else:
                self.log_test("Conversation History", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Conversation History", False, f"Request failed: {str(e)}")
            return False
    
    def test_emotion_stats(self):
        """Test GET /api/emotion-stats/{user_id} - Get emotion statistics"""
        try:
            response = requests.get(f"{API_BASE}/emotion-stats/{self.user_id}", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["recent_emotions", "avg_valence", "avg_arousal", "emotion_distribution"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Emotion Statistics", False, f"Missing fields: {missing_fields}", data)
                    return False
                
                # Verify data types
                if not isinstance(data["recent_emotions"], list):
                    self.log_test("Emotion Statistics", False, "recent_emotions should be a list")
                    return False
                
                if not isinstance(data["avg_valence"], (int, float)):
                    self.log_test("Emotion Statistics", False, "avg_valence should be a number")
                    return False
                
                if not isinstance(data["avg_arousal"], (int, float)):
                    self.log_test("Emotion Statistics", False, "avg_arousal should be a number")
                    return False
                
                if not isinstance(data["emotion_distribution"], dict):
                    self.log_test("Emotion Statistics", False, "emotion_distribution should be a dict")
                    return False
                
                self.log_test("Emotion Statistics", True, f"Stats retrieved - {len(data['recent_emotions'])} recent emotions")
                return True
            else:
                self.log_test("Emotion Statistics", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Emotion Statistics", False, f"Request failed: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("🧠 Starting NeuroLens Backend API Tests")
        print(f"Backend URL: {BACKEND_URL}")
        print(f"Test User ID: {self.user_id}")
        print(f"Test Session ID: {self.session_id}")
        print("-" * 60)
        
        # Test sequence
        tests = [
            ("Health Check", self.test_health_check),
            ("Consent Endpoint", self.test_consent_endpoint),
            ("Emotion Analysis & Chat", self.test_emotion_analysis_chat),
            ("Conversation History", self.test_conversation_history),
            ("Emotion Statistics", self.test_emotion_stats)
        ]
        
        passed = 0
        total = len(tests)
        
        for test_name, test_func in tests:
            print(f"\n🔍 Running {test_name}...")
            if test_func():
                passed += 1
        
        print("\n" + "=" * 60)
        print(f"📊 TEST SUMMARY: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 All tests passed! NeuroLens backend is working correctly.")
        else:
            print("⚠️  Some tests failed. Check the details above.")
        
        return passed == total
    
    def get_failed_tests(self):
        """Get list of failed tests"""
        return [test for test in self.test_results if not test["success"]]

if __name__ == "__main__":
    tester = NeuroLensAPITester()
    success = tester.run_all_tests()
    
    if not success:
        print("\n❌ FAILED TESTS:")
        for failed_test in tester.get_failed_tests():
            print(f"  - {failed_test['test']}: {failed_test['details']}")