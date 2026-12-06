@echo off
set LOG=C:\dev\writeright\deploy-fix-json.log
echo === start %date% %time% > %LOG%
cd /d C:\dev >> %LOG% 2>&1 || goto :fail
if exist writeright-deploy4 rmdir /s /q writeright-deploy4
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy4 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\writeright-deploy4 || goto :fail
git apply --check C:\dev\writeright\fix-cham-writing-json.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\writeright\fix-cham-writing-json.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Cham thi thu: nang tran token len 12000 va doc JSON chiu loi, log stop_reason khi AI tra sai dinh dang" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sAgqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo === DONE >> %LOG%
exit /b 0
:fail
echo === FAIL >> %LOG%
exit /b 1
