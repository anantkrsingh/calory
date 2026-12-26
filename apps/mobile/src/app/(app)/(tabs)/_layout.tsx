import { destinations } from '@/components/navigation/constants';
import { Tabs } from 'expo-router';
import { useLayoutEffect } from 'react';
import { useSetTabBarProps, type TabBarProps } from '@/components/navigation/tab-bar-portal';

/**
 * Captures React Navigation tab-bar props and publishes them so the bar can
 * render as a sibling of BlurTargetView (required for Android blur).
 */
function TabBarPropsSync(props: TabBarProps) {
  const setTabBarProps = useSetTabBarProps();
  const index = props.state.index;
  const routeKey = props.state.routes[index]?.key;

  useLayoutEffect(() => {
    setTabBarProps(props);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on tab identity only
  }, [index, routeKey, setTabBarProps]);

  useLayoutEffect(() => {
    return () => setTabBarProps(null);
  }, [setTabBarProps]);

  return null;
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBarPropsSync {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'none',
      }}
    >
      {destinations.map(([name, title]) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  );
}
