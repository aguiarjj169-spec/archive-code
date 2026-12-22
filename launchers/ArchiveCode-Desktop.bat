@echo off
setlocal
set "ARCHIVE_INSTALL_ROOT=%~dp0.."
for %%I in ("%ARCHIVE_INSTALL_ROOT%") do set "ARCHIVE_INSTALL_ROOT=%%~fI"
start "" "%ARCHIVE_INSTALL_ROOT%\electron\ArchiveCode.exe"
