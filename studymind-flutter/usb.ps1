param([string]$Serial='6fc2b50',[switch]$CheckOnly)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!$env:ANDROID_HOME){$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"}
$env:Path="$HOME\Downloads\flutter_windows_3.50.3-stable\flutter\bin;$env:ANDROID_HOME\platform-tools;$env:JAVA_HOME\bin;$env:Path"
$health=Invoke-RestMethod 'http://127.0.0.1:8000/health' -TimeoutSec 5
if ($health.data.status -ne 'healthy'){throw 'Start the StudyMind backend first.'}
adb.exe -s $Serial reverse tcp:8000 tcp:8000
if ($LASTEXITCODE){throw 'USB forwarding failed. Check USB debugging authorization.'}
adb.exe -s $Serial reverse --list
if(!$CheckOnly){flutter.bat run -d $Serial}

