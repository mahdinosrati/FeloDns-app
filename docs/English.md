# FeloDns for Windows

[Download FeloDns.exe](https://github.com/mahdinosrati/FeloDns-app/releases/latest/download/FeloDns.exe) · [Release notes and checksums](https://github.com/mahdinosrati/FeloDns-app/releases/latest) · [راهنمای فارسی](../README.md)

FeloDns registers your public IP with your Felo subscription and configures IPv4 DNS on a Windows network adapter. You can connect from the animated wave or the system tray.

![Connected dashboard with sample account and usage](images/Light.png)

## First connection

1. Download **FeloDns.exe** on 64-bit Windows with .NET Framework 4.8. The executable is portable and unsigned. Compare its SHA-256 with the release checksum before running it.
2. Launch the app. It needs administrator privileges to change and restore DNS. Select **EN** in the top bar.
3. Click the wave or open Settings. Enter your subscription link or token and your **registration secret**. Keep the panel administrator password out of the app.
4. Choose your active network adapter and click **Connect and register IP**. The app saves the previous DNS settings, configures the adapter and checks the primary resolver. If the initial check fails it attempts to restore the previous settings.

```powershell
Get-FileHash .\FeloDns.exe -Algorithm SHA256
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
- If Windows or the app stops unexpectedly, reopen FeloDns and choose **Restore DNS**. Reconnect the original adapter if necessary.

## Updates

The default public repository is `mahdinosrati/FeloDns-app`. Older clients can enter it under History and select **Save & check**. Use only a trusted repository. Clear the field and save to disable downloads.

The app checks GitHub Releases on startup and every 12 hours. It verifies the asset size and SHA-256 digest and saves the file under `%LOCALAPPDATA%\FeloDns\Updates`. Close the running version before launching the new file manually.

## Build from source

On 64-bit Windows with .NET Framework 4.8, run the following in PowerShell from the repository root.

```powershell
.\build.ps1
```

The build calls the .NET Framework C# compiler, embeds the WPF interface and Vazir fonts, and produces `FeloDns.exe`. The [SIL Open Font License](../OFL.txt) applies to the bundled fonts.
