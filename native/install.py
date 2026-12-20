"""Install Jarvis native sources into the generated Capacitor project."""
from pathlib import Path
import shutil

root = Path("android/app")
src = root / "src/main"
java = src / "java/com/pronit/jarvis"
java.mkdir(parents=True, exist_ok=True)
for name in ("JarvisGmail.java", "GmailConsent.java", "JarvisVoice.java"):
    shutil.copy(Path("native/android") / name, java / name)
(java / "MainActivity.java").write_text("""package com.pronit.jarvis;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(JarvisGmail.class);
        registerPlugin(JarvisVoice.class);
        super.onCreate(state);
    }
}
""")
assets = src / "assets"
assets.mkdir(exist_ok=True)
shutil.copy("native/android/templates.json", assets / "jarvis-templates.json")
manifest = src / "AndroidManifest.xml"
text = manifest.read_text()
text = text.replace("</application>", '<activity android:name="com.pronit.jarvis.GmailConsent" android:exported="false" />\n    </application>')
manifest.write_text(text)
gradle = root / "build.gradle"
with gradle.open("a") as f:
    f.write("""
dependencies {
    implementation 'com.google.android.gms:play-services-auth:21.3.0'
    implementation 'androidx.work:work-runtime:2.9.1'
}
""")
