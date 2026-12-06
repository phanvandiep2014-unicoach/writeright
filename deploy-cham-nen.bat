@echo off
echo === Deploy CHAM NEN (hang doi) - ban clone rieng, KHONG dung den thu muc dang lam viec ===
echo LUU Y: phai chay sql\grading-jobs.sql trong Supabase TRUOC (neu chua).
pause
cd /d C:\dev || goto :fail
if exist writeright-deploy2 rmdir /s /q writeright-deploy2
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy2 || goto :fail
cd /d C:\dev\writeright-deploy2 || goto :fail
git apply --check C:\dev\writeright\cham-nen-queue.patch || goto :fail
git apply C:\dev\writeright\cham-nen-queue.patch || goto :fail
git add -A || goto :fail
git commit -m "Cham bai nen: hang doi grading_jobs, xep hang nhieu bai, ket qua o dashboard" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01Bgg83arG8tLDC1qFjbcjBv" || goto :fail
git push origin main || goto :fail
echo.
echo === XONG: da push, Vercel dang tu deploy ===
git log --oneline -1
pause
exit /b 0
:fail
echo.
echo === LOI - dung lai, chua push gi ca. Chup man hinh nay gui Claude ===
pause
exit /b 1
