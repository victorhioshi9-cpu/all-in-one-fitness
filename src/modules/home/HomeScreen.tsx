/**
 * HomeScreen.tsx - Pantalla de Inicio (Rediseño v0.5).
 * Resumen del día: saludo + racha, rutina de hoy, anillos (kcal, proteína,
 * pasos, sueño), readiness, recuperación muscular y accesos rápidos.
 * Cada bloque carga por separado: si Health Connect falla, el resto sigue.
 */
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, StyleSheet, RefreshControl, Pressable } from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, type } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { todayISO } from "@/modules/intelligence/dateUtils";
import { computeReadiness, type ReadinessResult } from "@/modules/intelligence/readiness";
import { readStepsForDay } from "@/modules/health/readers/stepsReader";
import { readSleepForDay } from "@/modules/health/readers/sleepReader";
import { estimateRoutineMinutes, type Routine } from "@/modules/entrenos/routineLibrary";
import { useTrainingProfile, routineForDay } from "@/modules/entrenos/personalization";
import { getExerciseMuscles, viewForMuscles, MUSCLE_LABEL, type MuscleId } from "@/modules/muscles/muscles";
import { BodyMap } from "@/modules/muscles/BodyMap";
import { MuscleRecoveryCard } from "@/modules/muscles/MuscleRecoveryCard";
import { Card, SectionHeader, ProgressRing, PrimaryButton } from "@/components/ui";
import { useStats, useAchievements } from "@/modules/stats/useStats";
import { Icon, type IconName } from "@/components/Icon";
import { AvatarButton } from "@/modules/avatar/AvatarButton";
import { useAvatarStore } from "@/modules/avatar/avatarStore";
import { CelebrationModal } from "@/modules/avatar/CelebrationModal";
import { WeeklyChallengesCard } from "@/modules/avatar/WeeklyChallengesCard";
import { DailyMissionCard } from "@/modules/avatar/DailyMissionCard";
import { SeasonCard } from "@/modules/avatar/SeasonCard";

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;
const STEP_GOAL = 10000;
const SLEEP_GOAL_H = 8;

/** Fecha/hora "de Lima" (UTC-5, sin DST), igual que el resto de la app. */
const limaNow = () => new Date(Date.now() - 5 * 3600 * 1000);
const limaDayName = () => DAY_NAMES[limaNow().getUTCDay()];
const limaISO = (d: Date) => d.toISOString().slice(0, 10);

function greeting(): string {
  const h = limaNow().getUTCHours();
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

const READINESS_META: Record<ReadinessResult["level"], { label: string; color: string }> = {
  optimal: { label: "Óptimo", color: colors.ok },
  good: { label: "Bueno", color: colors.concentric },
  moderate: { label: "Moderado", color: colors.warning },
  low: { label: "Bajo", color: colors.error }
};

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const targetKcal = useSettingsStore((s) => s.targetKcalDay) ?? 2200;
  const targetProtein = useSettingsStore((s) => s.targetProteinG) ?? 120;

  const [refreshing, setRefreshing] = useState(false);
  const [kcal, setKcal] = useState(0);
  const [protein, setProtein] = useState(0);
  const [steps, setSteps] = useState<number | null>(null);
  const [sleepH, setSleepH] = useState<number | null>(null);
  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  // Racha y logros comparten la capa de estadísticas (misma lógica que la pantalla de Logros)
  const { bundle: statsBundle } = useStats();
  const streak = statsBundle?.streak.current ?? 0;
  const { fresh, dismissFresh } = useAchievements(statsBundle);
  // Días de constancia -> marco de la foto de perfil
  const syncFromStats = useAvatarStore((s) => s.syncFromStats);
  const avatarLoaded = useAvatarStore((s) => s.loaded);
  useEffect(() => {
    if (!statsBundle || !avatarLoaded) return;
    if (typeof syncFromStats !== "function") {
      console.warn("[avatar] avatarStore.ts desactualizado: falta syncFromStats (copia todos los archivos del zip)");
      return;
    }
    try { syncFromStats(statsBundle.snapshot, statsBundle.today, statsBundle.healthLoaded); }
    catch (e) { console.warn("[avatar] sync falló:", e); }
  }, [statsBundle, avatarLoaded, syncFromStats]);

  const trainingProfile = useTrainingProfile();
  const todayRoutine: Routine | undefined = React.useMemo(
    () => routineForDay(limaDayName(), trainingProfile),
    [trainingProfile]
  );

  const load = useCallback(async () => {
    setRefreshing(true);
    const day = todayISO();
    await Promise.allSettled([
      (async () => {
        const db = await openDatabase();
        const r = await queryAsync<{ k: number; p: number }>(
          db,
          `SELECT COALESCE(SUM(kcal),0) as k, COALESCE(SUM(protein_g),0) as p
           FROM nutrition_logs WHERE day = ?`, [day]
        );
        setKcal(r[0]?.k ?? 0);
        setProtein(r[0]?.p ?? 0);
      })(),
      readStepsForDay(day).then((r) => setSteps(r ? Math.round(r.value) : null)),
      readSleepForDay(day).then((s) => setSleepH(s ? s.asleepMs / 3600_000 : null)),
      computeReadiness().then(setReadiness)
    ]);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Músculos de la rutina de hoy
  const routineMuscles: MuscleId[] = React.useMemo(() => {
    if (!todayRoutine) return [];
    const set = new Set<MuscleId>();
    todayRoutine.blocks.forEach((b) => getExerciseMuscles(b.exerciseId).primary.forEach((m) => set.add(m)));
    return Array.from(set);
  }, [todayRoutine]);

  const startRoutineWithCoach = () => {
    const first = todayRoutine?.blocks[0]?.exerciseId;
    if (first) navigation.navigate("Coach", { exerciseId: first, nonce: Date.now() });
    else navigation.navigate("Workouts");
  };

  const rMeta = readiness ? READINESS_META[readiness.level] : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.accent} />}
    >
      <CelebrationModal />

      {/* Cabecera */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>{greeting()}</Text>
          <Text style={styles.display}>Tu día</Text>
        </View>
        {streak > 0 && (
          <Pressable style={styles.streak} onPress={() => navigation.navigate("Achievements")}>
            <Icon name="flame" size={16} color={colors.accent} />
            <Text style={styles.streakText}>{streak} {streak === 1 ? "día" : "días"}</Text>
          </Pressable>
        )}
        <AvatarButton size={46} />
      </View>

      {/* Logros nuevos */}
      {fresh.length > 0 && (
        <Pressable onPress={() => { dismissFresh(); navigation.navigate("Achievements"); }}>
          <Card style={styles.freshCard}>
            <Icon name="trophy" size={26} color={colors.prGold} />
            <View style={{ flex: 1 }}>
              <Text style={styles.overline}>{fresh.length === 1 ? "NUEVO LOGRO" : `${fresh.length} LOGROS NUEVOS`}</Text>
              <Text style={styles.freshText} numberOfLines={2}>
                {fresh.slice(0, 3).map((f) => f.title).join(" · ")}{fresh.length > 3 ? ` y ${fresh.length - 3} más` : ""}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textDim} />
          </Card>
        </Pressable>
      )}

      {/* Rutina de hoy: tarjeta héroe */}
      {todayRoutine && (
        <View style={styles.hero}>
          <View style={{ flex: 1 }}>
            <View style={styles.heroPill}>
              <View style={styles.heroDot} />
              <Text style={styles.heroPillText}>TE TOCA HOY · {limaDayName().toUpperCase()}</Text>
            </View>
            <Text style={styles.heroName} numberOfLines={2}>{todayRoutine.name}</Text>
            <Text style={styles.heroFocus} numberOfLines={1}>{todayRoutine.focus}</Text>
            <Text style={styles.heroMeta}>
              {estimateRoutineMinutes(todayRoutine)} min · {todayRoutine.blocks.length} ejerc. · {todayRoutine.difficulty}
            </Text>
            {routineMuscles.length > 0 && (
              <Text style={styles.heroMuscles} numberOfLines={2}>
                {routineMuscles.map((m) => MUSCLE_LABEL[m]).join(" · ")}
              </Text>
            )}
            <View style={styles.routineBtns}>
              <PrimaryButton label="Empezar" icon="play" onPress={startRoutineWithCoach} style={{ flex: 1, paddingVertical: 11 }} />
              <PrimaryButton label="Ver" variant="ghostLight" onPress={() => navigation.navigate("Workouts")} style={{ paddingVertical: 9 }} />
            </View>
          </View>
          <View style={styles.heroBody}>
            <BodyMap view={viewForMuscles(routineMuscles)} width={92} primary={routineMuscles} />
          </View>
        </View>
      )}

      {/* Anillos */}
      <SectionHeader title="Hoy en números" />
      <Card style={styles.rings}>
        <RingItem label="Calorías" value={`${Math.round(kcal)}`} sub={`/ ${Math.round(targetKcal)}`}
          progress={kcal / targetKcal} gradient={colors.gradientPrimary} />
        <RingItem label="Proteína" value={`${Math.round(protein)}g`} sub={`/ ${Math.round(targetProtein)}g`}
          progress={protein / targetProtein} gradient={[colors.catProtein, colors.catDish]} />
        <RingItem label="Pasos" value={steps === null ? "—" : steps.toLocaleString("es-PE")} sub={`/ ${STEP_GOAL / 1000}k`}
          progress={(steps ?? 0) / STEP_GOAL} gradient={[colors.concentric, colors.eccentric]} />
        <RingItem label="Sueño" value={sleepH === null ? "—" : `${sleepH.toFixed(1)}h`} sub={`/ ${SLEEP_GOAL_H}h`}
          progress={(sleepH ?? 0) / SLEEP_GOAL_H} gradient={[colors.catFat, "#6366f1"]} />
      </Card>

      {/* Nivel y retos semanales */}
      <SectionHeader title="Retos y nivel" />
      <DailyMissionCard snapshot={statsBundle?.snapshot} today={statsBundle?.today} />
      <WeeklyChallengesCard snapshot={statsBundle?.snapshot} today={statsBundle?.today} />
      <SeasonCard snapshot={statsBundle?.snapshot} today={statsBundle?.today} />

      {/* Readiness */}
      <Pressable onPress={() => navigation.navigate("Readiness")}>
        <Card style={styles.readinessCard}>
          <ProgressRing
            size={64} stroke={7}
            progress={(readiness?.totalScore ?? 0) / 100}
            gradient={[rMeta?.color ?? colors.dim, rMeta?.color ?? colors.dim]}
            label={readiness ? `${Math.round(readiness.totalScore)}` : "—"}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.overline}>READINESS</Text>
            <Text style={[styles.readinessLevel, rMeta && { color: rMeta.color }]}>
              {rMeta?.label ?? "Sin datos aún"}
            </Text>
            {readiness && <Text style={styles.readinessText} numberOfLines={2}>{readiness.recommendation}</Text>}
          </View>
          <Icon name="chevron-forward" size={18} color={colors.textDim} />
        </Card>
      </Pressable>

      {/* Recuperación muscular */}
      <SectionHeader title="Tu cuerpo" action="Ver ejercicios" onAction={() => navigation.navigate("Library")} />
      <MuscleRecoveryCard />

      {/* Accesos rápidos */}
      <SectionHeader title="Accesos rápidos" />
      <View style={styles.grid}>
        <Shortcut icon="stats-chart-outline" label="Progreso" onPress={() => navigation.navigate("Progress")} />
        <Shortcut icon="trophy-outline" label="Logros" onPress={() => navigation.navigate("Achievements")} />
        <Shortcut icon="flag-outline" label="Mi plan" onPress={() => navigation.navigate("Plan")} />
        <Shortcut icon="heart-outline" label="Salud" onPress={() => navigation.navigate("Health")} />
        <Shortcut icon="calendar-outline" label="Calendario" onPress={() => navigation.navigate("Calendar")} />
        <Shortcut icon="bulb-outline" label="Consejos" onPress={() => navigation.navigate("Recommendations")} />
      </View>
    </ScrollView>
  );
};

// ---------------------------------------------------------------------------
const RingItem: React.FC<{
  label: string; value: string; sub: string; progress: number; gradient: [string, string];
}> = ({ label, value, sub, progress, gradient }) => (
  <View style={styles.ringItem}>
    <ProgressRing size={70} stroke={8} progress={progress} gradient={gradient} />
    <Text style={styles.ringValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={styles.ringSub}>{sub}</Text>
    <Text style={styles.ringLabel}>{label}</Text>
  </View>
);

const Shortcut: React.FC<{ icon: IconName; label: string; onPress: () => void }> = ({ icon, label, onPress }) => (
  <Pressable onPress={onPress} style={({ pressed }) => [styles.shortcut, pressed && { opacity: 0.8 }]}>
    <View style={styles.shortcutIcon}><Icon name={icon} size={22} color={colors.accent} /></View>
    <Text style={styles.shortcutLabel}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xl + 8, paddingBottom: 48 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  greeting: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  display: { ...type.display, color: colors.bright },
  streak: {
    flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.accentDim,
    paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.xl
  },
  streakText: { color: colors.accent, fontWeight: "800", fontSize: 13 },
  menuBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line
  },
  overline: { ...type.overline, color: colors.accent },
  freshCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.lg, borderColor: "#facc1566" },
  freshText: { color: colors.bright, fontWeight: "700", fontSize: 14, marginTop: 2 },
  hero: {
    flexDirection: "row", gap: spacing.md, alignItems: "center", marginTop: spacing.lg,
    backgroundColor: colors.ember, borderRadius: radius.xl, padding: spacing.lg,
    borderWidth: 1.5, borderColor: colors.accent,
    shadowColor: colors.ember, shadowOpacity: 0.5, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }, elevation: 10
  },
  heroPill: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    backgroundColor: "rgba(0,0,0,0.32)", borderRadius: radius.xl,
    paddingHorizontal: 10, paddingVertical: 4
  },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  heroPillText: { color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 11, letterSpacing: 0.8 },
  heroName: { ...type.display, fontSize: 34, color: colors.bright, marginTop: 8, lineHeight: 36 },
  heroFocus: { color: colors.accentSoft, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 15, textTransform: "uppercase", marginTop: 2 },
  heroMeta: { color: "rgba(255,255,255,0.82)", fontSize: 12, fontWeight: "600", marginTop: 6 },
  heroMuscles: { color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 4 },
  heroBody: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: spacing.sm },
  routineName: { ...type.title, color: colors.bright, marginTop: 4 },
  routineMeta: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  routineMuscles: { color: colors.text, fontSize: 12, marginTop: 6 },
  routineBtns: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  rings: { flexDirection: "row", justifyContent: "space-between" },
  ringItem: { alignItems: "center", width: "24%" },
  ringValue: { color: colors.bright, fontWeight: "800", fontSize: 14, marginTop: 8 },
  ringSub: { color: colors.textDim, fontSize: 10 },
  ringLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700", marginTop: 2 },
  readinessCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  readinessLevel: { ...type.heading, color: colors.bright, marginTop: 2 },
  readinessText: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  shortcut: {
    width: "48.5%", flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: colors.line
  },
  shortcutIcon: {
    width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.accentDim,
    alignItems: "center", justifyContent: "center"
  },
  shortcutLabel: { color: colors.bright, fontWeight: "700", fontSize: 14 }
});
