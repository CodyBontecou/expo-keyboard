const {
  withXcodeProject,
  withInfoPlist,
  withEntitlementsPlist,
} = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const KEYBOARD_EXTENSION_TARGET_NAME = 'VoiceKeyboardExtension';
const APP_GROUP_ID = 'group.com.codybontecou.voicekeyboard.shared';

/**
 * Helper to generate a unique UUID for Xcode project (24 hex characters)
 */
function generateUUID() {
  return 'XXXXXXXXXXXXXXXXXXXXXXXX'.replace(/X/g, () =>
    Math.floor(Math.random() * 16).toString(16).toUpperCase()
  );
}

/**
 * Expo Config Plugin to add an iOS Keyboard Extension
 */
function withKeyboardExtension(config, props = {}) {
  const {
    extensionName = KEYBOARD_EXTENSION_TARGET_NAME,
    appGroupId = APP_GROUP_ID,
  } = props;

  // Modify the main app's Info.plist to include URL scheme
  config = withInfoPlist(config, (config) => {
    if (!config.modResults.CFBundleURLTypes) {
      config.modResults.CFBundleURLTypes = [];
    }

    const hasScheme = config.modResults.CFBundleURLTypes.some(
      (urlType) => urlType.CFBundleURLSchemes?.includes('voicekeyboard')
    );

    if (!hasScheme) {
      config.modResults.CFBundleURLTypes.push({
        CFBundleURLSchemes: ['voicekeyboard'],
        CFBundleURLName: config.ios?.bundleIdentifier || 'com.voicekeyboard.app',
      });
    }

    return config;
  });

  // Add App Groups to main app entitlements
  config = withEntitlementsPlist(config, (config) => {
    config.modResults['com.apple.security.application-groups'] = [appGroupId];
    return config;
  });

  // Modify Xcode project to add keyboard extension target
  config = withXcodeProject(config, async (config) => {
    const xcodeProject = config.modResults;
    const projectRoot = config.modRequest.projectRoot;
    const bundleIdentifier = config.ios?.bundleIdentifier || 'com.voicekeyboard.app';
    const extensionBundleId = `${bundleIdentifier}.keyboard`;

    // Create extension directory and files
    const extensionDir = path.join(projectRoot, 'ios', extensionName);
    if (!fs.existsSync(extensionDir)) {
      fs.mkdirSync(extensionDir, { recursive: true });
    }

    // Write extension files
    writeExtensionFiles(extensionDir, extensionName, extensionBundleId, appGroupId);

    console.log(`[withKeyboardExtension] Created keyboard extension files in ${extensionDir}`);

    // Check if target already exists
    const targets = xcodeProject.pbxNativeTargetSection();
    const targetExists = Object.values(targets).some(
      (target) => target && target.name && target.name.replace(/"/g, '') === extensionName
    );

    if (targetExists) {
      console.log(`[withKeyboardExtension] Target ${extensionName} already exists, skipping creation`);
      return config;
    }

    // Add the keyboard extension target
    addKeyboardExtensionTarget(xcodeProject, extensionName, extensionBundleId);

    console.log(`[withKeyboardExtension] Successfully added ${extensionName} target to Xcode project`);

    return config;
  });

  return config;
}

function writeExtensionFiles(extensionDir, extensionName, extensionBundleId, appGroupId) {
  // Info.plist
  const infoPlistContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>$(DEVELOPMENT_LANGUAGE)</string>
    <key>CFBundleDisplayName</key>
    <string>Voice Keyboard</string>
    <key>CFBundleExecutable</key>
    <string>$(EXECUTABLE_NAME)</string>
    <key>CFBundleIdentifier</key>
    <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>$(PRODUCT_NAME)</string>
    <key>CFBundlePackageType</key>
    <string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
    <key>CFBundleShortVersionString</key>
    <string>$(MARKETING_VERSION)</string>
    <key>CFBundleVersion</key>
    <string>$(CURRENT_PROJECT_VERSION)</string>
    <key>NSExtension</key>
    <dict>
        <key>NSExtensionAttributes</key>
        <dict>
            <key>IsASCIICapable</key>
            <true/>
            <key>PrefersRightToLeft</key>
            <false/>
            <key>PrimaryLanguage</key>
            <string>en-US</string>
            <key>RequestsOpenAccess</key>
            <true/>
        </dict>
        <key>NSExtensionPointIdentifier</key>
        <string>com.apple.keyboard-service</string>
        <key>NSExtensionPrincipalClass</key>
        <string>$(PRODUCT_MODULE_NAME).KeyboardViewController</string>
    </dict>
</dict>
</plist>`;

  fs.writeFileSync(path.join(extensionDir, 'Info.plist'), infoPlistContent);

  // Entitlements
  const entitlementsContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>com.apple.security.application-groups</key>
    <array>
        <string>${appGroupId}</string>
    </array>
</dict>
</plist>`;

  fs.writeFileSync(path.join(extensionDir, `${extensionName}.entitlements`), entitlementsContent);

  // KeyboardViewController.swift
  const keyboardViewControllerContent = `import UIKit

class KeyboardViewController: UIInputViewController {

    private let appGroupId = "${appGroupId}"
    private var recordButton: UIButton!
    private var statusLabel: UILabel!
    private var timer: Timer?

    override func viewDidLoad() {
        super.viewDidLoad()
        setupUI()
        startPollingForTranscription()
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        timer?.invalidate()
        timer = nil
    }

    private func setupUI() {
        let containerView = UIView()
        containerView.backgroundColor = UIColor(red: 0.1, green: 0.1, blue: 0.12, alpha: 1.0)
        containerView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(containerView)

        NSLayoutConstraint.activate([
            containerView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            containerView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            containerView.topAnchor.constraint(equalTo: view.topAnchor),
            containerView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            containerView.heightAnchor.constraint(equalToConstant: 260)
        ])

        let stackView = UIStackView()
        stackView.axis = .vertical
        stackView.alignment = .center
        stackView.spacing = 12
        stackView.translatesAutoresizingMaskIntoConstraints = false
        containerView.addSubview(stackView)

        NSLayoutConstraint.activate([
            stackView.centerXAnchor.constraint(equalTo: containerView.centerXAnchor),
            stackView.centerYAnchor.constraint(equalTo: containerView.centerYAnchor),
            stackView.leadingAnchor.constraint(greaterThanOrEqualTo: containerView.leadingAnchor, constant: 20),
            stackView.trailingAnchor.constraint(lessThanOrEqualTo: containerView.trailingAnchor, constant: -20)
        ])

        recordButton = UIButton(type: .system)
        recordButton.setTitle("🎤 Tap to Speak", for: .normal)
        recordButton.titleLabel?.font = UIFont.systemFont(ofSize: 18, weight: .semibold)
        recordButton.setTitleColor(.white, for: .normal)
        recordButton.backgroundColor = UIColor(red: 1.0, green: 0.42, blue: 0.42, alpha: 1.0)
        recordButton.layer.cornerRadius = 25
        recordButton.addTarget(self, action: #selector(openMainApp), for: .touchUpInside)
        recordButton.translatesAutoresizingMaskIntoConstraints = false

        NSLayoutConstraint.activate([
            recordButton.heightAnchor.constraint(equalToConstant: 50),
            recordButton.widthAnchor.constraint(equalToConstant: 200)
        ])

        stackView.addArrangedSubview(recordButton)

        statusLabel = UILabel()
        statusLabel.text = "Tap to open Voice Keyboard"
        statusLabel.font = UIFont.systemFont(ofSize: 13)
        statusLabel.textColor = UIColor(white: 1.0, alpha: 0.5)
        statusLabel.textAlignment = .center

        stackView.addArrangedSubview(statusLabel)

        if #available(iOS 14.0, *) {
            let nextKeyboardButton = UIButton(type: .system)
            nextKeyboardButton.setImage(UIImage(systemName: "globe"), for: .normal)
            nextKeyboardButton.tintColor = UIColor(white: 1.0, alpha: 0.6)
            nextKeyboardButton.addTarget(self, action: #selector(handleInputModeList(from:with:)), for: .allTouchEvents)
            nextKeyboardButton.translatesAutoresizingMaskIntoConstraints = false
            containerView.addSubview(nextKeyboardButton)

            NSLayoutConstraint.activate([
                nextKeyboardButton.leadingAnchor.constraint(equalTo: containerView.leadingAnchor, constant: 16),
                nextKeyboardButton.bottomAnchor.constraint(equalTo: containerView.bottomAnchor, constant: -16),
                nextKeyboardButton.widthAnchor.constraint(equalToConstant: 40),
                nextKeyboardButton.heightAnchor.constraint(equalToConstant: 40)
            ])
        }
    }

    @objc private func openMainApp() {
        guard let url = URL(string: "voicekeyboard://record") else { return }

        var responder: UIResponder? = self
        while responder != nil {
            if let application = responder as? UIApplication {
                application.perform(#selector(openURL(_:)), with: url)
                break
            }
            responder = responder?.next
        }

        statusLabel.text = "Opening Voice Keyboard..."
    }

    @objc private func openURL(_ url: URL) {}

    private func startPollingForTranscription() {
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            self?.checkForNewTranscription()
        }
    }

    private func checkForNewTranscription() {
        guard let defaults = UserDefaults(suiteName: appGroupId) else { return }

        if let transcription = defaults.string(forKey: "latestTranscription"),
           let timestamp = defaults.object(forKey: "transcriptionTimestamp") as? Double {

            let transcriptionDate = Date(timeIntervalSince1970: timestamp / 1000)

            if Date().timeIntervalSince(transcriptionDate) < 10 {
                textDocumentProxy.insertText(transcription)

                defaults.removeObject(forKey: "latestTranscription")
                defaults.removeObject(forKey: "transcriptionTimestamp")
                defaults.synchronize()

                statusLabel.text = "Text inserted!"

                DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
                    self?.statusLabel.text = "Tap to open Voice Keyboard"
                }
            }
        }
    }

    override func textWillChange(_ textInput: UITextInput?) {}
    override func textDidChange(_ textInput: UITextInput?) {}
}
`;

  fs.writeFileSync(path.join(extensionDir, 'KeyboardViewController.swift'), keyboardViewControllerContent);
}

function addKeyboardExtensionTarget(xcodeProject, extensionName, extensionBundleId) {
  // Generate UUIDs for all the components we need
  const productFileUuid = generateUUID();
  const swiftFileUuid = generateUUID();
  const infoPlistFileUuid = generateUUID();
  const entitlementsFileUuid = generateUUID();
  const groupUuid = generateUUID();
  const targetUuid = generateUUID();
  const buildConfigListUuid = generateUUID();
  const debugConfigUuid = generateUUID();
  const releaseConfigUuid = generateUUID();
  const sourcesBuildPhaseUuid = generateUUID();
  const frameworksBuildPhaseUuid = generateUUID();
  const resourcesBuildPhaseUuid = generateUUID();
  const swiftBuildFileUuid = generateUUID();
  const containerItemProxyUuid = generateUUID();
  const targetDependencyUuid = generateUUID();
  const embedBuildPhaseUuid = generateUUID();
  const embedBuildFileUuid = generateUUID();

  // Get references to existing project structure
  const project = xcodeProject.getFirstProject();
  const projectUuid = project.uuid;
  const mainTarget = xcodeProject.getFirstTarget();
  const mainTargetUuid = mainTarget.uuid;

  // Find the Products group
  const pbxGroupSection = xcodeProject.hash.project.objects['PBXGroup'];
  let productsGroupUuid = null;
  for (const [uuid, group] of Object.entries(pbxGroupSection)) {
    if (group && group.name === 'Products') {
      productsGroupUuid = uuid;
      break;
    }
  }

  // 1. Add product file reference
  const pbxFileReferenceSection = xcodeProject.hash.project.objects['PBXFileReference'];
  pbxFileReferenceSection[productFileUuid] = {
    isa: 'PBXFileReference',
    explicitFileType: '"wrapper.app-extension"',
    includeInIndex: 0,
    path: `${extensionName}.appex`,
    sourceTree: 'BUILT_PRODUCTS_DIR',
  };
  pbxFileReferenceSection[`${productFileUuid}_comment`] = `${extensionName}.appex`;

  // Add product to Products group
  if (productsGroupUuid && pbxGroupSection[productsGroupUuid]) {
    pbxGroupSection[productsGroupUuid].children.push({
      value: productFileUuid,
      comment: `${extensionName}.appex`,
    });
  }

  // 2. Add source file references
  pbxFileReferenceSection[swiftFileUuid] = {
    isa: 'PBXFileReference',
    lastKnownFileType: 'sourcecode.swift',
    path: 'KeyboardViewController.swift',
    sourceTree: '"<group>"',
  };
  pbxFileReferenceSection[`${swiftFileUuid}_comment`] = 'KeyboardViewController.swift';

  pbxFileReferenceSection[infoPlistFileUuid] = {
    isa: 'PBXFileReference',
    lastKnownFileType: 'text.plist.xml',
    path: 'Info.plist',
    sourceTree: '"<group>"',
  };
  pbxFileReferenceSection[`${infoPlistFileUuid}_comment`] = 'Info.plist';

  pbxFileReferenceSection[entitlementsFileUuid] = {
    isa: 'PBXFileReference',
    lastKnownFileType: 'text.plist.entitlements',
    path: `${extensionName}.entitlements`,
    sourceTree: '"<group>"',
  };
  pbxFileReferenceSection[`${entitlementsFileUuid}_comment`] = `${extensionName}.entitlements`;

  // 3. Create extension group
  pbxGroupSection[groupUuid] = {
    isa: 'PBXGroup',
    children: [
      { value: swiftFileUuid, comment: 'KeyboardViewController.swift' },
      { value: infoPlistFileUuid, comment: 'Info.plist' },
      { value: entitlementsFileUuid, comment: `${extensionName}.entitlements` },
    ],
    path: extensionName,
    sourceTree: '"<group>"',
  };
  pbxGroupSection[`${groupUuid}_comment`] = extensionName;

  // Add extension group to main group
  const mainGroupUuid = project.firstProject.mainGroup;
  if (pbxGroupSection[mainGroupUuid]) {
    pbxGroupSection[mainGroupUuid].children.push({
      value: groupUuid,
      comment: extensionName,
    });
  }

  // 4. Add build file for swift source
  const pbxBuildFileSection = xcodeProject.hash.project.objects['PBXBuildFile'];
  pbxBuildFileSection[swiftBuildFileUuid] = {
    isa: 'PBXBuildFile',
    fileRef: swiftFileUuid,
    fileRef_comment: 'KeyboardViewController.swift',
  };
  pbxBuildFileSection[`${swiftBuildFileUuid}_comment`] = 'KeyboardViewController.swift in Sources';

  // 5. Create build phases
  // Sources build phase
  let pbxSourcesBuildPhaseSection = xcodeProject.hash.project.objects['PBXSourcesBuildPhase'];
  if (!pbxSourcesBuildPhaseSection) {
    pbxSourcesBuildPhaseSection = {};
    xcodeProject.hash.project.objects['PBXSourcesBuildPhase'] = pbxSourcesBuildPhaseSection;
  }
  pbxSourcesBuildPhaseSection[sourcesBuildPhaseUuid] = {
    isa: 'PBXSourcesBuildPhase',
    buildActionMask: 2147483647,
    files: [{ value: swiftBuildFileUuid, comment: 'KeyboardViewController.swift in Sources' }],
    runOnlyForDeploymentPostprocessing: 0,
  };
  pbxSourcesBuildPhaseSection[`${sourcesBuildPhaseUuid}_comment`] = 'Sources';

  // Frameworks build phase
  let pbxFrameworksBuildPhaseSection = xcodeProject.hash.project.objects['PBXFrameworksBuildPhase'];
  if (!pbxFrameworksBuildPhaseSection) {
    pbxFrameworksBuildPhaseSection = {};
    xcodeProject.hash.project.objects['PBXFrameworksBuildPhase'] = pbxFrameworksBuildPhaseSection;
  }
  pbxFrameworksBuildPhaseSection[frameworksBuildPhaseUuid] = {
    isa: 'PBXFrameworksBuildPhase',
    buildActionMask: 2147483647,
    files: [],
    runOnlyForDeploymentPostprocessing: 0,
  };
  pbxFrameworksBuildPhaseSection[`${frameworksBuildPhaseUuid}_comment`] = 'Frameworks';

  // Resources build phase
  let pbxResourcesBuildPhaseSection = xcodeProject.hash.project.objects['PBXResourcesBuildPhase'];
  if (!pbxResourcesBuildPhaseSection) {
    pbxResourcesBuildPhaseSection = {};
    xcodeProject.hash.project.objects['PBXResourcesBuildPhase'] = pbxResourcesBuildPhaseSection;
  }
  pbxResourcesBuildPhaseSection[resourcesBuildPhaseUuid] = {
    isa: 'PBXResourcesBuildPhase',
    buildActionMask: 2147483647,
    files: [],
    runOnlyForDeploymentPostprocessing: 0,
  };
  pbxResourcesBuildPhaseSection[`${resourcesBuildPhaseUuid}_comment`] = 'Resources';

  // 6. Create build configurations
  const commonBuildSettings = {
    CLANG_ANALYZER_NONNULL: 'YES',
    CLANG_ANALYZER_NUMBER_OBJECT_CONVERSION: 'YES_AGGRESSIVE',
    CLANG_CXX_LANGUAGE_STANDARD: '"gnu++20"',
    CLANG_ENABLE_MODULES: 'YES',
    CLANG_ENABLE_OBJC_ARC: 'YES',
    CLANG_ENABLE_OBJC_WEAK: 'YES',
    CLANG_WARN_DIRECT_OBJC_ISA_USAGE: 'YES_ERROR',
    CLANG_WARN_DOCUMENTATION_COMMENTS: 'YES',
    CLANG_WARN_OBJC_ROOT_CLASS: 'YES_ERROR',
    CLANG_WARN_UNGUARDED_AVAILABILITY: 'YES_AGGRESSIVE',
    CODE_SIGN_STYLE: 'Automatic',
    CURRENT_PROJECT_VERSION: '1',
    GCC_C_LANGUAGE_STANDARD: 'gnu17',
    GCC_WARN_ABOUT_RETURN_TYPE: 'YES_ERROR',
    GCC_WARN_UNINITIALIZED_AUTOS: 'YES_AGGRESSIVE',
    GENERATE_INFOPLIST_FILE: 'NO',
    INFOPLIST_FILE: `${extensionName}/Info.plist`,
    INFOPLIST_KEY_CFBundleDisplayName: '"Voice Keyboard"',
    INFOPLIST_KEY_NSHumanReadableCopyright: '""',
    IPHONEOS_DEPLOYMENT_TARGET: '15.1',
    LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
    LOCALIZATION_PREFERS_STRING_CATALOGS: 'YES',
    MARKETING_VERSION: '1.0',
    MTL_FAST_MATH: 'YES',
    PRODUCT_BUNDLE_IDENTIFIER: `"${extensionBundleId}"`,
    PRODUCT_NAME: '"$(TARGET_NAME)"',
    SKIP_INSTALL: 'YES',
    SWIFT_ACTIVE_COMPILATION_CONDITIONS: '"$(inherited)"',
    SWIFT_EMIT_LOC_STRINGS: 'YES',
    SWIFT_VERSION: '5.0',
    TARGETED_DEVICE_FAMILY: '"1,2"',
    CODE_SIGN_ENTITLEMENTS: `${extensionName}/${extensionName}.entitlements`,
  };

  const pbxXCBuildConfigurationSection = xcodeProject.hash.project.objects['XCBuildConfiguration'];

  pbxXCBuildConfigurationSection[debugConfigUuid] = {
    isa: 'XCBuildConfiguration',
    buildSettings: {
      ...commonBuildSettings,
      DEBUG_INFORMATION_FORMAT: 'dwarf',
      MTL_ENABLE_DEBUG_INFO: 'INCLUDE_SOURCE',
      SWIFT_OPTIMIZATION_LEVEL: '"-Onone"',
    },
    name: 'Debug',
  };
  pbxXCBuildConfigurationSection[`${debugConfigUuid}_comment`] = 'Debug';

  pbxXCBuildConfigurationSection[releaseConfigUuid] = {
    isa: 'XCBuildConfiguration',
    buildSettings: {
      ...commonBuildSettings,
      DEBUG_INFORMATION_FORMAT: '"dwarf-with-dsym"',
      MTL_ENABLE_DEBUG_INFO: 'NO',
      SWIFT_OPTIMIZATION_LEVEL: '"-O"',
      COPY_PHASE_STRIP: 'NO',
    },
    name: 'Release',
  };
  pbxXCBuildConfigurationSection[`${releaseConfigUuid}_comment`] = 'Release';

  // 7. Create configuration list for the target
  const pbxXCConfigurationListSection = xcodeProject.hash.project.objects['XCConfigurationList'];

  pbxXCConfigurationListSection[buildConfigListUuid] = {
    isa: 'XCConfigurationList',
    buildConfigurations: [
      { value: debugConfigUuid, comment: 'Debug' },
      { value: releaseConfigUuid, comment: 'Release' },
    ],
    defaultConfigurationIsVisible: 0,
    defaultConfigurationName: 'Release',
  };
  pbxXCConfigurationListSection[`${buildConfigListUuid}_comment`] = `Build configuration list for PBXNativeTarget "${extensionName}"`;

  // 8. Create the native target
  const pbxNativeTargetSection = xcodeProject.hash.project.objects['PBXNativeTarget'];

  pbxNativeTargetSection[targetUuid] = {
    isa: 'PBXNativeTarget',
    buildConfigurationList: buildConfigListUuid,
    buildConfigurationList_comment: `Build configuration list for PBXNativeTarget "${extensionName}"`,
    buildPhases: [
      { value: sourcesBuildPhaseUuid, comment: 'Sources' },
      { value: frameworksBuildPhaseUuid, comment: 'Frameworks' },
      { value: resourcesBuildPhaseUuid, comment: 'Resources' },
    ],
    buildRules: [],
    dependencies: [],
    name: `"${extensionName}"`,
    productName: `"${extensionName}"`,
    productReference: productFileUuid,
    productReference_comment: `${extensionName}.appex`,
    productType: '"com.apple.product-type.app-extension"',
  };
  pbxNativeTargetSection[`${targetUuid}_comment`] = extensionName;

  // 9. Add target to project
  const pbxProjectSection = xcodeProject.hash.project.objects['PBXProject'];
  const projectObj = pbxProjectSection[projectUuid];
  if (projectObj && projectObj.targets) {
    projectObj.targets.push({ value: targetUuid, comment: extensionName });
  }

  // 10. Create container item proxy for target dependency
  let pbxContainerItemProxySection = xcodeProject.hash.project.objects['PBXContainerItemProxy'];
  if (!pbxContainerItemProxySection) {
    pbxContainerItemProxySection = {};
    xcodeProject.hash.project.objects['PBXContainerItemProxy'] = pbxContainerItemProxySection;
  }

  pbxContainerItemProxySection[containerItemProxyUuid] = {
    isa: 'PBXContainerItemProxy',
    containerPortal: projectUuid,
    containerPortal_comment: 'Project object',
    proxyType: 1,
    remoteGlobalIDString: targetUuid,
    remoteInfo: `"${extensionName}"`,
  };
  pbxContainerItemProxySection[`${containerItemProxyUuid}_comment`] = 'PBXContainerItemProxy';

  // 11. Create target dependency
  let pbxTargetDependencySection = xcodeProject.hash.project.objects['PBXTargetDependency'];
  if (!pbxTargetDependencySection) {
    pbxTargetDependencySection = {};
    xcodeProject.hash.project.objects['PBXTargetDependency'] = pbxTargetDependencySection;
  }

  pbxTargetDependencySection[targetDependencyUuid] = {
    isa: 'PBXTargetDependency',
    target: targetUuid,
    target_comment: extensionName,
    targetProxy: containerItemProxyUuid,
    targetProxy_comment: 'PBXContainerItemProxy',
  };
  pbxTargetDependencySection[`${targetDependencyUuid}_comment`] = 'PBXTargetDependency';

  // 12. Add dependency to main target
  const mainTargetObj = pbxNativeTargetSection[mainTargetUuid];
  if (mainTargetObj) {
    if (!mainTargetObj.dependencies) {
      mainTargetObj.dependencies = [];
    }
    mainTargetObj.dependencies.push({
      value: targetDependencyUuid,
      comment: 'PBXTargetDependency',
    });
  }

  // 13. Create embed extension build phase
  pbxBuildFileSection[embedBuildFileUuid] = {
    isa: 'PBXBuildFile',
    fileRef: productFileUuid,
    fileRef_comment: `${extensionName}.appex`,
    settings: { ATTRIBUTES: ['RemoveHeadersOnCopy'] },
  };
  pbxBuildFileSection[`${embedBuildFileUuid}_comment`] = `${extensionName}.appex in Embed Foundation Extensions`;

  let pbxCopyFilesBuildPhaseSection = xcodeProject.hash.project.objects['PBXCopyFilesBuildPhase'];
  if (!pbxCopyFilesBuildPhaseSection) {
    pbxCopyFilesBuildPhaseSection = {};
    xcodeProject.hash.project.objects['PBXCopyFilesBuildPhase'] = pbxCopyFilesBuildPhaseSection;
  }

  pbxCopyFilesBuildPhaseSection[embedBuildPhaseUuid] = {
    isa: 'PBXCopyFilesBuildPhase',
    buildActionMask: 2147483647,
    dstPath: '""',
    dstSubfolderSpec: 13, // PlugIns folder
    files: [{ value: embedBuildFileUuid, comment: `${extensionName}.appex in Embed Foundation Extensions` }],
    name: '"Embed Foundation Extensions"',
    runOnlyForDeploymentPostprocessing: 0,
  };
  pbxCopyFilesBuildPhaseSection[`${embedBuildPhaseUuid}_comment`] = 'Embed Foundation Extensions';

  // 14. Add embed phase to main target's build phases
  if (mainTargetObj && mainTargetObj.buildPhases) {
    mainTargetObj.buildPhases.push({
      value: embedBuildPhaseUuid,
      comment: 'Embed Foundation Extensions',
    });
  }
}

module.exports = withKeyboardExtension;
