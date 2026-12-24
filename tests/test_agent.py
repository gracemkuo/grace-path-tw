"""Read-only agent regression tests, independent of model files and wall time."""
import json
from pathlib import Path
from datetime import datetime, timedelta
from unittest import TestCase, addModuleCleanup, mock

from services.agent import loop as agent

NOW = datetime(2026,12,24,12,tzinfo=agent.TW)

READ = agent.read


def fixed(name):
    """Pin review dates so the weekly source check cannot break these tests."""
    data = READ(name)
    if name == "resources.js":
        for row in data:
            row["checked"] = "2026-12-24"
    elif name == "status.js":
        data["sources"] = {}
    return data


def setUpModule():
    patcher = mock.patch.object(agent, "read", fixed)
    patcher.start()
    addModuleCleanup(patcher.stop)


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
        elsewhere=ask("我住新北市",r["state"])["checklists"]
        self.assertNotIn("low",elsewhere)
        self.assertEqual(["lownat"],list(elsewhere))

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
            self.assertEqual(["rent","rentmgr"],r["ids"])

    def test_related_and_fallback_ids_exist(self):
        ids={x["id"] for x in agent.read("resources.js")}
        fallback=agent.read("fallback.js")
        used=set(agent.CHOICES)|set(agent.TAGS)|set(fallback)|set(fallback.values())
        used|={i for v in agent.RELATED.values() for i in v}
        self.assertEqual(set(),used-ids)
        self.assertLessEqual(set(agent.TAGS),set(agent.CHOICES))

    def test_specific_troubles_share_the_browser_rules(self):
        ids={x["id"] for x in agent.read("resources.js")}
        self.assertEqual(set(),{i for _,v in agent.read("topics.js") for i in v.split()}-ids)
        for text,first in [("工作時受傷","injury"),("老闆欠我三個月薪水","labor"),("兒子吸毒","drug"),
                           ("房東不還押金","legal"),("看病沒人載","fukang")]:
            self.assertEqual(first,ask("我住高雄，"+text)["ids"][0],text)
        r=ask("我住高雄，敬老卡怎麼辦")
        self.assertEqual("khcgcard",r["ids"][0])
        self.assertNotIn("seniorcard",r["ids"])
        r=ask("兒子吸毒")
        self.assertIn("drug",ask("我住高雄",r["state"])["ids"])

    def test_other_county_gets_national_programme(self):
        r=ask("我住高雄，生活費不夠，家裡有老人")
        self.assertIn("lownat",r["ids"])
        self.assertIn("eldernat",r["ids"])
        self.assertNotIn("low",r["ids"])

    def test_county_items_follow_the_named_county(self):
        r=ask("我住台中，家裡有老人")
        self.assertEqual("臺中市",r["state"]["facts"]["county"])
        self.assertTrue({"tccgold","tccgwin"}<=set(r["ids"]))
        scopes={x["scope"] for x in agent.read("resources.js") if x["id"] in r["ids"]}
        self.assertEqual({"全臺","臺中市"},scopes)
        self.assertNotIn("tccgbirth",r["ids"])
        self.assertIn("matsubirth",ask("我懷孕了，住在馬祖")["ids"])

    def test_care_funeral_food_and_aid_follow_the_county(self):
        for text, own in (("需要食物銀行","khcgfood"),("要買輪椅","khcgaidctr"),("媽媽住院請看護","khcgnurse"),("家人過世","khcgfuneral")):
            r=ask("我住高雄，"+text)
            self.assertIn(own,r["ids"][:4],text)
            self.assertFalse({"nursenat","funerallaw"}&set(r["ids"]),text)
        self.assertTrue({"elandask","nursenat"}<=set(ask("我住宜蘭，媽媽住院請看護")["ids"]))
        r=ask("我住臺北市，家人過世")
        self.assertIn("funerallow",r["ids"])
        self.assertNotIn("tpefood",r["ids"])
        self.assertIn("tpefood",ask("我住臺北市，需要食物銀行")["ids"])

    def test_other_county_is_asked_and_bare_hsinchu_is_not_guessed(self):
        r=ask("其他縣市",ask("我懷孕了")["state"])
        self.assertEqual("county",r["state"]["pending"])
        self.assertIn("hsinchubirth",ask("新竹縣",r["state"])["ids"])
        self.assertEqual("skip",ask("跳過",r["state"])["state"]["facts"]["county"])
        r=ask("我住新竹，懷孕了")
        self.assertNotIn("county",r["state"]["facts"])
        self.assertEqual("county",r["state"]["pending"])

    def test_household_county_wins_and_moving_to_taipei_clears_it(self):
        r=ask("我住新北，戶籍在高雄，懷孕了")
        self.assertIn("khcgbirth",r["ids"])
        self.assertNotIn("ntpcbirth",r["ids"])
        r=ask("我住臺北市",ask("我住高雄，懷孕了")["state"])
        self.assertNotIn("khcgbirth",r["ids"])

    def test_everyday_wording_and_district_centres(self):
        for text,rid in {"家裡被火燒了":"urgent","我想裝假牙":"dentnat","我是外配":"foreign",
                         "生小孩有什麼補助":"birth","我被詐騙了":"fraud","想戒酒":"alcohol","吃不下睡不著":"calm"}.items():
            r=ask(text+"，我住花蓮")
            self.assertIn(rid,r["ids"],text)
        rows={x["id"]:x for x in agent.read("resources.js")}
        centres=[i for i in ask("我住新北板橋，生活費不夠")["ids"] if "社福中心" in rows[i]["group"]]
        self.assertEqual(1,len(centres))
        self.assertIn("板橋",rows[centres[0]]["name"])
        self.assertFalse([i for i in ask("我住高雄，生活費不夠")["ids"] if "社福中心" in rows[i]["group"]])

    def test_new_rent_programme_replaces_expired_one(self):
        r=agent.run({"text":"房租太貴"},None,datetime(2027,1,5,tzinfo=agent.TW))
        self.assertEqual(["rent116","rentmgr"],r["ids"])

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

    def test_crisis_wording(self):
        cases = json.loads(Path(__file__).with_name("crisis_cases.json").read_text("utf8"))
        for kind, texts in cases.items():
            for text in texts:
                with self.subTest(text=text):
                    found = agent.crisis(text)
                    if kind == "none":
                        self.assertEqual([], found)
                        continue
                    self.assertIn(kind, found)
                    f = mock.Mock()
                    self.assertEqual("urgent", ask(text, model=f)["mode"])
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
