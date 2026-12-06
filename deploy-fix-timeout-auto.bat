@echo off
set LOG=C:\dev\writeright\deploy-fix-timeout.log
echo === start %date% %time% > %LOG%
cd /d C:\dev >> %LOG% 2>&1 || goto :fail
echo --- WRITERIGHT >> %LOG%
if exist writeright-deploy5 rmdir /s /q writeright-deploy5
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy5 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\writeright-deploy5 || goto :fail
git apply --check C:\dev\writeright\fix-cham-writing-timeout.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\writeright\fix-cham-writing-timeout.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Cham thi thu: mock-grade maxDuration 300s, ngan sach thu lai 280s (prompt lap luan truoc sinh dau ra dai)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sAgqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo --- LMS >> %LOG%
cd /d C:\dev || goto :fail
if exist unicoach-bms-deploy5 rmdir /s /q unicoach-bms-deploy5
git clone https://github.com/phanvandiep2014-unicoach/Unicoach-bms.git unicoach-bms-deploy5 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\unicoach-bms-deploy5 || goto :fail
git apply --check C:\dev\unicoach-bms\fix-cham-writing-timeout.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\unicoach-bms\fix-cham-writing-timeout.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Writing thi thu: cho WriteRight cham toi 290s (truoc 130s, bai dai bi qua han)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sAgqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo === DONE >> %LOG%
exit /b 0
:fail
echo === FAIL >> %LOG%
exit /b 1
