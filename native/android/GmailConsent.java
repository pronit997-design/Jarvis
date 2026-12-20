package com.pronit.jarvis;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import com.google.android.gms.auth.api.identity.Identity;

public class GmailConsent extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if(state!=null)return;
        Identity.getAuthorizationClient(this).authorize(JarvisGmail.request())
          .addOnSuccessListener(result->{
            if(result.hasResolution()) {
                try {startIntentSenderForResult(result.getPendingIntent().getIntentSender(),42,null,0,0,0);}
                catch(Exception e){finishWith(false);}
            } else finishWith(result.getAccessToken()!=null);
          }).addOnFailureListener(e->finishWith(false));
    }
    void finishWith(boolean ok){setResult(ok?RESULT_OK:RESULT_CANCELED);finish();}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==42 && result==RESULT_OK && data!=null){
            try {
                finishWith(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data).getAccessToken()!=null);
            } catch(Exception e){finishWith(false);}
        } else finishWith(false);
    }
}
