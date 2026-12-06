@echo off
echo === Deploy fix cham bai (stream) - ban clone rieng, KHONG dung den thu muc dang lam viec ===
cd /d C:\dev || goto :fail
if exist writeright-deploy rmdir /s /q writeright-deploy
git clone https://github.com/phanvandiep2014-unicoach/writeright.git writeright-deploy || goto :fail
cd /d C:\dev\writeright-deploy || goto :fail
git apply --check C:\dev\writeright\fix-cham-bai-streaming.patch || goto :fail
git apply C:\dev\writeright\fix-cham-bai-streaming.patch || goto :fail
git add app/api/evaluate/route.ts app/evaluate/page.tsx || goto :fail
git commit -m "Fix cham bai kem anh: stream tu Anthropic + giu ket noi, loi luon tra JSON" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01Bgg83arG8tLDC1qFjbcjBv" || goto :fail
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
