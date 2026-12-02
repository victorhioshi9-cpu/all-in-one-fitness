/**
 * ExerciseDetailScreen.tsx - Detalle de un ejercicio:
 * cuerpo con músculos principal/secundario, técnica clave, tu historial y
 * botón para entrenarlo con el Coach AI.
 */
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Pressable, useWindowDimensions } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { colors, radius, spacing, type } from "@/theme/colors";
import { EXERCISE_PRESETS } from "@/modules/biomechanics/exercisePresets";
import { BodyMap, BodyViewToggle } from "@/modules/muscles/BodyMap";
import type { BodyView } from "@/modules/muscles/bodyPaths";
import {
  getExerciseMuscles, exerciseLevel, viewForMuscles, exercisesForMuscle,
  MUSCLE_LABEL, CATEGORY_LABEL
} from "@/modules/muscles/muscles";
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { Card, Chip, PrimaryButton, SectionHeader, ImageHero } from "@/components/ui";
import { exerciseImageSource } from "@/theme/images";
import { Icon } from "@/components/Icon";
import { LineChart } from "@/components/charts";
import { computeDoubleProgression, type DoubleProgressionSuggestion } from "@/modules/entrenos/doubleProgression";
import { getRestHistory } from "@/modules/persistence/sessionRecorder";
import { CATEGORY_ICON, LEVEL_COLOR } from "./ExerciseLibraryScreen";
import { PoseAnimator, partsForMuscles } from "./movement/PoseAnimator";
import { guideForExercise } from "./movement/techniqueGuides";
import { patternForExercise } from "./movement/patterns";

interface SetRow { weight_kg: number; reps: number; est_1rm_kg: number | null; created_at: number }

export const ExerciseDetailScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const exerciseId: string = route.params?.exerciseId;
  const ex = EXERCISE_PRESETS[exerciseId];

  const muscles = useMemo(() => (ex ? getExerciseMuscles(ex) : null), [ex]);
  const [view, setView] = useState<BodyView>(muscles ? viewForMuscles(muscles.primary) : "front");
  const [history, setHistory] = useState<SetRow[]>([]);
  const [best1rm, setBest1rm] = useState<number | null>(null);
  const { width: screenW } = useWindowDimensions();
  const [rmPoints, setRmPoints] = useState<{ t: number; v: number; label: string }[]>([]);
  const [sugg, setSugg] = useState<DoubleProgressionSuggestion | null>(null);
  const [restAvg, setRestAvg] = useState<{ avg: number | null; samples: number }>({ avg: null, samples: 0 });

  useEffect(() => {
    if (muscles) setView(viewForMuscles(muscles.primary));
  }, [exerciseId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      try {
        const db = await openDatabase();
        const rows = await queryAsync<SetRow>(
          db,
          `SELECT weight_kg, reps, est_1rm_kg, created_at FROM sets
           WHERE exercise_id = ? ORDER BY created_at DESC LIMIT 5`,
          [exerciseId]
        );
        setHistory(rows);
        const best = await queryAsync<{ b: number | null }>(
          db, `SELECT MAX(est_1rm_kg) as b FROM sets WHERE exercise_id = ?`, [exerciseId]
        );
        setBest1rm(best[0]?.b ?? null);
        // Evolución del 1RM estimado (mejor de cada día)
        const rm = await queryAsync<{ d: string; m: number }>(
          db,
          `SELECT date(created_at/1000, 'unixepoch', 'localtime') as d, MAX(est_1rm_kg) as m
           FROM sets WHERE exercise_id = ? AND est_1rm_kg > 0 GROUP BY d ORDER BY d ASC`,
          [exerciseId]
        );
        setRmPoints(rm.map((r) => ({ t: new Date(r.d + "T00:00:00").getTime() / 86400000, v: r.m, label: r.d.slice(5).replace("-", "/") })));
        setSugg(await computeDoubleProgression({ exerciseId, minReps: 6, maxReps: 8, targetSets: 4, weightIncrementKg: 2.5 }));
        setRestAvg(await getRestHistory(exerciseId));
      } catch (err) {
        console.warn("[ExerciseDetail] historial falló:", err);
      }
    })();
  }, [exerciseId]);

  const related = useMemo(() => {
    if (!muscles || muscles.primary.length === 0) return [];
    return exercisesForMuscle(muscles.primary[0]).filter((e) => e.id !== exerciseId).slice(0, 8);
  }, [muscles, exerciseId]);

  if (!ex || !muscles) {
    return (
      <View style={styles.screen}>
        <Text style={{ color: colors.textMuted, padding: spacing.lg }}>Ejercicio no encontrado.</Text>
      </View>
    );
  }

  const level = exerciseLevel(ex.id);
  const hasAnimation = !!patternForExercise(ex.id);
  const technique = guideForExercise(ex.id);
  const launchCoach = () => {
    navigation.navigate("Main", { screen: "Coach", params: { exerciseId: ex.id, nonce: Date.now() } });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ImageHero source={exerciseImageSource(ex.id, ex.category)} height={190}>
        <Text style={styles.title}>{ex.name}</Text>
        <View style={styles.chipsRow}>
          <Chip label={CATEGORY_LABEL[ex.category]} icon={CATEGORY_ICON[ex.category]} />
          <Chip label={level} color={LEVEL_COLOR[level]} active />
        </View>
      </ImageHero>

      <Card style={{ marginTop: spacing.lg, alignItems: "center" }} elevated>
        <BodyViewToggle view={view} onChange={setView} />
        <View style={{ marginTop: spacing.md }}>
          <BodyMap view={view} width={200} primary={muscles.primary} secondary={muscles.secondary} />
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
            <Text style={styles.legendText}>Principal</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.muscleSecondary }]} />
            <Text style={styles.legendText}>Secundario</Text>
          </View>
        </View>
        {muscles.cardio && (
          <Text style={styles.cardioNote}>Ejercicio de cuerpo completo / cardio</Text>
        )}
      </Card>

      {hasAnimation && (
        <>
          <SectionHeader title="Cómo se hace" />
          <Card style={{ alignItems: "center" }} elevated>
            <PoseAnimator exerciseId={ex.id} width={280} highlight={partsForMuscles(muscles.primary)} />
            <Text style={styles.animNote}>Ilustración orientativa · en naranja, el músculo que trabaja</Text>
          </Card>
        </>
      )}

      {technique && (
        <>
          {technique.variant && (
            <Card style={[styles.tipCard, { marginTop: spacing.md }]}>
              <Icon name="information-circle-outline" size={22} color={colors.accent} />
              <Text style={styles.tipText}>{technique.variant}</Text>
            </Card>
          )}
          <SectionHeader title="Paso a paso" />
          <Card>
            {technique.guide.steps.map((st, i) => (
              <View key={i} style={[styles.stepRow, i > 0 && styles.stepBorder]}>
                <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
                <Text style={styles.stepText}>{st}</Text>
              </View>
            ))}
          </Card>

          <SectionHeader title="Errores comunes" />
          <Card>
            {technique.guide.mistakes.map((m, i) => (
              <View key={i} style={[styles.stepRow, i > 0 && styles.stepBorder]}>
                <Icon name="warning-outline" size={18} color={colors.warning} />
                <Text style={styles.stepText}>{m}</Text>
              </View>
            ))}
          </Card>

          <Card style={[styles.tipCard, { marginTop: spacing.md }]}>
            <Icon name="leaf-outline" size={22} color={colors.ok} />
            <Text style={styles.tipText}>{technique.guide.breathing}</Text>
          </Card>
          {technique.guide.tip && (
            <Card style={[styles.tipCard, { marginTop: spacing.sm }]}>
              <Icon name="flash-outline" size={22} color={colors.bottom} />
              <Text style={styles.tipText}>{technique.guide.tip}</Text>
            </Card>
          )}
        </>
      )}

      <SectionHeader title="Músculos trabajados" />
      <View style={styles.chipsRow}>
        {muscles.primary.map((m) => <Chip key={m} label={MUSCLE_LABEL[m]} active />)}
        {muscles.secondary.map((m) => <Chip key={m} label={MUSCLE_LABEL[m]} />)}
      </View>

      <SectionHeader title="Ajuste para el Coach AI" />
      <Card style={styles.tipCard}>
        <Icon name="bulb-outline" size={22} color={colors.bottom} />
        <Text style={styles.tipText}>{ex.calibrationHint}</Text>
      </Card>

      <SectionHeader title="Tu historial" />
      <Card>
        {history.length === 0 ? (
          <Text style={styles.muted}>Aún no has registrado series de este ejercicio.</Text>
        ) : (
          <>
            {best1rm ? (
              <View style={styles.prRow}>
                <Icon name="trophy-outline" size={18} color={colors.bottom} />
                <Text style={styles.prText}>1RM estimado: {Math.round(best1rm)} kg</Text>
              </View>
            ) : null}
            {history.map((h, i) => (
              <View key={i} style={styles.histRow}>
                <Text style={styles.histDate}>{new Date(h.created_at).toLocaleDateString()}</Text>
                <Text style={styles.histVal}>{h.weight_kg} kg × {h.reps}</Text>
              </View>
            ))}
          </>
        )}
      </Card>

      {(rmPoints.length >= 2 || sugg || restAvg.avg) && (
        <>
          <SectionHeader title="Tu progreso aquí" />
          <Card>
            {rmPoints.length >= 2 && (
              <>
                <Text style={styles.chartTitle}>1RM estimado</Text>
                <LineChart
                  points={rmPoints} width={screenW - spacing.lg * 4} height={130} unit=" kg"
                  startLabel={rmPoints[0].label} endLabel={rmPoints[rmPoints.length - 1].label}
                />
              </>
            )}
            {sugg && (
              <View style={[styles.prRow, { marginTop: spacing.md, marginBottom: 0 }]}>
                <Icon name="trending-up-outline" size={18} color={colors.accent} />
                <Text style={styles.suggText}>
                  Próxima vez: <Text style={{ color: colors.bright, fontFamily: "Inter-ExtraBold" }}>{sugg.nextWeight} kg × {sugg.nextTargetReps}</Text>
                  {"\n"}<Text style={styles.muted}>{sugg.reason}</Text>
                </Text>
              </View>
            )}
            {restAvg.avg ? (
              <View style={[styles.prRow, { marginTop: spacing.md, marginBottom: 0 }]}>
                <Icon name="timer-outline" size={18} color={colors.concentric} />
                <Text style={styles.suggText}>Descansas {restAvg.avg} s de media <Text style={styles.muted}>(últimas {restAvg.samples} series)</Text></Text>
              </View>
            ) : null}
          </Card>
        </>
      )}

      {related.length > 0 && (
        <>
          <SectionHeader title="Ejercicios similares" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {related.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => navigation.push("ExerciseDetail", { exerciseId: r.id })}
                style={styles.relCard}
              >
                <Icon name={CATEGORY_ICON[r.category]} size={20} color={colors.accent} />
                <Text style={styles.relName} numberOfLines={2}>{r.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      <PrimaryButton
        label="Entrenar con Coach AI"
        icon="camera-outline"
        onPress={launchCoach}
        style={{ marginTop: spacing.xl }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 48 },
  title: { ...type.display, color: colors.bright, marginBottom: spacing.sm },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  legend: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: colors.textMuted, fontSize: 12, fontFamily: "Inter-SemiBold" },
  cardioNote: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm },
  tipCard: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  tipText: { color: colors.text, flex: 1, fontSize: 15, lineHeight: 21 },
  muted: { color: colors.textMuted },
  chartTitle: { color: colors.textMuted, fontSize: 12, fontFamily: "Inter-Bold", marginBottom: spacing.sm },
  suggText: { color: colors.text, flex: 1, fontSize: 14, lineHeight: 20 },
  prRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: spacing.md },
  prText: { color: colors.bright, fontFamily: "Inter-ExtraBold", fontSize: 15 },
  histRow: {
    flexDirection: "row", justifyContent: "space-between", paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: colors.line
  },
  histDate: { color: colors.textMuted, fontSize: 13 },
  histVal: { color: colors.bright, fontFamily: "Inter-Bold", fontSize: 14 },
  relCard: {
    width: 120, backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: colors.line, gap: 8
  },
  relName: { color: colors.text, fontSize: 13, fontFamily: "Inter-Bold" },
  animNote: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm },
  stepRow: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start", paddingVertical: spacing.sm },
  stepBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: "center", justifyContent: "center" },
  stepNumText: { color: colors.accent, fontFamily: "Inter-ExtraBold", fontSize: 12 },
  stepText: { color: colors.text, flex: 1, fontSize: 14, lineHeight: 20 }
});
