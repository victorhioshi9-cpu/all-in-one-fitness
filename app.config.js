// app.config.js (CommonJS) — convertido desde app.config.ts
// Razón: Expo CLI carga este archivo con Node puro (sin transpilar TS).
// Si se deja en .ts con `export default`, Node lanza:
//   CommandError: Unexpected token '{'
// al parsear `export default ({ config }) => ({` porque `export` no es
// sintaxis válida en CommonJS y el `{` siguiente se interpreta como
// bloque inesperado.
module.exports = ({ config }) => ({
  ...config,
  name: "All-in-One Fitness",
  slug: "all-in-one-fitness",
  version: "0.10.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "aiofitness",
  userInterfaceStyle: "dark",
  newArchEnabled: true,
  android: {
    package: "com.aiofitness.coach",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#f0507a"
    },
    versionCode: 10,
    versionName: "0.10.0",
    permissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WAKE_LOCK",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_HEALTH",
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.ACTIVITY_RECOGNITION",
      "android.permission.BODY_SENSORS",
      "android.permission.BODY_SENSORS_BACKGROUND",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.INTERNET",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "android.permission.SCHEDULE_EXACT_ALARM",
      "android.permission.USE_EXACT_ALARM",
      "android.permission.BLUETOOTH",
      "android.permission.BLUETOOTH_ADMIN",
      "android.permission.BLUETOOTH_SCAN",
      "android.permission.BLUETOOTH_CONNECT",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION"
    ],
    blockedPermissions: [],
    minSdkVersion: 26,
    compileSdkVersion: 35,
    targetSdkVersion: 35
  },
  plugins: [
    [
      "react-native-vision-camera",
      {
        cameraPermissionText:
          "Esta app necesita la cámara para detectar tu postura en tiempo real y darte correcciones biomecánicas. El video nunca sale del dispositivo.",
        enableMicrophonePermission: true,
        microphonePermissionText:
          "El micrófono se usa solo si decides grabar audio al exportar una serie.",
        enableFrameProcessors: true,
        enableCodeScanner: false
      }
    ],
    "expo-file-system",
    [
      // Comandos de voz del coach (v0.8).
      "expo-speech-recognition",
      {
        microphonePermission: "Permite usar el micrófono para controlar el contador con tu voz durante el entreno.",
        speechRecognitionPermission: "Permite el reconocimiento de voz para los comandos (inicia, detente, descanso…).",
        androidSpeechServicePackages: ["com.google.android.googlequicksearchbox"]
      }
    ],
    [
      "react-native-health-connect",
      {
        readTypes: [
          "Steps", "HeartRate", "ActiveCaloriesBurned", "BasalMetabolicRate",
          "SleepSession", "Weight", "BodyFat", "Height",
          "HeartRateVariabilityRmssd", "Hydration"
        ],
        writeTypes: [
          "ExerciseSession", "ActiveCaloriesBurned", "Steps", "Weight"
        ]
      }
    ],
    "./plugins/fix-permissions-service",
    "./plugins/with-health-connect-queries",
    "./plugins/with-health-connect-delegate",
    "./plugins/with-ble-permissions",
    [
      "expo-build-properties",
      {
        android: {
          minSdkVersion: 26,
          compileSdkVersion: 35,
          targetSdkVersion: 35,
          buildFeatures: { buildConfig: true },
          extraMavenRepos: [
            "https://dl.maven.org/maven2/",
            "https://maven.google.com/"
          ]
        }
      }
    ]
  ],
  extra: {
    eas: {
      projectId: "dd6b24b9-7e63-4382-b01f-f60460cf7e12"
    },
    storybookEnabled: false
  },
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#08080c"
  },
  updates: { enabled: false },
  runtimeVersion: { policy: "appVersion" }
});
