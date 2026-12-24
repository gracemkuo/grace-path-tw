import os
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from unittest.mock import patch
from services import accounts as a


class Accounts(unittest.TestCase):
    def setUp(self):
        a.pending.clear()
        a.sessions.clear()
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        db = patch.object(a, 'DB', Path(tmp.name)/'test.sqlite')
        db.start()
        self.addCleanup(db.stop)
        env = patch.dict(os.environ, {f'GRACE_PATH_{p}_CLIENT_{k}':'demo'
                         for p in ['LINE','GOOGLE'] for k in ['ID','SECRET']})
        env.start()
        self.addCleanup(env.stop)
        self.data = dict(plans=dict(work=dict(items={},stage=1,reminder='2027-01-03',
                                             extra=['詢問窗口'])),current='work',flags={})

    def flow(self, provider):
        target, browser = a.start(provider,'http://127.0.0.1:18743/auth/'+provider+'/callback')
        query = parse_qs(urlsplit(target).query)
        self.assertEqual(query['code_challenge_method'],['S256'])
        self.assertNotIn('client_secret',query)
        return query['state'][0], browser

    def test_disabled(self):
        with patch.dict(os.environ,GRACE_PATH_LINE_CLIENT_SECRET=''):
            self.assertEqual(a.enabled(),['google'])
            with self.assertRaises(ValueError):
                self.flow('line')

    def test_state_binding_and_replay(self):
        state,browser = self.flow('google')
        with patch.object(a,'request_json',side_effect=[{'access_token':'fake'},{'sub':'sample'}]) as req:
            for provider,cookie in [('line',browser),('google','other')]:
                with self.assertRaises(ValueError):
                    a.finish(provider,state,cookie,'c')
            req.assert_not_called()
            sid = a.finish('google',state,browser,'c')
            self.assertIn(a.digest(sid),a.sessions)
            with self.assertRaises(ValueError):
                a.finish('google',state,browser,'c')

    def test_invalid_nonce(self):
        state,browser = self.flow('line')
        with patch.object(a,'request_json',side_effect=[{'id_token':'x'},{'sub':'sample','nonce':'bad','aud':'demo'}]):
            with self.assertRaises(ValueError):
                a.finish('line',state,browser,'c')
        self.assertFalse(a.sessions)

    def test_expiry(self):
        state,browser = self.flow('line')
        with patch.object(a.time,'time',return_value=10**12):
            with self.assertRaises(ValueError):
                a.finish('line',state,browser,'c')

    def test_isolation_conflict_delete(self):
        data = dict(rev='',data=self.data)
        result = a.progress('one','save',data)
        self.assertEqual(a.progress('one','load',{})['data'],self.data)
        self.assertIsNone(a.progress('two','load',{})['data'])
        self.assertEqual(a.progress('one','save',data)['error'],'conflict')
        self.assertEqual(a.progress('one','delete',data)['error'],'conflict')
        a.progress('one','delete',result)
        self.assertIsNone(a.progress('one','load',{})['data'])

    def test_county_benefit_progress_can_be_saved(self):
        plan = {**self.data['plans']['work'],'items':{a.guide['base'][0]:1}}
        data = dict(self.data,plans=dict(khcgbirth=plan),current='khcgbirth')
        self.assertEqual(data,a.validate(data))
        for key in ('khcgwin','missing','conditional'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                a.validate(dict(self.data,plans={key:plan},current=key))

    def test_reject_unrecognized_data(self):
        for key,value in [('stage',9),('reminder','" onfocus="'),('extra',['x'*501]),('photo','abc'),('items',{'bad':1})]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                a.validate(dict(self.data,plans=dict(work={**self.data['plans']['work'],key:value})))
        with self.assertRaises(ValueError):
            a.validate(dict(self.data,chat=['no']))
