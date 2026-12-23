# 打包薪水计算机的 release APK。
#
# 跟 budget planner 一样：Windows 的 C++ 编译遇到超过 260 字的路径会失败，
# 所以在短路径 C:\sc 里打包。你的项目留在原地，C:\sc 只是一个镜像。
#
# 用法：  powershell -ExecutionPolicy Bypass -File scripts\build-release.ps1
#
# 第一次要先有 C:\sc\android（在 C:\sc 里跑 `npx expo prebuild --platform android --no-install`，
# 然后在 android\app\build.gradle 的 android { } 里加上
#   externalNativeBuild { cmake { buildStagingDirectory file("C:/x2") } }
# 再把 android\gradle.properties 的 reactNativeArchitectures 改成 armeabi-v7a,arm64-v8a）。

$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
$dst = 'C:\sc'

New-Item -ItemType Directory -Force $dst | Out-Null

# 只排除根目录的这些文件夹（node_modules 里面也有叫 android 的文件夹，不能用名字排除）。
# 两边的路径都要列出来，否则 /MIR 会把 C:\sc 里的 android 删掉。
$keep = foreach ($d in '.git', 'node_modules', 'android', '.expo') { "$src\$d"; "$dst\$d" }
robocopy $src $dst /MIR /XD @keep /XF .modules-lock /NFL /NDL /NJH /NJS /NP /MT:16 | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }

$a = (Get-FileHash "$src\package-lock.json").Hash
$stamp = "$dst\.modules-lock"
$last = if (Test-Path $stamp) { Get-Content $stamp } else { '' }
if ($last -ne $a) {
  Write-Host "package-lock.json changed, syncing node_modules..."
  robocopy "$src\node_modules" "$dst\node_modules" /MIR /XD .cxx /NFL /NDL /NJH /NJS /NP /MT:16 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy node_modules failed ($LASTEXITCODE)" }
  Set-Content $stamp $a
}

# 每次都跑 prebuild，让 app.json 的改动（名字、图标、插件）都套用到 android 文件夹；
# 没有 android 文件夹时它会自动生成。然后补上两个设定（已经有就不重复加）。
Write-Host 'Applying app config to the android project...'
Push-Location $dst
npx expo prebuild --platform android --no-install
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "expo prebuild failed ($LASTEXITCODE)" }
Pop-Location
$g = "$dst\android\app\build.gradle"
$txt = Get-Content $g -Raw
if ($txt -notmatch 'buildStagingDirectory') {
  $txt = $txt -replace '(?m)^android \{', "android {`n    externalNativeBuild {`n        cmake {`n            buildStagingDirectory file(`"C:/x2`")`n        }`n    }"
  [IO.File]::WriteAllText($g, $txt)
}
$p = "$dst\android\gradle.properties"
$props = (Get-Content $p -Raw) -replace '(?m)^reactNativeArchitectures=.*$', 'reactNativeArchitectures=armeabi-v7a,arm64-v8a'
[IO.File]::WriteAllText($p, $props)

$out = "$dst\android\app\build\outputs\apk\release"
for ($i = 0; $i -lt 5 -and (Test-Path $out); $i++) {
  try { Remove-Item $out -Recurse -Force -ErrorAction Stop } catch { Start-Sleep -Seconds 3 }
}

Set-Location "$dst\android"
$env:NODE_ENV = 'production'
.\gradlew.bat assembleRelease --no-daemon -x lintVitalAnalyzeRelease
if ($LASTEXITCODE -ne 0) { throw "Gradle failed ($LASTEXITCODE)" }

$apk = "$dst\android\app\build\outputs\apk\release\app-release.apk"
New-Item -ItemType Directory -Force "$src\dist" | Out-Null
Copy-Item $apk "$src\dist\salary-calculator.apk" -Force
Write-Host ''
Write-Host "APK: $src\dist\salary-calculator.apk"
