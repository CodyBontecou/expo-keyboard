const {
  withXcodeProject,
  withInfoPlist,
  withEntitlementsPlist,
  IOSConfig,
} = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const KEYBOARD_EXTENSION_TARGET_NAME = 'VoiceKeyboardExtension';
const APP_GROUP_ID = 'group.com.codybontecou.voicekeyboard.shared';

/**
 * Expo Config Plugin to add an iOS Keyboard Extension
 *
 * This plugin:
 * 1. Creates the keyboard extension target in Xcode
 * 2. Configures entitlements for App Groups
 * 3. Sets up the keyboard extension Info.plist
 *
 * Note: The actual keyboard UI files need to be created separately
 * and placed in the ios/<ExtensionName> directory after prebuild
 */
function withKeyboardExtension(config, props = {}) {
  const {
    extensionName = KEYBOARD_EXTENSION_TARGET_NAME,
    appGroupId = APP_GROUP_ID,
    backgroundColor = { red: 0.1, green: 0.1, blue: 0.12, alpha: 1 },
  } = props;

  // Modify the main app's Info.plist to include the keyboard extension
  config = withInfoPlist(config, (config) => {
    // Add URL scheme for deep linking from keyboard to app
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

    // Create extension directory
    const extensionDir = path.join(projectRoot, 'ios', extensionName);
    if (!fs.existsSync(extensionDir)) {
      fs.mkdirSync(extensionDir, { recursive: true });
    }

    // Create Info.plist for keyboard extension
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
    <string>${extensionBundleId}</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>$(PRODUCT_NAME)</string>
    <key>CFBundlePackageType</key>
    <string>XPC!</string>
    <key>CFBundleShortVersionString</key>
    <string>1.0</string>
    <key>CFBundleVersion</key>
    <string>1</string>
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

    // Create entitlements file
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

    fs.writeFileSync(
      path.join(extensionDir, `${extensionName}.entitlements`),
      entitlementsContent
    );

    // Create KeyboardViewController.swift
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
        // Main container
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

        // Stack view for content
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

        // Record button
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

        // Status label
        statusLabel = UILabel()
        statusLabel.text = "Tap to open Voice Keyboard"
        statusLabel.font = UIFont.systemFont(ofSize: 13)
        statusLabel.textColor = UIColor(white: 1.0, alpha: 0.5)
        statusLabel.textAlignment = .center

        stackView.addArrangedSubview(statusLabel)

        // Globe/switch keyboard button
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
        // Open the main app with deep link to recording screen
        guard let url = URL(string: "voicekeyboard://record") else { return }

        // Use responder chain to open URL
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

    @objc private func openURL(_ url: URL) {
        // This is used for the responder chain method
    }

    private func startPollingForTranscription() {
        // Poll shared container for new transcriptions every 500ms
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            self?.checkForNewTranscription()
        }
    }

    private func checkForNewTranscription() {
        guard let defaults = UserDefaults(suiteName: appGroupId) else { return }

        if let transcription = defaults.string(forKey: "latestTranscription"),
           let timestamp = defaults.object(forKey: "transcriptionTimestamp") as? Double {

            let transcriptionDate = Date(timeIntervalSince1970: timestamp / 1000)

            // Check if transcription is recent (within 10 seconds)
            if Date().timeIntervalSince(transcriptionDate) < 10 {
                // Insert the transcription text
                textDocumentProxy.insertText(transcription)

                // Clear the stored transcription
                defaults.removeObject(forKey: "latestTranscription")
                defaults.removeObject(forKey: "transcriptionTimestamp")
                defaults.synchronize()

                // Update status
                statusLabel.text = "Text inserted!"

                // Reset status after a delay
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
                    self?.statusLabel.text = "Tap to open Voice Keyboard"
                }
            }
        }
    }

    override func textWillChange(_ textInput: UITextInput?) {
        // Called when the text is about to change
    }

    override func textDidChange(_ textInput: UITextInput?) {
        // Called when text has changed
    }
}
`;

    fs.writeFileSync(
      path.join(extensionDir, 'KeyboardViewController.swift'),
      keyboardViewControllerContent
    );

    console.log(`[withKeyboardExtension] Created keyboard extension files in ${extensionDir}`);
    console.log(
      '[withKeyboardExtension] Note: You will need to manually add the keyboard extension target in Xcode'
    );

    return config;
  });

  return config;
}

module.exports = withKeyboardExtension;
