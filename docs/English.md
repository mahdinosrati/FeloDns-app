<div align="center">

<img src="../web/logo.png" width="80" alt="FeloDns">

# FeloDns · Windows 3.2.1 · Android 3.2.0

**Stable release for Windows and Android**

[Windows setup · EXE](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/FeloDns-3.2.1-Setup-x64.exe) · [Windows x64 · MSI](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/FeloDns-3.2.1-x64.msi)　|　[Download Android ARM64 APK](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.0/FeloDns-3.2.0-arm64.apk)

[راهنمای فارسی](../README.md) · [Android SHA-256](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.0/SHA256SUMS.txt) · [Windows SHA-256](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/SHA256SUMS.txt) · [Release notes](https://github.com/mahdinosrati/FeloDns-app/releases/tag/v3.2.1) · [Website](https://felodns.ir) · [Telegram](https://t.me/felodns)

</div>

FeloDns registers your public IP with your subscription panel and configures DNS. Select Everyday, Smart or Gaming below the power button. Everyday prefers the primary resolver. Smart and Gaming may select the public backup 1.1.1.1. Open the ping card to inspect DNS latency, jitter and resolver health. The initial defaults are Persian and dark mode. Select **EN** in the header to switch languages.

Version 3.2.0 adds QR image sign-in, a home-screen widget for Android, startup at Windows sign-in, Dastkhat typography, offline IPv4 flags and adjustable accent colors.

[Profile and startup guide](../CLIENT-3.2.md#english) · [Profiles](images/Windows-Dark-profiles.png) · [Network health](images/Android-Light-network.png)

## Windows x64

Version 3.2.1 adds a bilingual [EXE installer](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/FeloDns-3.2.1-Setup-x64.exe) for setup, upgrades and repair. Choose either EXE or MSI. Both create desktop and Start menu shortcuts.

![Windows installer](images/Setup-EN.png)

1. Disconnect and quit any previous version, including the tray app. Download the [Windows installer](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/FeloDns-3.2.1-x64.msi). You need WebView2 and .NET Framework 4.8 or later. Neither Windows installer has an Authenticode signature and Windows may show a warning. Compare the output of the following command with [SHA256SUMS.txt](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.1/SHA256SUMS.txt).

   ```powershell
   Get-FileHash .\FeloDns-3.2.1-Setup-x64.exe -Algorithm SHA256
   ```

2. Run the selected installer and approve installation of the FeloDnsResolver service. Installation and upgrades require administrator privileges. Normal launches, connections and disconnections use your standard account.
3. Launch FeloDns from Start. The app selects the network adapter automatically. To choose another adapter, disconnect and open Settings.
4. Use the minus button to hide the window in the system tray. The tray menu offers quick connection, disconnection and exit. Disconnecting or quitting restores your previous IPv4 DNS settings.

The MSI upgrades installed versions 2.1, 3.0, 3.1.x and 3.2.0. Portable 2.0 users should close the old app and install the MSI manually. FeloDns-Setup.msi is a byte-for-byte copy of the versioned installer for older updaters.

## Android ARM64

1. Download the [signed APK](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.2.0/FeloDns-3.2.0-arm64.apk) on Android 8 or later with an ARM64 processor. To upgrade from the official 3.0 or 3.1.x APK, install over the existing app.
2. Review the privacy notice and, if you agree, approve the Android VPN prompt. The panel receives your login details for IP registration. Domain names are sent over unencrypted DNS to the primary or fallback resolver. Only DNS traffic uses the local VPN interface. Another VPN, Android Private DNS or a browser-specific secure DNS provider may interfere.
3. If switching between Wi-Fi and cellular interrupts your session, reopen the app and reconnect. Background restrictions may delay periodic IP registration.

**Android installation note** The APK signature was verified. Physical device testing is pending. We have not confirmed whether the Play Protect warning reported for 3.1.x persists. If a security warning appears, stop installation and share the warning with support.

Android signing certificate SHA-256

```text
74122e94cfcbd6d68d9d4a85fbaca58af30bc8858c4694ced109a0848efc2036
```

## Connect and manage your account

- Press the power button and enter your subscription link or token and **subscriber registration secret**. Never enter an administrator password. Choose **Sign in and connect**. Press power again to disconnect.
- While connected, the active app refreshes registration every three minutes and checks for network changes. Automatic reconnection, notifications and connection on launch are available in Settings.
- The live chart measures DNS query response time. History shows seven days of local connection duration and average latency. The subscription card shows remaining data and expiry, with a countdown during the last day.
- Use the copy icons for IP and DNS. Select the sun or moon to switch themes, or choose System in Settings.
- Login details are encrypted on your device. Signing out clears saved credentials and local history. If an address is already assigned to another subscriber, contact support. For Windows service errors, check FeloDnsResolver and repair the MSI installation.

## Screenshots

The following captures use sample data. Android layouts were previewed at a mobile viewport size.

| Windows dark | Windows light |
| --- | --- |
| ![Windows dark](images/Windows-Dark.png) | ![Windows light](images/Windows-Light.png) |

| Android dark | Android light |
| --- | --- |
| <img src="images/Android-Dark.png" width="320" alt="Android dark"> | <img src="images/Android-Light.png" width="320" alt="Android light"> |

## Build your own edition

[**Open FeloDns Studio**](https://mahdinosrati.github.io/FeloDns-app/) · [Fork the repository](https://github.com/mahdinosrati/FeloDns-app/fork) · [API and sample server](../STUDIO.md#rest)

Build Windows and Android clients for your own DNS service. Studio previews your name, icon, color, initial language and theme. You supply the compatible backend and resolvers.

1. Fork only `main` and enable **Actions** in your fork.
2. Set a unique app ID, HTTPS panel base URL, HyperDNS or REST, two resolver IPv4 addresses and your website. Telegram is optional.
3. Enter your fork URL. For older forks, use **Sync fork → Update branch** first. Create a short-lived [fine-grained token](https://github.com/settings/personal-access-tokens/new?name=FeloDns%20Studio&actions=write). Under **Only select repositories**, select just your fork and grant **Actions → Read and write**. Paste it only in Studio’s dedicated token field.
4. Click **Build Windows + Android**. Studio sends your profile for this run only. No file edits or commits are required. Keep the tab open for download links or reopen **Actions → Build v3** in your fork later.

Sign in to GitHub to download both ZIPs. Extract the EXE or MSI from **Windows-x64** and [sign the APK](../STUDIO.md#android-signing) from **Android-ARM64-unsigned** before installing.

To test without a server, click **Try example** and replace the example repository with your fork. Sample addresses are placeholders.

Only enter public settings. Keep passwords, subscriber tokens, private admin paths and signing keys out of the file. Download the JSON and import it later to edit your settings.

[![Studio preview](images/Studio.png)](https://mahdinosrati.github.io/FeloDns-app/)
