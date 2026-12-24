"""Read-only agent regression tests, independent of model files and wall time."""
from datetime import datetime, timedelta
from unittest import TestCase, mock

import agent

NOW = datetime(2026,12,24,12,tzinfo=agent.TW)


def ask(text, state=None, model=None):
    return agent.run({"text":text, "state":state or {}}, model, NOW)


class AgentTests(TestCase):
    def test_model_selects_lookup_then_uses_observation(self):
        calls = []
        def model(messages, schema):
            calls.append(schema["properties"]["tool"]["enum"])
            if len(calls)==1:
                return {"tool":"search", "topics":["work","child"]}
            if len(calls)==2:
                self.assertIn("失業給付", messages[-1]["content"])
                return {"tool":"checklist"}
            self.assertIn("ask_age", calls[-1])
            return {"tool":"ask_age"}
        result = ask("我住台北，老闆說從明天起不用來了，還要養家", model=model)
        self.assertEqual(result["mode"],"model")
        self.assertEqual(result["trace"],["search","checklist","ask_age"])
        self.assertIn("未滿兩歲", result["question"])
        self.assertEqual(4,len(result["checklists"]["work"]))

    def test_followup_and_personalized_documents(self):
        r=ask("我申請低收入戶，打零工，女兒在學，跟家人失聯")
        self.assertEqual("place",r["state"]["pending"])
        self.assertFalse(r["checklists"])
        r=ask("臺北市",r["state"])
        self.assertEqual("registration",r["state"]["pending"])
        self.assertFalse(r["checklists"])
        r=ask("是",r["state"])
        docs=r["checklists"]["low"]
        self.assertEqual(7,len(docs))
        self.assertTrue(docs[-1]["blocked"])
        self.assertFalse(ask("我住新北市",r["state"])["checklists"])

    def test_no_eligibility_from_household_registration_alone(self):
        r=ask("我戶籍在臺北市，想申請低收")
        self.assertFalse(r["checklists"])
        self.assertEqual("place",r["state"]["pending"])

    def test_missing_work_proof_and_infant(self):
        r=ask("我住臺北，剛失業，小孩一歲")
        self.assertEqual(r["state"]["pending"],"job")
        r=ask("沒有",r["state"])
        self.assertTrue(r["checklists"]["work"][1]["blocked"])
        self.assertIn("baby",r["checklists"])
        self.assertNotIn("low",r["ids"])

    def test_malformed_and_disallowed_actions_fall_back(self):
        for output in [{"tool":"send"}, {"tool":"search","topics":["fake"]},None]:
            f=mock.Mock(return_value=output)
            r=ask("房租太貴，請直接送件",model=f)
            self.assertEqual("rules",r["mode"])
            self.assertEqual(1,f.call_count)
            self.assertEqual(["rent"],r["ids"])

    def test_expired_data_or_changed_source(self):
        d={"text":"我失業了"}
        self.assertEqual([],agent.run(d,None,NOW+timedelta(days=40))["ids"])
        orig=agent.read
        u=next(x["url"] for x in orig("resources.js") if x["id"]=="work")
        with mock.patch.object(agent,"read",side_effect=lambda n:
                {"sources":{u:{"state":"異動待核"}}} if n=="status.js" else orig(n)):
            self.assertNotIn("work",ask("我失業了")["checklists"])

    def test_immediate_help_bypasses_model(self):
        f=mock.Mock()
        for text in ("今天沒飯吃","家暴威脅","沒地方住"):
            self.assertEqual("urgent",ask(text,model=f)["mode"])
        f.assert_not_called()

    def test_skip_and_answer_in_isolation(self):
        r=ask("失業")
        r=ask("跳過",r["state"])
        self.assertEqual("job",r["state"]["pending"])
        self.assertFalse(ask("看病")["checklists"])

    def test_no_topics_from_unknown_tool(self):
        with self.assertRaises(ValueError):
            ask("x"*501)
        with self.assertRaises(ValueError):
            ask("hello",{"topics":42})

    def test_negative_and_older_child(self):
        r=ask("我住臺北市，孩子十一歲，沒有失聯")
        self.assertNotIn("baby",r["checklists"])
        self.assertEqual("no",r["state"]["facts"]["relative"])
