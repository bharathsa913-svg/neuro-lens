import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="consent" />
      <Stack.Screen name="chat" />
      <Stack.Screen name="stats" />
    </Stack>
  );
}