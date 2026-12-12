# iOS: ajustes no `ios/Runner/Info.plist`

O `setup.sh` aplica o primeiro item sozinho quando roda em macOS. Confira os dois.

1. **HTTP para o servidor local** (obrigatório): dentro do `<dict>` principal,

   ```xml
   <key>NSAppTransportSecurity</key>
   <dict>
     <key>NSAllowsLocalNetworking</key>
     <true/>
   </dict>
   ```

2. **Login do Google** (só se for usar o Drive). Crie um Client ID do tipo *iOS* no Google Cloud
   (bundle id do app) e adicione:

   ```xml
   <key>GIDClientID</key>
   <string>SEU_CLIENT_ID_IOS.apps.googleusercontent.com</string>
   <key>CFBundleURLTypes</key>
   <array>
     <dict>
       <key>CFBundleURLSchemes</key>
       <array>
         <!-- o "client ID invertido": com.googleusercontent.apps.SEU_ID -->
         <string>com.googleusercontent.apps.SEU_ID</string>
       </array>
     </dict>
   </array>
   ```

Deployment target mínimo: iOS 14 (`ios/Podfile`: `platform :ios, '14.0'`).
