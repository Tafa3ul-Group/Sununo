const path = require("path");
const { withAppDelegate, withInfoPlist, WarningAggregator } = require("expo/config-plugins");

// Resolved through `expo` because pnpm doesn't hoist @expo/config-plugins.
const { mergeContents } = require(
  require.resolve("@expo/config-plugins/build/utils/generateCode", {
    paths: [path.dirname(require.resolve("expo/package.json"))],
  }),
);

/**
 * Moves the iOS app onto the scene life cycle.
 *
 * An app built with the iOS 27 SDK that still uses the app-delegate life cycle
 * is stopped by UIKit at launch on iOS 27
 * (`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`), so it
 * opens and closes at once. Expo adds scene support itself from SDK 57
 * (`expo-build-properties` → `ios.enableSceneSupport`); this plugin does the
 * same for SDK 54, modelled on Expo's `ExpoAppSceneDelegate`:
 *
 *  - Info.plist declares one window scene, served by `SununoSceneDelegate`.
 *  - AppDelegate still creates the React Native factory, but no longer creates
 *    the window or starts React Native; it keeps its launch options instead.
 *  - SceneDelegate creates the window from the scene and starts React Native
 *    in it. Under scenes UIKit stops calling the app delegate's URL,
 *    user-activity, quick-action and life-cycle methods, so the scene delegate
 *    hands each of those to the app delegate, which passes them on to Expo's
 *    subscribers and to RCTLinkingManager as before.
 *
 * Drop this plugin when the app moves to SDK 57 and use enableSceneSupport.
 */

const SCENE_DELEGATE_CLASS = "SununoSceneDelegate";
const MARKER = "// [withSceneSupport]";

const FIREBASE_TAG = "@react-native-firebase/app-didFinishLaunchingWithOptions";
const FIREBASE_PLUGINS = ["@react-native-firebase/app"];

const START_REACT_NATIVE =
  /\n[ \t]*factory\.startReactNative\(\s*withModuleName:\s*"main",\s*in:\s*window,\s*launchOptions:\s*launchOptions\)/;
const CREATE_WINDOW = /\n[ \t]*window = UIWindow\(frame: UIScreen\.main\.bounds\)/;
const FACTORY_PROPERTY = "  var reactNativeFactory: RCTReactNativeFactory?\n";

const SCENE_DELEGATE_SWIFT = `
${MARKER} iOS 27 stops apps that don't use the scene life cycle at launch.
@objc(${SCENE_DELEGATE_CLASS})
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var appDelegate: AppDelegate? {
    UIApplication.shared.delegate as? AppDelegate
  }

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = appDelegate,
          let factory = appDelegate.reactNativeFactory else {
      return
    }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    // Code that reads \`UIApplication.shared.delegate?.window\` (expo-system-ui)
    // keeps finding it.
    appDelegate.window = window

    // A link that cold-starts the app comes in connectionOptions, not in the
    // launch options, but Linking.getInitialURL() only reads launch options.
    var launchOptions = appDelegate.launchOptions ?? [:]
    if let url = connectionOptions.urlContexts.first?.url {
      launchOptions[UIApplication.LaunchOptionsKey(rawValue: "UIApplicationLaunchOptionsURLKey")] = url
    }
    if let activity = connectionOptions.userActivities.first(where: {
      $0.activityType == NSUserActivityTypeBrowsingWeb
    }) {
      launchOptions[UIApplication.LaunchOptionsKey(rawValue: "UIApplicationLaunchOptionsUserActivityDictionaryKey")] = [
        "UIApplicationLaunchOptionsUserActivityTypeKey": activity.activityType,
        "UIApplicationLaunchOptionsUserActivityKey": activity,
      ]
    }

    factory
      .startReactNative(
        withModuleName: "main",
        in: window,
        launchOptions: launchOptions.isEmpty ? nil : launchOptions)

    connectionOptions.urlContexts.forEach { open($0) }
    connectionOptions.userActivities.forEach { continueActivity($0) }
    if let shortcutItem = connectionOptions.shortcutItem {
      appDelegate.application(UIApplication.shared, performActionFor: shortcutItem) { _ in }
    }
  }

  func sceneDidDisconnect(_ scene: UIScene) {
    window = nil
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    appDelegate?.applicationDidBecomeActive(UIApplication.shared)
  }

  func sceneWillResignActive(_ scene: UIScene) {
    appDelegate?.applicationWillResignActive(UIApplication.shared)
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    appDelegate?.applicationWillEnterForeground(UIApplication.shared)
  }

  func sceneDidEnterBackground(_ scene: UIScene) {
    appDelegate?.applicationDidEnterBackground(UIApplication.shared)
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    URLContexts.forEach { open($0) }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    continueActivity(userActivity)
  }

  func windowScene(
    _ windowScene: UIWindowScene,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    guard let appDelegate = appDelegate else {
      completionHandler(false)
      return
    }
    appDelegate.application(UIApplication.shared, performActionFor: shortcutItem, completionHandler: completionHandler)
  }

  // The app delegate's own overrides already call RCTLinkingManager, so each
  // link reaches JS once.
  private func open(_ context: UIOpenURLContext) {
    var options: [UIApplication.OpenURLOptionsKey: Any] = [:]
    if let sourceApplication = context.options.sourceApplication {
      options[.sourceApplication] = sourceApplication
    }
    if let annotation = context.options.annotation {
      options[.annotation] = annotation
    }
    options[.openInPlace] = context.options.openInPlace
    _ = appDelegate?.application(UIApplication.shared, open: context.url, options: options)
  }

  private func continueActivity(_ userActivity: NSUserActivity) {
    _ = appDelegate?.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
`;

function hasPlugin(config, names) {
  return (config.plugins ?? []).some((plugin) =>
    names.includes(Array.isArray(plugin) ? plugin[0] : plugin),
  );
}

/** Rewrites the Swift AppDelegate. Exported so it can be checked on its own. */
function addSceneSupportToAppDelegate(contents, { withFirebase }) {
  if (contents.includes(MARKER)) return contents;

  if (!START_REACT_NATIVE.test(contents) || !CREATE_WINDOW.test(contents) || !contents.includes(FACTORY_PROPERTY)) {
    throw new Error(
      "[withSceneSupport] AppDelegate.swift doesn't look like the SDK 54 template; " +
        "add scene support by hand or move to SDK 57's enableSceneSupport.",
    );
  }

  // @react-native-firebase/app anchors FirebaseApp.configure() on the
  // startReactNative call removed below. Mods run in reverse plugin order, so
  // add its block here, with its own tag, and it finds it already done.
  if (withFirebase && !contents.includes("FirebaseApp.configure()")) {
    if (!contents.includes("import FirebaseCore")) {
      contents = contents.replace(/import Expo\n/, "import Expo\nimport FirebaseCore\n");
    }
    contents = mergeContents({
      tag: FIREBASE_TAG,
      src: contents,
      newSrc: "FirebaseApp.configure()",
      anchor: /factory\.startReactNative\(/,
      offset: 0,
      comment: "//",
    }).contents;
  }

  contents = contents.replace(
    FACTORY_PROPERTY,
    FACTORY_PROPERTY +
      `  ${MARKER} Kept for SceneDelegate, which starts React Native.\n` +
      "  var launchOptions: [UIApplication.LaunchOptionsKey: Any]?\n",
  );
  contents = contents.replace(CREATE_WINDOW, "");
  contents = contents.replace(
    START_REACT_NATIVE,
    "\n    // The window and React Native start in SceneDelegate.\n" +
      "    self.launchOptions = launchOptions",
  );
  return contents.replace(/\n*$/, "\n") + SCENE_DELEGATE_SWIFT;
}

function addSceneManifest(infoPlist) {
  infoPlist.UIApplicationSceneManifest = {
    UIApplicationSupportsMultipleScenes: false,
    UISceneConfigurations: {
      UIWindowSceneSessionRoleApplication: [
        {
          UISceneConfigurationName: "Default Configuration",
          UISceneDelegateClassName: SCENE_DELEGATE_CLASS,
        },
      ],
    },
  };
  return infoPlist;
}

function withSceneSupport(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults = addSceneManifest(cfg.modResults);
    return cfg;
  });
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== "swift") {
      WarningAggregator.addWarningIOS("withSceneSupport", "AppDelegate isn't Swift; scene support not added.");
      return cfg;
    }
    cfg.modResults.contents = addSceneSupportToAppDelegate(cfg.modResults.contents, {
      withFirebase: hasPlugin(cfg, FIREBASE_PLUGINS),
    });
    return cfg;
  });
}

module.exports = withSceneSupport;
module.exports.addSceneSupportToAppDelegate = addSceneSupportToAppDelegate;
module.exports.addSceneManifest = addSceneManifest;
