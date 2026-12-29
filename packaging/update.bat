@echo off
setlocal EnableExtensions
chcp 65001 >nul
title BS Draft Helper Update

set "HERE=%~dp0"
set "PAYLOAD=%HERE%payload"
set "APP_DIR="

if exist "%HERE%BS Draft Helper.exe" if exist "%HERE%runtime\pythonw.exe" set "APP_DIR=%HERE%"
if not defined APP_DIR if exist "%HERE%..\BS Draft Helper.exe" if exist "%HERE%..\runtime\pythonw.exe" (
    for %%I in ("%HERE%..") do set "APP_DIR=%%~fI"
)

if not defined APP_DIR (
    echo.
    echo Папка BS Draft Helper не найдена рядом с update.bat.
    echo Укажите папку, в которой лежат BS Draft Helper.exe и runtime.
    echo Можно перетащить папку в это окно и нажать Enter.
    echo.
    set /p "APP_DIR=Путь к папке программы: "
)

if not defined APP_DIR goto :bad_dir
set "APP_DIR=%APP_DIR:"=%"
for %%I in ("%APP_DIR%") do set "APP_DIR=%%~fI"
if not exist "%APP_DIR%\BS Draft Helper.exe" goto :bad_dir
if not exist "%APP_DIR%\runtime\pythonw.exe" goto :bad_dir
if not exist "%PAYLOAD%\BS Draft Helper.exe" goto :bad_payload
if not exist "%PAYLOAD%\program\launcher.py" goto :bad_payload

echo.
echo Обновление BS Draft Helper
echo Папка программы: "%APP_DIR%"
echo.
echo Закройте BS Draft Helper перед продолжением.
echo Файлы data\config.json и data\vision_config.json не изменяются.
echo.
choice /C YN /N /M "Продолжить? [Y/N]: "
if errorlevel 2 exit /b 0

xcopy "%PAYLOAD%\*" "%APP_DIR%\" /E /I /Y /Q /R >nul
if errorlevel 1 goto :copy_failed

echo.
echo Готово. Код программы обновлён, настройки и токен сохранены.
echo Папку с update.bat и payload после обновления можно удалить.
echo.
choice /C YN /N /M "Запустить BS Draft Helper сейчас? [Y/N]: "
if errorlevel 2 exit /b 0
start "" "%APP_DIR%\BS Draft Helper.exe"
exit /b 0

:bad_dir
echo.
echo Ошибка: не найдены BS Draft Helper.exe и runtime\pythonw.exe.
echo Укажите корневую папку портативной версии BS Draft Helper.
echo.
pause
exit /b 1

:bad_payload
echo.
echo Ошибка: архив обновления распакован не полностью (нет папки payload).
echo Полностью распакуйте архив и повторите запуск update.bat.
echo.
pause
exit /b 1

:copy_failed
echo.
echo Ошибка при копировании файлов.
echo Закройте BS Draft Helper и повторите запуск update.bat.
echo.
pause
exit /b 1
