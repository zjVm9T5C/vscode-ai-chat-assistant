'use strict';

// Pure, settings-driven feature planner for AI Chat Assistant.
//
// It receives plain JSON-like values read from VS Code settings. It never
// touches files, processes, the network, tokens or credentials. The extension
// applies the returned plan by updating only aiChat.features.* settings.

const FEATURE_IDS = Object.freeze([
    'hints',
    'quote',
    'explain',
    'slides',
    'history',
    'localModel',
    'easyRead',
    'context'
]);

const DEFAULT_FEATURES = Object.freeze({
    hints: true,
    quote: true,
    explain: true,
    slides: true,
    history: true,
    localModel: true,
    easyRead: true,
    context: true
});

// Profiles are presets only. They never enable the loopback model adapter;
// localModel controls whether the existing opt-in toggle is visible.
const PROFILES = Object.freeze({
    safe: Object.freeze({
        hints: true,
        quote: true,
        explain: true,
        slides: false,
        history: true,
        localModel: false,
        easyRead: true,
        context: true
    }),
    ops: Object.freeze({
        hints: true,
        quote: true,
        explain: true,
        slides: true,
        history: true,
        localModel: true,
        easyRead: true,
        context: true
    }),
    study: Object.freeze({
        hints: true,
        quote: true,
        explain: true,
        slides: true,
        history: true,
        localModel: false,
        easyRead: true,
        context: true
    }),
    minimal: Object.freeze({
        hints: false,
        quote: false,
        explain: false,
        slides: false,
        history: false,
        localModel: false,
        easyRead: false,
        context: false
    })
});

const DEFAULT_PROFILE = 'safe';

function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
}

function asFlag(value, fallback) {
    if (typeof value === 'boolean') { return value; }
    if (value === 'true') { return true; }
    if (value === 'false') { return false; }
    return fallback;
}

function normalizeFeatureFlags(input) {
    const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const result = {};
    FEATURE_IDS.forEach((id) => {
        result[id] = asFlag(source[id], DEFAULT_FEATURES[id]);
    });
    return result;
}

function normalizeProfile(value) {
    const profile = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return hasOwn(PROFILES, profile) ? profile : DEFAULT_PROFILE;
}

// Accept either an object:
//   { "hints": true, "slides": false }
// or a compact array where "-id" means disabled:
//   ["hints", "-slides"]
// Unknown keys are ignored, so a typo can never create a new feature.
function normalizeOverrides(input) {
    const result = {};
    if (Array.isArray(input)) {
        input.forEach((entry) => {
            if (typeof entry !== 'string') { return; }
            const raw = entry.trim();
            if (!raw) { return; }
            const disable = raw.charAt(0) === '-';
            const id = disable ? raw.slice(1) : raw;
            if (FEATURE_IDS.indexOf(id) !== -1) {
                result[id] = !disable;
            }
        });
        return result;
    }
    if (input && typeof input === 'object') {
        FEATURE_IDS.forEach((id) => {
            if (hasOwn(input, id)) {
                result[id] = asFlag(input[id], DEFAULT_FEATURES[id]);
            }
        });
    }
    return result;
}

function planFromSettings(settings, current) {
    const source = settings && typeof settings === 'object' ? settings : {};
    const currentFlags = normalizeFeatureFlags(current);
    const enabled = asFlag(source.enabled, false);
    const applyOnStartup = asFlag(source.applyOnStartup, true);
    const profile = normalizeProfile(source.profile);
    const overrides = normalizeOverrides(source.features);

    // Start from defaults, then let the chosen profile override them. The
    // profile is authoritative; defaults only fill any future missing keys.
    const base = enabled
        ? Object.assign({}, DEFAULT_FEATURES, PROFILES[profile])
        : Object.assign({}, currentFlags);

    const features = {};
    FEATURE_IDS.forEach((id) => {
        features[id] = hasOwn(overrides, id) ? overrides[id] : base[id];
    });

    const changes = FEATURE_IDS.filter((id) => currentFlags[id] !== features[id]);

    return {
        enabled,
        applyOnStartup,
        profile,
        overrides,
        features,
        changes
    };
}

function settingKey(id) {
    return 'features.' + String(id);
}

function profileNames() {
    return Object.keys(PROFILES);
}

function summary(plan) {
    const value = plan || {};
    const enabled = value.enabled === true;
    const profile = normalizeProfile(value.profile);
    const changes = Array.isArray(value.changes) ? value.changes : [];
    if (!enabled) {
        return 'Auto config is off. Set "aiChat.autoConfig.enabled": true in VS Code settings.json.';
    }
    if (!changes.length) {
        return 'Auto config applied profile "' + profile + '"; all feature flags already matched.';
    }
    return 'Auto config applied profile "' + profile + '" and updated: ' + changes.join(', ') + '.';
}

module.exports = {
    FEATURE_IDS,
    DEFAULT_FEATURES,
    PROFILES,
    DEFAULT_PROFILE,
    asFlag,
    normalizeFeatureFlags,
    normalizeProfile,
    normalizeOverrides,
    planFromSettings,
    settingKey,
    profileNames,
    summary
};
