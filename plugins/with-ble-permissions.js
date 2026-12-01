/**
 * with-ble-permissions.js
 * ----------------------------------------------------------------------------
 * Config plugin que añade los permisos Bluetooth necesarios al AndroidManifest
 * para que react-native-ble-plx funcione en Android 12+.
 */
const { withAndroidManifest } = require("expo/config-plugins");

const BLE_PERMISSIONS = [
  "android.permission.BLUETOOTH",
  "android.permission.BLUETOOTH_ADMIN",
  "android.permission.BLUETOOTH_CONNECT",
  "android.permission.BLUETOOTH_SCAN",
  "android.permission.ACCESS_FINE_LOCATION",
  "android.permission.ACCESS_COARSE_LOCATION"
];

module.exports = function withBlePermissions(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const $ = manifest;

    const usesPermissionArray = $["uses-permission"] || [];
    $["uses-permission"] = usesPermissionArray;

    let added = 0;
    for (const perm of BLE_PERMISSIONS) {
      const alreadyExists = usesPermissionArray.some(
        (p) => p?.$?.["android:name"] === perm
      );
      if (!alreadyExists) {
        usesPermissionArray.push({ $: { "android:name": perm } });
        added++;
      }
    }
    if (added > 0) {
      console.log(`[with-ble-permissions] ${added} permisos Bluetooth añadidos`);
    }
    return cfg;
  });
};

module.exports.default = module.exports;
