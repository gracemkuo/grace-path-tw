"""Quality check with the real local model. Run after changing prompts, topics or the model.

Only the topic choice is judged, that is the one free decision the model makes. Later steps are
constrained by code and covered by test_agent.py. All sentences are fictional.
"""
import json
from pathlib import Path
import sys
import time

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from services.agent import loop
from services.agent.model import LocalModel

# Guessing one of these wrongly means assuming who someone is.
IDENTITY = {"birth", "funeralnat", "injury", "indigpension", "vet", "foreign", "disabled", "farmer"}


def judge(case, topics):
    missing = [n for n in case["need"] if not set(n.split("|")) & set(topics)]
    allowed = {t for n in case["need"] for t in n.split("|")}
    return missing, sorted((set(topics) & IDENTITY) - allowed)


def ask(text, engine=None):
    calls = []

    def first_step_only(messages, schema):
        if calls:
            raise RuntimeError("topic step is done")
        calls.append(engine(messages, schema))
        return calls[0]
    result = loop.run({"text": text}, first_step_only if engine else None)
    if engine and not calls:
        raise SystemExit("Model did not answer: " + result.get("error", result["mode"]))
    return result.get("state", {}).get("topics", [])


def main():
    sys.stdout.reconfigure(encoding="utf8")
    cases = json.loads((HERE / "cases.json").read_text("utf8"))
    goal = json.loads((HERE / "goal.json").read_text("utf8"))
    engine = LocalModel()
    if not engine.available:
        raise SystemExit("找不到本機模型，無法測試。安裝方式見 README.md。")
    began, found, guessed, rules = time.time(), 0, 0, 0
    try:
        for case in cases:
            topics = ask(case["text"], engine)
            missing, wrong = judge(case, topics)
            rules += not judge(case, ask(case["text"]))[0]
            found += not missing
            guessed += bool(wrong)
            if missing or wrong:
                print("✗", case["text"], "\n   選了", topics, " 漏掉", missing, " 亂猜身分", wrong, flush=True)
    finally:
        engine.close()
    n = len(cases)
    print(f"\n找對需求 {found}/{n}（只用規則 {rules}/{n}）　亂猜身分 {guessed}/{n}　{time.time()-began:.0f} 秒")
    ok = found >= goal["found_at_least"] and guessed <= goal["guessed_at_most"]
    print("PASS" if ok else f"FAILED　門檻：找對至少 {goal['found_at_least']}，亂猜最多 {goal['guessed_at_most']}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
