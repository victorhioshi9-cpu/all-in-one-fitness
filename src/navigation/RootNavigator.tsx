/**
 * RootNavigator.tsx (Rediseño v0.4) - Navegación completa.
 *   - Bottom tabs (v0.5): Inicio, Ejercicios, Coach AI (centro), Entrenos, Nutrición
 *     (Readiness y Salud pasaron a pantallas de stack, accesibles desde Inicio y "Más")
 *   - Stack modal: Calendario, Periodización, Planificador comidas,
 *     Recomendaciones, Recordatorios, Datos (export), Mi perfil.
 *
 * Cambios v0.4:
 *   - Añadido "Mi perfil" en el menú "Más" -> abre ProfileScreen (nueva).
 *   - Limpieza de imports (ScrollView/View al inicio del archivo).
 */
import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Pressable, Text, View, ScrollView } from "react-native";
import { colors, spacing, glow } from "@/theme/colors";
import { GradientBox, IconBadge } from "@/components/ui";

import { CameraScreen } from "@/modules/camera/CameraScreen";
import { ReadinessScreen } from "@/modules/intelligence/ReadinessScreen";
import { HealthConnectScreen } from "@/modules/health/HealthConnectScreen";
import { WorkoutsScreen } from "@/modules/entrenos/WorkoutsScreen";
import { NutritionScreen } from "@/modules/nutrition/NutritionScreen";
import { CalendarScreen } from "@/modules/calendar/CalendarScreen";
import { PeriodizationScreen } from "@/modules/periodization/PeriodizationScreen";
import { MealPlannerScreen } from "@/modules/mealPlanner/MealPlannerScreen";
import { RecommendationsScreen } from "@/modules/recommendations/RecommendationsScreen";
import { RemindersScreen } from "@/modules/reminders/localNotifications";
import { ProfileScreen } from "@/modules/profile/ProfileScreen";
import { PlanScreen } from "@/modules/plan/PlanScreen";
import { PhysiqueScreen } from "@/modules/physique/PhysiqueScreen";
import { HomeScreen } from "@/modules/home/HomeScreen";
import { ScaleScreen } from "@/modules/scale/s400/ScaleScreen";
import { ExerciseLibraryScreen } from "@/modules/library/ExerciseLibraryScreen";
import { ExerciseDetailScreen } from "@/modules/library/ExerciseDetailScreen";
import { ProgressScreen } from "@/modules/stats/ProgressScreen";
import { MeasurementsScreen } from "@/modules/measurements/MeasurementsScreen";
import { AccountScreen } from "@/modules/account/AccountScreen";
import { AchievementsScreen } from "@/modules/stats/AchievementsScreen";
import { Icon, type IconName } from "@/components/Icon";

import { exportWorkoutAsJson, exportWorkoutAsCsv, exportFullBackupAsJson, exportTableAsCsv } from "@/modules/export/exportService";
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { useWorkoutStore } from "@/store/workoutStore";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const MoreButton: React.FC<{ onPress: () => void }> = ({ onPress }) => (
  <Pressable onPress={onPress} style={{ marginRight: spacing.md }}>
    <Text style={{ color: colors.accent, fontFamily: "Inter-ExtraBold" }}>Más</Text>
  </Pressable>
);

const ExportScreen: React.FC = () => {
  return <ExportScreenImpl />;
};

const ExportScreenImpl: React.FC = () => {
  const [workouts, setWorkouts] = React.useState<any[]>([]);
  const [tables] = React.useState([
    "workouts", "sets", "rep_events", "body_metrics", "nutrition_logs",
    "hydration_logs", "health_connect_cache", "personal_records"
  ]);

  React.useEffect(() => {
    (async () => {
      const db = await openDatabase();
      const rows = await queryAsync<any>(db, "SELECT id, name, started_at FROM workouts ORDER BY started_at DESC LIMIT 10", []);
      setWorkouts(rows);
    })();
  }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg, padding: spacing.lg }}>
      <Text style={{ color: colors.bright, fontSize: 22, fontFamily: "Inter-ExtraBold", marginBottom: spacing.lg }}>Exportación</Text>

      <Text style={{ color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold", marginBottom: spacing.sm }}>Exportar workout puntual</Text>
      {workouts.map(w => (
        <View key={w.id} style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: colors.text, flex: 1 }}>{w.name} ({new Date(w.started_at).toLocaleDateString()})</Text>
          <Pressable style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 6 }} onPress={() => exportWorkoutAsJson(w.id)}>
            <Text style={{ color: "#000", fontFamily: "Inter-ExtraBold" }}>JSON</Text>
          </Pressable>
          <Pressable style={{ backgroundColor: colors.bgCard, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.dim }} onPress={() => exportWorkoutAsCsv(w.id)}>
            <Text style={{ color: colors.bright, fontFamily: "Inter-Bold" }}>CSV</Text>
          </Pressable>
        </View>
      ))}

      <Text style={{ color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold", marginTop: spacing.lg, marginBottom: spacing.sm }}>Backup completo</Text>
      <Pressable style={{ backgroundColor: colors.accent, paddingVertical: spacing.md, borderRadius: 8, alignItems: "center", marginBottom: spacing.lg }} onPress={() => exportFullBackupAsJson()}>
        <Text style={{ color: "#000", fontFamily: "Inter-ExtraBold" }}>Backup completo JSON</Text>
      </Pressable>

      <Text style={{ color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold", marginBottom: spacing.sm }}>Exportar tabla por CSV</Text>
      {tables.map(t => (
        <Pressable key={t} style={{ backgroundColor: colors.bgCard, paddingVertical: spacing.md, borderRadius: 6, marginBottom: spacing.xs, alignItems: "center", borderWidth: 1, borderColor: colors.dim }} onPress={() => exportTableAsCsv(t)}>
          <Text style={{ color: colors.bright, fontFamily: "Inter-Bold" }}>{t}.csv</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
};

const MORE_GROUPS: { title: string; items: { label: string; target: string; icon: IconName; color: string }[] }[] = [
  {
    title: "Tu cuerpo y salud",
    items: [
      { label: "Mi perfil", target: "Profile", icon: "person-outline", color: "#ff6b35" },
      { label: "Medidas corporales", target: "Measurements", icon: "resize-outline", color: "#06b6d4" },
      { label: "Readiness", target: "Readiness", icon: "pulse-outline", color: "#22c55e" },
      { label: "Salud y wearables", target: "Health", icon: "heart-outline", color: "#ef4444" },
      { label: "Análisis físico (foto)", target: "Physique", icon: "image-outline", color: "#ec4899" },
      { label: "⚖️ Báscula S400 (BLE)", target: "Scale", icon: "scale-outline", color: "#06b6d4" }
    ]
  },
  {
    title: "Entrenamiento",
    items: [
      { label: "Progreso y gráficas", target: "Progress", icon: "stats-chart-outline", color: "#22c55e" },
      { label: "Logros y racha", target: "Achievements", icon: "trophy-outline", color: "#facc15" },
      { label: "Mi plan", target: "Plan", icon: "flag-outline", color: "#ff6b35" },
      { label: "Periodización", target: "Periodization", icon: "layers-outline", color: "#a855f7" },
      { label: "Calendario", target: "Calendar", icon: "calendar-outline", color: "#3b82f6" }
    ]
  },
  {
    title: "Nutrición y hábitos",
    items: [
      { label: "Plan de comidas", target: "MealPlanner", icon: "restaurant-outline", color: "#f97316" },
      { label: "Recomendaciones", target: "Recommendations", icon: "bulb-outline", color: "#facc15" },
      { label: "Recordatorios", target: "Reminders", icon: "alarm-outline", color: "#8b5cf6" }
    ]
  },
  {
    title: "Cuenta",
    items: [
      { label: "Mi cuenta y respaldo", target: "Account", icon: "cloud-done-outline", color: "#06b6d4" },
      { label: "Exportar datos", target: "Export", icon: "download-outline", color: "#94a3b8" }
    ]
  }
];

const TabBarMoreScreen: React.FC<{ navigation: any }> = ({ navigation }) => (
  <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
    <Text style={{ color: colors.bright, fontSize: 32, fontFamily: "Inter-ExtraBold", letterSpacing: -0.5 }}>Más</Text>
    {MORE_GROUPS.map((g) => (
      <View key={g.title}>
        <Text style={{ color: colors.textMuted, fontSize: 11, fontFamily: "Inter-ExtraBold", letterSpacing: 1.2, marginTop: spacing.lg, marginBottom: spacing.sm }}>
          {g.title.toUpperCase()}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {g.items.map((item) => (
            <Pressable
              key={item.target}
              onPress={() => navigation.navigate(item.target)}
              style={({ pressed }) => ({
                width: "48.5%", backgroundColor: colors.bgCard, borderRadius: 16, padding: spacing.md, minHeight: 96,
                borderWidth: 1, borderColor: colors.line, gap: spacing.md,
                opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }]
              })}
            >
              <IconBadge icon={item.icon} color={item.color} size={42} />
              <Text style={{ color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold" }} numberOfLines={2}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    ))}
  </ScrollView>
);

/** Icono de pestaña con "píldora" de fondo cuando está activa. */
const TabIcon: React.FC<{ on: IconName; off: IconName; color: string; focused: boolean }> = ({ on, off, color, focused }) => (
  <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: focused ? colors.accentDim : "transparent" }}>
    <Icon name={focused ? on : off} size={22} color={color} />
  </View>
);

export const RootNavigator: React.FC = () => {
  // Reference workoutStore to keep it initialized (same behavior as before).
  void useWorkoutStore();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main">
        {() => (
          <Tab.Navigator
            initialRouteName="Home"
            screenOptions={({ navigation }) => ({
              headerShown: true,
              headerStyle: { backgroundColor: colors.bg },
              headerShadowVisible: false,
              headerTintColor: colors.bright,
              headerTitleStyle: { fontFamily: "Inter-ExtraBold", fontSize: 18 },
              headerTitleAlign: "left",
              headerRight: () => (
                <Pressable
                  onPress={() => navigation.navigate("More")}
                  style={{ marginRight: spacing.md }}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Icon name="ellipsis-horizontal-circle-outline" size={26} color={colors.accent} />
                </Pressable>
              ),
              tabBarActiveTintColor: colors.accent,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarStyle: {
                backgroundColor: "#0c0c13",
                borderTopColor: colors.line,
                borderTopWidth: 1,
                height: 72,
                paddingBottom: 10,
                paddingTop: 8
              },
              tabBarLabelStyle: { fontFamily: "Inter-Bold", fontSize: 11 }
            })}
          >
            <Tab.Screen
              name="Home"
              component={HomeScreen}
              options={{
                tabBarLabel: "Inicio",
                headerShown: false,
                tabBarIcon: ({ color, focused }) => <TabIcon on="home" off="home-outline" color={color} focused={focused} />
              }}
            />
            <Tab.Screen
              name="Library"
              component={ExerciseLibraryScreen}
              options={{
                tabBarLabel: "Ejercicios",
                headerShown: false,
                tabBarIcon: ({ color, focused }) => <TabIcon on="body" off="body-outline" color={color} focused={focused} />
              }}
            />
            <Tab.Screen
              name="Coach"
              component={CameraScreen}
              options={{
                tabBarLabel: "Coach",
                headerTitle: "Coach AI",
                tabBarIcon: ({ focused }) => (
                  <GradientBox
                    colors={colors.gradientPrimary}
                    radius={25}
                    style={[
                      { width: 50, height: 50, marginTop: -16, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#0c0c13", opacity: focused ? 1 : 0.94 },
                      glow(colors.accent)
                    ]}
                  >
                    <Icon name="camera" size={23} color="#08080c" />
                  </GradientBox>
                )
              }}
            />
            <Tab.Screen
              name="Workouts"
              component={WorkoutsScreen}
              options={{
                tabBarLabel: "Entrenos",
                headerTitle: "Entrenos",
                tabBarIcon: ({ color, focused }) => <TabIcon on="barbell" off="barbell-outline" color={color} focused={focused} />
              }}
            />
            <Tab.Screen
              name="Nutrition"
              component={NutritionScreen}
              options={{
                tabBarLabel: "Nutrición",
                headerTitle: "Nutrición",
                tabBarIcon: ({ color, focused }) => <TabIcon on="nutrition" off="nutrition-outline" color={color} focused={focused} />
              }}
            />
          </Tab.Navigator>
        )}
      </Stack.Screen>
      <Stack.Screen name="More" component={TabBarMoreScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Más" }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Cuenta" }} />
      <Stack.Screen name="Measurements" component={MeasurementsScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Medidas" }} />
      <Stack.Screen name="Progress" component={ProgressScreen} options={{ headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Progreso" }} />
      <Stack.Screen name="Achievements" component={AchievementsScreen} options={{ headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Logros y racha" }} />
      <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={{ headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Ejercicio" }} />
      <Stack.Screen name="Readiness" component={ReadinessScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Readiness" }} />
      <Stack.Screen name="Health" component={HealthConnectScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Salud & Wearables" }} />
      <Stack.Screen name="Scale" component={ScaleScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Báscula S400" }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Mi perfil" }} />
      <Stack.Screen name="Plan" component={PlanScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Mi plan" }} />
      <Stack.Screen name="Physique" component={PhysiqueScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Análisis físico" }} />
      <Stack.Screen name="Calendar" component={CalendarScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Calendario" }} />
      <Stack.Screen name="Periodization" component={PeriodizationScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Periodización" }} />
      <Stack.Screen name="MealPlanner" component={MealPlannerScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Plan de comidas" }} />
      <Stack.Screen name="Recommendations" component={RecommendationsScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Recomendaciones" }} />
      <Stack.Screen name="Reminders" component={RemindersScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Recordatorios" }} />
      <Stack.Screen name="Export" component={ExportScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Exportar" }} />
    </Stack.Navigator>
  );
};
