@echo off
set LOG=C:\dev\writeright\deploy-fix-cham-writing.log
echo === start %date% %time% > %LOG%
cd /d C:\dev >> %LOG% 2>&1 || goto :fail
if exist writeright-deploy3 rmdir /s /q writeright-deploy3
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy3 >> %LOG% 2>&1 || goto :fail
cd /d C:\dev\writeright-deploy3 || goto :fail
git apply --check C:\dev\writeright\fix-cham-writing-lean.patch >> %LOG% 2>&1 || goto :fail
git apply C:\dev\writeright\fix-cham-writing-lean.patch >> %LOG% 2>&1 || goto :fail
git add -A >> %LOG% 2>&1 || goto :fail
git commit -m "Thi thu Writing: cham ban gon (khong viet lai) de co band trong ~30-60s, them mock-rewrite lay bai viet lai sau" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sagqod" >> %LOG% 2>&1 || goto :fail
git push origin main >> %LOG% 2>&1 || goto :fail
git log --oneline -1 >> %LOG% 2>&1
echo === DONE >> %LOG%
exit /b 0
:fail
echo === FAIL >> %LOG%
exit /b 1
