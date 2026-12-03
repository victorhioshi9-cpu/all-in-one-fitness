/** AvatarButton.tsx - Botón de la cabecera: foto con marco; abre el menú "Más" (todo se conserva). */
import React from "react";
import { Pressable } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSettingsStore } from "@/store/settingsStore";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore, useActiveFrame } from "./avatarStore";

export const AvatarButton: React.FC<{ size?: number; style?: any }> = ({ size = 42, style }) => {
  const navigation = useNavigation<any>();
  const uri = useAvatarStore((s) => s.photoUri);
  const tier = useActiveFrame();
  const name = useSettingsStore((s) => s.displayName);
  return (
    <Pressable
      onPress={() => navigation.navigate("More")}
      style={style}
      hitSlop={8}
      accessibilityLabel="Mi perfil y menú"
    >
      <AvatarFrame size={size} uri={uri} tier={tier} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
    </Pressable>
  );
};
