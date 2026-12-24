@echo off
cd /d "%~dp0"
node --test tests/app.test.cjs
if errorlevel 1 goto fail
python -B -m unittest discover -s tests -v
if errorlevel 1 goto fail
echo PASS
pause
exit /b 0
:fail
echo FAILED
pause
exit /b 1
