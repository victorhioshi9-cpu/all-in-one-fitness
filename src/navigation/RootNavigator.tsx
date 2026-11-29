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
import { WeeklyCoachScreen } from "@/modules/coach/WeeklyCoachScreen";
import { MealPlanScreen } from "@/modules/nutrition/MealPlanScreen";
import { PhysiqueScreen } from "@/modules/physique/PhysiqueScreen";
import { HomeScreen } from "@/modules/home/HomeScreen";
import { ProgressScreen } from "@/modules/stats/ProgressScreen";
import { AchievementsScreen } from "@/modules/stats/AchievementsScreen";
import { ExerciseLibraryScreen } from "@/modules/library/ExerciseLibraryScreen";
import { ExerciseDetailScreen } from "@/modules/library/ExerciseDetailScreen";
import { Icon, type IconName } from "@/components/Icon";

import { exportWorkoutAsJson, exportWorkoutAsCsv, exportFullBackupAsJson, exportTableAsCsv } from "@/modules/export/exportService";
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { useWorkoutStore } from "@/store/workoutStore";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const MoreButton: React.FC<{ onPress: () => void }> = ({ onPress }) => (
  <Pressable onPress={onPress} style={{ marginRight: spacing.md }}>
    <Text style={{ color: colors.accent, fontWeight: "800" }}>Más</Text>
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
      <Text style={{ color: colors.bright, fontSize: 22, fontWeight: "800", marginBottom: spacing.lg }}>Exportación</Text>

      <Text style={{ color: colors.bright, fontSize: 14, fontWeight: "700", marginBottom: spacing.sm }}>Exportar workout puntual</Text>
      {workouts.map(w => (
        <View key={w.id} style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: colors.text, flex: 1 }}>{w.name} ({new Date(w.started_at).toLocaleDateString()})</Text>
          <Pressable style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 6 }} onPress={() => exportWorkoutAsJson(w.id)}>
            <Text style={{ color: "#000", fontWeight: "800" }}>JSON</Text>
          </Pressable>
          <Pressable style={{ backgroundColor: colors.bgCard, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.dim }} onPress={() => exportWorkoutAsCsv(w.id)}>
            <Text style={{ color: colors.bright, fontWeight: "700" }}>CSV</Text>
          </Pressable>
        </View>
      ))}

      <Text style={{ color: colors.bright, fontSize: 14, fontWeight: "700", marginTop: spacing.lg, marginBottom: spacing.sm }}>Backup completo</Text>
      <Pressable style={{ backgroundColor: colors.accent, paddingVertical: spacing.md, borderRadius: 8, alignItems: "center", marginBottom: spacing.lg }} onPress={() => exportFullBackupAsJson()}>
        <Text style={{ color: "#000", fontWeight: "800" }}>Backup completo JSON</Text>
      </Pressable>

      <Text style={{ color: colors.bright, fontSize: 14, fontWeight: "700", marginBottom: spacing.sm }}>Exportar tabla por CSV</Text>
      {tables.map(t => (
        <Pressable key={t} style={{ backgroundColor: colors.bgCard, paddingVertical: spacing.md, borderRadius: 6, marginBottom: spacing.xs, alignItems: "center", borderWidth: 1, borderColor: colors.dim }} onPress={() => exportTableAsCsv(t)}>
          <Text style={{ color: colors.bright, fontWeight: "700" }}>{t}.csv</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
};

const MORE_GROUPS: {
  title: string;
  items: { label: string; target: string; icon: IconName; color: string }[];
}[] = [
  {
    title: "Tu cuerpo y salud",
    items: [
      { label: "Mi perfil", target: "Profile", icon: "person-outline", color: "#ff6b35" },
      { label: "Salud y wearables", target: "Health", icon: "heart-outline", color: "#ef4444" },
      { label: "Readiness", target: "Readiness", icon: "pulse-outline", color: "#22c55e" },
      { label: "Análisis físico (foto)", target: "Physique", icon: "image-outline", color: "#ec4899" }
    ]
  },
  {
    title: "Entrenamiento",
    items: [
      { label: "Mi progreso", target: "Progress", icon: "trending-up-outline", color: "#22c55e" },
      { label: "Logros y racha", target: "Achievements", icon: "trophy-outline", color: "#facc15" },
      { label: "Mi plan", target: "Plan", icon: "flag-outline", color: "#ff6b35" },
      { label: "Coach semanal", target: "WeeklyCoach", icon: "analytics-outline", color: "#3b82f6" },
      { label: "Periodización", target: "Periodization", icon: "stats-chart-outline", color: "#a855f7" },
      { label: "Calendario", target: "Calendar", icon: "calendar-outline", color: "#06b6d4" }
    ]
  },
  {
    title: "Nutrición",
    items: [
      { label: "Menú automático del día", target: "MealPlan", icon: "nutrition-outline", color: "#22c55e" },
      { label: "Plan semanal + compras", target: "MealPlanner", icon: "restaurant-outline", color: "#f97316" }
    ]
  },
  {
    title: "Más herramientas",
    items: [
      { label: "Recomendaciones", target: "Recommendations", icon: "bulb-outline", color: "#facc15" },
      { label: "Recordatorios", target: "Reminders", icon: "alarm-outline", color: "#8b5cf6" },
      { label: "Exportar datos", target: "Export", icon: "download-outline", color: "#94a3b8" }
    ]
  }
];

const TabBarMoreScreen: React.FC<{ navigation: any }> = ({ navigation }) => (
  <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
    <Text style={{ color: colors.bright, fontSize: 30, fontWeight: "800", letterSpacing: -0.5, marginBottom: spacing.sm }}>Más</Text>
    {MORE_GROUPS.map((g) => (
      <View key={g.title}>
        <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginTop: spacing.lg, marginBottom: spacing.sm }}>
          {g.title.toUpperCase()}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {g.items.map((item) => (
            <Pressable
              key={item.target}
              onPress={() => navigation.navigate(item.target)}
              style={({ pressed }) => ({
                width: "48.5%", backgroundColor: colors.bgCard, borderRadius: 16, padding: spacing.md,
                borderWidth: 1, borderColor: colors.line, gap: spacing.md, minHeight: 96,
                opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }]
              })}
            >
              <IconBadge icon={item.icon} color={item.color} size={42} />
              <Text style={{ color: colors.bright, fontSize: 14, fontWeight: "700" }} numberOfLines={2}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    ))}
  </ScrollView>
);

/** Icono de pestaña con "píldora" de fondo cuando está activa. */
const TabIcon: React.FC<{ on: IconName; off: IconName; color: string; focused: boolean }> = ({ on, off, color, focused }) => (
  <View
    style={{
      width: 52, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center",
      backgroundColor: focused ? colors.accentDim : "transparent"
    }}
  >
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
              headerTitleStyle: { fontWeight: "800", fontSize: 18 },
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
              tabBarLabelStyle: { fontWeight: "700", fontSize: 11 }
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
                      {
                        width: 50, height: 50, marginTop: -16, alignItems: "center", justifyContent: "center",
                        borderWidth: 3, borderColor: "#0c0c13", opacity: focused ? 1 : 0.94
                      },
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
      <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={{ headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Ejercicio" }} />
      <Stack.Screen name="Progress" component={ProgressScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Progreso" }} />
      <Stack.Screen name="Achievements" component={AchievementsScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitle: "Logros" }} />
      <Stack.Screen name="Readiness" component={ReadinessScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Readiness" }} />
      <Stack.Screen name="Health" component={HealthConnectScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Salud & Wearables" }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Mi perfil" }} />
      <Stack.Screen name="Plan" component={PlanScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Mi plan" }} />
      <Stack.Screen name="MealPlan" component={MealPlanScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Menú automático" }} />
      <Stack.Screen name="WeeklyCoach" component={WeeklyCoachScreen} options={{ presentation: "modal", headerShown: true, headerTintColor: colors.accent, headerStyle: { backgroundColor: colors.bg }, headerTitle: "Coach semanal" }} />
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
