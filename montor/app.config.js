/**
 * Utvider app.json. Bare demoversjonen på nett endres: den ligger under en
 * understi på GitHub Pages (DEMO_BASE_URL, f.eks. /Devello-app), så lenkene
 * i web-bygget må ha den foran seg. iOS/Android-builds får app.json uendret.
 */
module.exports = ({ config }) => {
  const baseUrl = process.env.DEMO_BASE_URL;
  if (!baseUrl) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
