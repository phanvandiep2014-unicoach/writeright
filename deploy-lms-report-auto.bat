@echo off
set LOG=C:\dev\writeright\deploy-lms-report.log
echo === start %date% %time% > %LOG%
cd /d C:\dev >> %LOG% 2>&1 || goto :fail
echo --- WRITERIGHT >> %LOG%
if exist writeright-deploy6 rmdir /s /q writeright-deploy6
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy6 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\writeright-deploy6 || goto :fail
git apply --check C:\dev\writeright\lms-report-full.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\writeright\lms-report-full.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Thi thu Writing: prompt gon hon (bo language_insights, 4-8 loi), luu ban cham day du /lms-report/<id>, mock-rewrite bo sung phan tich ngon ngu + bai viet lai" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sAgqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo --- LMS >> %LOG%
cd /d C:\dev || goto :fail
if exist unicoach-bms-deploy6 rmdir /s /q unicoach-bms-deploy6
git clone -q https://github.com/phanvandiep2014-unicoach/Unicoach-bms.git unicoach-bms-deploy6 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\unicoach-bms-deploy6 || goto :fail
git apply --check C:\dev\unicoach-bms\lms-report-full-va-phieu-in.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\unicoach-bms\lms-report-full-va-phieu-in.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Phieu diem thi thu: nut In phieu ket qua A4 (tra diem tai cho, coaching 1-1, QR), link ban cham Writing day du tren WriteRight" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sAgqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo === DONE >> %LOG%
exit /b 0
:fail
echo === FAIL >> %LOG%
exit /b 1
