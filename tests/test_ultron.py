import json
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from unittest.mock import patch

os.environ['ULTRON_TOKEN'] = 'test-token-with-at-least-24-characters'
import ultron.ultron as engine

class UltronApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), engine.API)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = 'http://127.0.0.1:%s' % cls.server.server_port
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join(timeout=2)
    def call(self, method, path, body=None, token='test-token-with-at-least-24-characters'):
        from urllib.request import Request, urlopen
        from urllib.error import HTTPError
        data=None if body is None else json.dumps(body).encode()
        req=Request(self.url+path,data=data,method=method,headers={'X-Jarvis-Token':token,'Content-Type':'application/json'})
        try:
            with urlopen(req,timeout=3) as response: return response.status,json.loads(response.read())
        except HTTPError as e: return e.code,json.loads(e.read())
    def test_status_requires_token(self):
        code,_=self.call('GET','/v1/status',token='wrong'); self.assertEqual(code,401)
        code,data=self.call('GET','/v1/status'); self.assertEqual(code,200); self.assertTrue(data['ok'])
    def test_chat_endpoint(self):
        with patch.object(engine,'ask',return_value='Hello Ronit'):
            code,data=self.call('POST','/v1/ask',{'text':'Say hello'})
        self.assertEqual(code,200); self.assertEqual(data['reply'],'Hello Ronit')
    def test_claude_provider_uses_anthropic_messages_api(self):
        with patch.object(engine,'PROVIDER','anthropic'), patch.object(engine,'MODEL','claude-sonnet-4-5'), \
             patch.dict(os.environ,{'ANTHROPIC_API_KEY':'test-key'}), \
             patch.object(engine,'post_json',return_value={'content':[{'type':'text','text':'Claude reply'}]}) as post:
            answer=engine.ask('Hello')
        self.assertEqual(answer,'Claude reply')
        args=post.call_args.args
        self.assertEqual(args[0],'https://api.anthropic.com/v1/messages')
        self.assertEqual(args[1]['model'],'claude-sonnet-4-5')
        self.assertEqual(args[2]['x-api-key'],'test-key')

    def test_provider_failover_uses_next_configured_provider(self):
        calls=[]
        def fake(provider,prompt):
            calls.append(provider)
            if provider=='anthropic': raise RuntimeError('quota exceeded')
            return 'OpenAI reply'
        with patch.object(engine,'PROVIDER','anthropic'), patch.object(engine,'PROVIDER_ORDER',['anthropic','openai','gemini','openrouter','local']), patch.object(engine,'call_provider',side_effect=fake):
            self.assertEqual(engine.ask('Hello'),'OpenAI reply')
        self.assertEqual(calls,['anthropic','openai'])

    def test_provider_failover_reports_all_provider_failures(self):
        with patch.object(engine,'PROVIDER','anthropic'), patch.object(engine,'PROVIDER_ORDER',['anthropic','openai']), patch.object(engine,'call_provider',side_effect=RuntimeError('quota')):
            with self.assertRaisesRegex(RuntimeError,'All configured AI providers failed'):
                engine.ask('Hello')

    def test_rejects_empty_prompt(self):
        code,_=self.call('POST','/v1/ask',{'text':' '}); self.assertEqual(code,400)
    def test_speech_to_text_calls_termux_api(self):
        with patch.object(engine,'android',return_value={'ok':True,'output':'hello jarvis','error':''}) as run:
            code,data=self.call('POST','/v1/listen',{})
        self.assertEqual(code,200); self.assertEqual(data['text'],'hello jarvis'); run.assert_called_once()
    def test_text_to_speech_calls_termux_api(self):
        with patch.object(engine,'android',return_value={'ok':True,'output':'','error':''}) as run:
            code,data=self.call('POST','/v1/speak',{'text':'Testing voice'})
        self.assertEqual(code,200); self.assertTrue(data['ok']); self.assertIn('termux-tts-speak',run.call_args.args[0])
    def test_reminder_validation(self):
        code,_=self.call('POST','/v1/remind',{'text':'test','delay_seconds':0}); self.assertEqual(code,400)
    def test_url_scheme_validation(self):
        code,_=self.call('POST','/v1/open',{'url':'file:///etc/passwd'}); self.assertEqual(code,400)

if __name__=='__main__': unittest.main()
