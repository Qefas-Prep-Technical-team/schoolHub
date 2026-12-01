import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="verification" options={{ headerShown: false }} />
      <Stack.Screen name="two-factor" options={{ headerShown: false }} />
      <Stack.Screen name="signing-in" options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="select-plan" options={{ headerShown: false, gestureEnabled: false }} />
    </Stack>
  );
}
