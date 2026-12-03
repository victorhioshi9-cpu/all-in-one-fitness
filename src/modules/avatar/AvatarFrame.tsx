/** AvatarFrame.tsx - Foto circular con marco (anillos concéntricos + brillo + gema). */
import React from "react";
import { View, Image, Text, StyleSheet } from "react-native";
import { colors } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { FrameTier } from "./frames";

const RING_W = 3;

interface Props {
  size: number;
  uri: string | null;
  tier: FrameTier | null;
  initial?: string;
}

export const AvatarFrame: React.FC<Props> = ({ size, uri, tier, initial }) => {
  const rings = tier?.rings ?? [];
  const pad = rings.length ? rings.length * RING_W + 2 : 2;
  const photo = size - pad * 2;
  const gem = Math.max(14, Math.round(size * 0.3));

  return (
    <View
      style={[
        { width: size, height: size },
        tier && { shadowColor: tier.glow, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } }
      ]}
    >
      {rings.map((c, i) => (
        <View
          key={i}
          style={{
            position: "absolute", top: i * RING_W, left: i * RING_W, right: i * RING_W, bottom: i * RING_W,
            borderRadius: size / 2, borderWidth: RING_W, borderColor: c
          }}
        />
      ))}
      <View
        style={[
          styles.photoWrap,
          { top: pad, left: pad, width: photo, height: photo, borderRadius: photo / 2 }
        ]}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: photo, height: photo }} resizeMode="cover" />
        ) : initial ? (
          <Text style={[styles.initial, { fontSize: photo * 0.45 }]}>{initial}</Text>
        ) : (
          <Icon name="person" size={photo * 0.55} color={colors.textMuted} />
        )}
      </View>
      {tier?.gem && (
        <View style={[styles.gem, { width: gem, height: gem, borderRadius: gem / 2, borderColor: tier.rings[0] }]}>
          <Icon name="mci:diamond-stone" size={gem * 0.65} color={tier.glow} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  photoWrap: {
    position: "absolute", overflow: "hidden", backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center"
  },
  initial: { color: colors.accent, fontWeight: "800" },
  gem: {
    position: "absolute", right: -2, bottom: -2, backgroundColor: colors.bg,
    borderWidth: 1.5, alignItems: "center", justifyContent: "center"
  }
});
