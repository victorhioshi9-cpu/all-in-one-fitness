// OBLIGATORIO: react-native-gesture-handler debe importarse ANTES que cualquier
// otro módulo en RN 0.74+ con New Architecture. Sin esto, los Pressable y
// Touchable de toda la app no reciben eventos de toque (botones no responden).
import "react-native-gesture-handler";

import "expo-status-bar";
import { registerRootComponent } from "expo";
// Boot pinta una pantalla oscura al instante y carga ./src/App justo después
// (si algo falla al cargar, muestra el error en vez de dejar la pantalla en blanco).
import Boot from "./src/Boot";

registerRootComponent(Boot);
