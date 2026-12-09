// Sentry trenger debug-id-er i JS-bunten for å koble krasj til kildekoden.
// Ellers er dette Expo sin standard Metro-oppsett.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
