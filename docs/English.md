# FeloDns 2.1.0 for Windows

[Download FeloDns-Setup.msi](https://github.com/mahdinosrati/FeloDns-app/releases/latest/download/FeloDns-Setup.msi) · [Release notes and checksums](https://github.com/mahdinosrati/FeloDns-app/releases/latest) · [راهنمای فارسی](../README.md)

FeloDns registers your public IP with your Felo subscription and configures IPv4 DNS on a Windows network adapter. You can connect from the animated wave or the system tray.

![Connected dashboard with sample account and usage](images/Light.png)

## Installation and first connection

**Upgrading from 2.0.0?** Disconnect and exit the portable app, including its tray icon. Its updater only looks for an EXE. Download and install the [2.1.0 MSI](https://github.com/mahdinosrati/FeloDns-app/releases/download/v2.1.0/FeloDns-Setup.msi) manually once, then use the new Start menu shortcut.

1. Download **FeloDns-Setup.msi** for 64-bit Windows with .NET Framework 4.8 or later. The installer is unsigned and SmartScreen may show a warning. Compare the SHA-256 below with [SHA256SUMS.txt](https://github.com/mahdinosrati/FeloDns-app/releases/download/v2.1.0/SHA256SUMS.txt) before installation.
2. Run the MSI and approve the administrator prompt. It installs the desktop client and the **FeloDnsResolver** Windows service. Open **FeloDns** from Start and select **EN**. Launching the installed client, connecting and disconnecting use standard user privileges.
3. Click the wave or open Settings. Enter your subscription link or token and your **registration secret**. Keep the panel administrator password out of the app.
4. Choose your active network adapter and click **Connect and register IP**. The app saves the previous DNS settings, configures the adapter and checks the primary resolver. If the initial check fails it attempts to restore the previous settings.

```powershell
Get-FileHash .\FeloDns-Setup.msi -Algorithm SHA256
```

## Day-to-day controls

| Control | Action |
| --- | --- |
| Wave or connection button | Connect with saved credentials or disconnect and restore DNS |
| Minimize | Keep running in the system tray. Double-click to reopen, or right-click for quick actions |
| Close or Exit | Restore the previous DNS configuration and quit |
| IP or DNS address | Copy the address |
| DNS test | Query the primary resolver directly for the A record of example.com on UDP port 53 |
| History | Review seven days of local connection time and average successful ping responses |
| Settings | Select dark, light or system theme. Disconnect before forgetting the saved login |

The wave is gray when disconnected, purple during connection or recovery, blue when connected, orange when ping is high or missing, and red on error. The ping chart uses green below 100 ms, yellow from 100 to under 160 ms, and red from 160 ms. A missing ICMP reply can occur while DNS still works.

![Dark theme with Persian interface](images/Dark.png)

Screenshots show sample data. The client refreshes IP registration every three minutes, watches for Ethernet and Wi-Fi route changes, and retries every 15 seconds while waiting for connectivity. Windows notification settings determine whether alerts appear.

## Network and privacy

- The selected IPv4 adapter uses **37.221.93.182** and **1.1.1.1**. The secondary resolver may also receive queries. VPNs and browsers with independent DNS settings can use a different resolver.
- The subscription service receives the registration secret and public IP. Windows DPAPI protects saved credentials for the current Windows user. Forgetting the login leaves local usage statistics and server-side IP registration intact.
- The service attempts to restore the previous settings if the app exits unexpectedly or the service restarts. Reconnect the original adapter if needed.

## Updates

The default public repository is `mahdinosrati/FeloDns-app`. To check manually, open History and select **Save & check**. Use only a trusted repository. Clear the field and save to disable downloads.

The app checks GitHub Releases on startup and every 12 hours. It verifies the asset size and SHA-256 digest and saves the file under `%LOCALAPPDATA%\FeloDns\Updates`. Close the running version before launching the new file manually.

To uninstall, disconnect and exit, then remove FeloDns from Windows Settings → Apps. Upgrading or removing the service requires administrator approval.

## Build from source

On 64-bit Windows with .NET Framework 4.8, run the following in PowerShell 7 from the repository root.

```powershell
.\package.ps1
```

The packaging script compiles the client and service with the .NET Framework compiler, verifies the pinned WiX 3.14.1 package from NuGet and creates `FeloDns-Setup.msi`. Install the MSI to test both components together. The [SIL Open Font License](../OFL.txt) applies to the bundled fonts.
