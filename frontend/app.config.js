// The app's config lives in app.json. The only change made here: the preview
// APK is shared as a direct download, so its native libraries are compressed to
// shrink the file. Play builds keep the default, because Play already compresses
// downloads and uncompressed libraries take less storage on the phone.
module.exports = ({ config }) => {
  const plugin = config.plugins.find((p) => Array.isArray(p) && p[0] === "expo-build-properties");
  plugin[1].android.useLegacyPackaging = process.env.EAS_BUILD_PROFILE === "preview";
  return config;
};
