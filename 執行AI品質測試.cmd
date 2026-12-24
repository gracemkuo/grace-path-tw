@echo off
cd /d "%~dp0"
python -B tests/eval/run_eval.py
pause
