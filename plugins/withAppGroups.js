const { withEntitlementsPlist, withInfoPlist } = require('@expo/config-plugins');

const APP_GROUP_ID = 'group.com.codybontecou.voicekeyboard.shared';

/**
 * Expo Config Plugin to add App Groups capability for iOS
 * This enables data sharing between the main app and keyboard extension
 */
function withAppGroups(config, props = {}) {
  const appGroupId = props.appGroupId || APP_GROUP_ID;

  // Add App Groups entitlement
  config = withEntitlementsPlist(config, (config) => {
    config.modResults['com.apple.security.application-groups'] = [appGroupId];
    return config;
  });

  return config;
}

module.exports = withAppGroups;
