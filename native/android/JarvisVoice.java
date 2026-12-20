package com.pronit.jarvis;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name="JarvisVoice")
public class JarvisVoice extends Plugin {
    private TextToSpeech tts;
    private volatile boolean ready=false;
    private final Map<String,PluginCall> pending=new ConcurrentHashMap<>();
    @Override public void load() {
        tts=new TextToSpeech(getContext(),status->{
            if(status==TextToSpeech.SUCCESS && tts!=null) {
                int result=tts.setLanguage(Locale.UK);
                if(result<0) tts.setLanguage(Locale.getDefault());
                tts.setSpeechRate(.9f);tts.setPitch(.9f);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    public void onStart(String id){}
                    public void onDone(String id){finish(id,true);}
                    public void onError(String id){finish(id,false);}
                });
                ready=true;
            }
        });
    }
    private void finish(String id,boolean ok) {
        PluginCall call=pending.remove(id);
        if(call!=null){if(ok)call.resolve();else call.reject("Speech output failed.");}
    }
    @PluginMethod public void listen(PluginCall call) {
        Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"en-GB");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT,"Listening to Ronit");
        try {startActivityForResult(call,i,"heard");}
        catch(Exception e){call.reject("Speech recognition is unavailable.");}
    }
    @ActivityCallback private void heard(PluginCall call,ActivityResult result) {
        if(result.getResultCode()!=Activity.RESULT_OK || result.getData()==null){call.reject("Listening stopped.");return;}
        ArrayList<String> words=result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if(words==null || words.isEmpty()){call.reject("No speech recognized.");return;}
        JSObject out=new JSObject();out.put("text",words.get(0));call.resolve(out);
    }
    @PluginMethod public void speak(PluginCall call) {
        String text=call.getString("text","");
        if(!ready || text.isEmpty()){call.reject("British speech engine is not ready.");return;}
        String id=UUID.randomUUID().toString();pending.put(id,call);
        if(tts.speak(text.substring(0,Math.min(1800,text.length())),TextToSpeech.QUEUE_FLUSH,null,id)==TextToSpeech.ERROR)finish(id,false);
    }
    @PluginMethod public void stop(PluginCall call) {
        if(tts!=null)tts.stop();
        for(String id:new ArrayList<>(pending.keySet()))finish(id,true);
        call.resolve();
    }
    @Override protected void handleOnDestroy() {
        ready=false;if(tts!=null){tts.stop();tts.shutdown();}
        for(String id:new ArrayList<>(pending.keySet()))finish(id,false);
        super.handleOnDestroy();
    }
}
