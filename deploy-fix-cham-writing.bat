@echo off
echo === Deploy FIX CHAM WRITING THI THU (cham gon + mock-rewrite) - ban clone rieng ===
pause
cd /d C:\dev || goto :fail
if exist writeright-deploy3 rmdir /s /q writeright-deploy3
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy3 || goto :fail
cd /d C:\dev\writeright-deploy3 || goto :fail
git apply --check C:\dev\writeright\fix-cham-writing-lean.patch || goto :fail
git apply C:\dev\writeright\fix-cham-writing-lean.patch || goto :fail
git add -A || goto :fail
git commit -m "Thi thu Writing: cham ban gon (khong viet lai) de co band trong ~30-60s, them mock-rewrite lay bai viet lai sau" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_0179GiFoMRT11xBhc6sagqod" || goto :fail
git push origin main || goto :fail
echo.
echo === XONG: da push, Vercel dang tu deploy. Doi build xong roi vao bao cao bai thi bam "Cham lai" ===
git log --oneline -1
pause
exit /b 0
:fail
echo.
echo === LOI - dung lai, chua push gi ca. Chup man hinh nay gui Claude ===
pause
exit /b 1
