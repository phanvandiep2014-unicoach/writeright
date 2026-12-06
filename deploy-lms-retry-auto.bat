@echo off
set LOG=C:\dev\writeright\deploy-lms-retry.log
echo === start %date% %time% > %LOG%
cd /d C:\dev\unicoach-bms-deploy6 || goto :fail
git pull --rebase origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -4 >> %LOG% 2>&1
git push origin main >> %LOG% 2>&1 || goto :fail
echo === DONE >> %LOG%
exit /b 0
:fail
git status >> %LOG% 2>&1
echo === FAIL >> %LOG%
exit /b 1
