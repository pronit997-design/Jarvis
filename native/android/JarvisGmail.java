package com.pronit.jarvis;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.activity.result.ActivityResult;
import androidx.work.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;
import org.json.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name="JarvisGmail")
public class JarvisGmail extends Plugin {
    static final String READ="https://www.googleapis.com/auth/gmail.readonly";
    static final String SEND="https://www.googleapis.com/auth/gmail.send";
    static final String BASE="https://gmail.googleapis.com/gmail/v1/users/me/";
    static final String WORK="jarvis-gmail-monitor";
    static AuthorizationRequest request() {
        return AuthorizationRequest.builder().setRequestedScopes(Arrays.asList(new Scope(READ),new Scope(SEND))).build();
    }
    @PluginMethod public void connect(PluginCall call) {
        startActivityForResult(call,new Intent(getContext(),GmailConsent.class),"connected");
    }
    @ActivityCallback private void connected(PluginCall call, ActivityResult result) {
        if(result.getResultCode()==Activity.RESULT_OK) {
            JSObject out=new JSObject(); out.put("ok",true); call.resolve(out);
        } else call.reject("Google authorization was cancelled or failed.");
    }
    @PluginMethod public void templates(PluginCall call) {
        try(java.io.InputStream in=getContext().getAssets().open("jarvis-templates.json")) {
            java.util.Scanner scanner=new java.util.Scanner(in,"UTF-8").useDelimiter("\\A");
            JSObject out=new JSObject();out.put("items",new JSONObject(scanner.next()));call.resolve(out);
        } catch(Exception e){call.reject("Template library unavailable.");}
    }
    @PluginMethod public void status(PluginCall call) {
        SharedPreferences p=getContext().getSharedPreferences(WORK,0);
        JSObject out=new JSObject(); out.put("enabled",p.getBoolean("enabled",false));
        out.put("last",p.getString("last","Not checked")); call.resolve(out);
    }
    @PluginMethod public void configure(PluginCall call) {
        String senders=call.getString("senders","");
        boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));
        if(enabled && senders.trim().isEmpty()) {call.reject("Enter trusted recruiter email addresses first.");return;}
        for(String s:senders.split(",")) if(!s.trim().isEmpty() && !s.trim().matches("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")) {call.reject("Invalid email address.");return;}
        SharedPreferences p=getContext().getSharedPreferences(WORK,0);
        String template=call.getString("template","hr-general");
        if(!Arrays.asList("hr-general","hr-follow-up","mini-ronit").contains(template)){call.reject("Choose a routine acknowledgment template.");return;}
        p.edit().putString("template",template).putString("senders",senders.toLowerCase(Locale.ROOT)).putBoolean("enabled",enabled)
          .putLong("start",System.currentTimeMillis()/1000).apply();
        WorkManager wm=WorkManager.getInstance(getContext());
        if(enabled) {
            Constraints c=new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
            wm.enqueueUniquePeriodicWork(WORK,ExistingPeriodicWorkPolicy.UPDATE,
              new PeriodicWorkRequest.Builder(MailWorker.class,15,TimeUnit.MINUTES).setConstraints(c).build());
        } else wm.cancelUniqueWork(WORK);
        JSObject out=new JSObject();out.put("ok",true);call.resolve(out);
    }
    @PluginMethod public void check(PluginCall call) {
        new Thread(()->{try {
            String summary=scan(getContext(),false);
            JSObject out=new JSObject();out.put("summary",summary);call.resolve(out);
        } catch(Exception e){call.reject("Gmail check failed. Connect Google again.");}}).start();
    }
    static JSONObject api(String token,String path,JSONObject body) throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(BASE+path).openConnection();
        c.setConnectTimeout(15000);c.setReadTimeout(20000);
        c.setRequestProperty("Authorization","Bearer "+token);
        if(body!=null) {
            c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
            try(OutputStream os=c.getOutputStream()){os.write(body.toString().getBytes(StandardCharsets.UTF_8));}
        }
        try {
            if(c.getResponseCode()<200 || c.getResponseCode()>=300) throw new IOException("Gmail HTTP "+c.getResponseCode());
            try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
                StringBuilder s=new StringBuilder();String line;while((line=r.readLine())!=null)s.append(line);
                return new JSONObject(s.toString());
            }
        } finally {c.disconnect();}
    }
    static synchronized String scan(android.content.Context ctx,boolean auto) throws Exception {
        String token=Tasks.await(Identity.getAuthorizationClient(ctx).authorize(request()),30,TimeUnit.SECONDS).getAccessToken();
        if(token==null) throw new IOException("Authorization required");
        SharedPreferences p=ctx.getSharedPreferences(WORK,0);
        boolean send=auto && p.getBoolean("enabled",false);
        long start=p.getLong("start",System.currentTimeMillis()/1000);
        Set<String> allowed=new HashSet<>();
        for(String s:p.getString("senders","").split(",")) allowed.add(s.trim());
        String query=URLEncoder.encode(send?"in:inbox after:"+start:"in:inbox is:unread","UTF-8");
        JSONObject list=api(token,"messages?maxResults=100&q="+query,null);
        JSONArray arr=list.optJSONArray("messages"); int count=arr==null?0:arr.length(),sent=0;
        if(send && arr!=null) for(int i=0;i<count;i++) {
            String id=arr.getJSONObject(i).getString("id");
            if(p.contains("seen:"+id))continue;
            JSONObject m=api(token,"messages/"+id+"?format=full",null);
            JSONArray hs=m.getJSONObject("payload").optJSONArray("headers");
            Map<String,String> h=new HashMap<>();
            if(hs!=null)for(int j=0;j<hs.length();j++)h.put(hs.getJSONObject(j).getString("name").toLowerCase(Locale.ROOT),hs.getJSONObject(j).getString("value"));
            String from=h.getOrDefault("from","").toLowerCase(Locale.ROOT).trim();
            if(from.contains("<") && from.contains(">"))from=from.substring(from.lastIndexOf('<')+1,from.lastIndexOf('>')).trim();
            String subject=h.getOrDefault("subject","").replace("\r","").replace("\n"," ");
            String lower=subject.toLowerCase(Locale.ROOT);
            if(!allowed.contains(from) || from.contains("noreply") || from.contains("no-reply") ||
              h.containsKey("list-id") || !"no".equalsIgnoreCase(h.getOrDefault("auto-submitted","no")) ||
              h.containsKey("precedence") || lower.matches(".*(offer|interview|salary|compensation|document|assessment|withdraw|reject|schedule|confirm).*") ||
              !lower.matches(".*(recruiter|opportunity|reaching out|referral|follow.up).*")) continue;
            String body;
            try(java.util.Scanner scanner=new java.util.Scanner(ctx.getAssets().open("jarvis-templates.json"),"UTF-8").useDelimiter("\\A")) {
                body=new JSONObject(scanner.next()).getString(p.getString("template","hr-general")).replace("\n","\r\n");
            }
            String mime="To: "+from+"\r\nSubject: Re: "+subject.replaceFirst("(?i)^re:\\s*","")+
              "\r\nAuto-Submitted: auto-replied\r\n"+
              (h.containsKey("message-id")?"In-Reply-To: "+h.get("message-id")+"\r\nReferences: "+h.get("message-id")+"\r\n":"")+
              "Content-Type: text/plain; charset=UTF-8\r\n\r\n"+body;
            JSONObject payload=new JSONObject();
            payload.put("raw",android.util.Base64.encodeToString(mime.getBytes(StandardCharsets.UTF_8),android.util.Base64.URL_SAFE|android.util.Base64.NO_WRAP|android.util.Base64.NO_PADDING));
            payload.put("threadId",m.getString("threadId"));
            // Reserve before sending to avoid duplicate messages after a network failure.
            p.edit().putString("seen:"+id,"pending").commit();
            api(token,"messages/send",payload);
            p.edit().putString("seen:"+id,"sent").commit();sent++;
        }
        String summary=count+" inbox messages found; "+sent+" replies sent.";
        p.edit().putString("last",new Date().toString()+" · "+summary).apply();
        return summary;
    }
    public static class MailWorker extends Worker {
        public MailWorker(android.content.Context c,WorkerParameters p){super(c,p);}
        @Override public Result doWork(){
            if(!getApplicationContext().getSharedPreferences(WORK,0).getBoolean("enabled",false))return Result.success();
            try{scan(getApplicationContext(),true);return Result.success();}
            catch(Exception e){getApplicationContext().getSharedPreferences(WORK,0).edit().putString("last","Check failed; verify Google authorization and network.").apply();return Result.failure();}
        }
    }
}
