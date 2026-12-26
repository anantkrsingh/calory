import { Stack } from 'expo-router';

import { BlurTargetView } from 'expo-blur';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { BottomDock } from '@/components/navigation/BottomDock';
import { TabBarPropsProvider, type TabBarProps } from '@/components/navigation/tab-bar-portal';
import { LogSetSheet } from '@/components/exercise/LogSetSheet';
import { AppThemeProvider } from '@/hooks/app-theme';

export default function AppLayout() {
  const target = useRef<View>(null);
  const [tabs, setTabs] = useState<TabBarProps | null>(null);
  return (
    <AppThemeProvider>
      <TabBarPropsProvider value={setTabs}>
        <View style={{ flex: 1 }}>
          <BlurTargetView ref={target} style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="chat/history"
                options={{ animation: 'slide_from_left', presentation: 'card' }}
              />
              <Stack.Screen name="chat/[id]" options={{ animation: 'fade' }} />
              <Stack.Screen
                name="diet-preferences"
                options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="premium"
                options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
              />
            </Stack>
          </BlurTargetView>
          <BottomDock tabs={tabs} target={target} />
        </View>
      </TabBarPropsProvider>
      <LogSetSheet />
    </AppThemeProvider>
  );
}
