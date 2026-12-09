' start-hidden.vbs -- double-click launcher (no console window at all)
'
' Why not powershell.exe directly: it opens a black console window (the owner saw it).
' WScript.Shell.Run(cmd, 0, False) = hidden window, do not wait => nothing visible.
'
' It does one thing: run desktop\start.ps1 hidden (all real logic stays in that script).
' It writes a line to _tmp\start-hidden.log before and after, so "double-click did nothing"
' can be told apart from "start.ps1 failed".

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

desktopDir = fso.GetParentFolderName(WScript.ScriptFullName)
productDir = fso.GetParentFolderName(desktopDir)
rootDir = fso.GetParentFolderName(productDir)
logDir = rootDir & "\_tmp"
If Not fso.FolderExists(logDir) Then fso.CreateFolder logDir
logFile = logDir & "\start-hidden.log"

Sub Note(text)
  On Error Resume Next
  Dim f
  Set f = fso.OpenTextFile(logFile, 8, True)
  f.WriteLine Now & "  " & text
  f.Close
  On Error GoTo 0
End Sub

sh.CurrentDirectory = productDir

q = Chr(34)
ps = sh.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\WindowsPowerShell\v1.0\powershell.exe"
script = desktopDir & "\start.ps1"

If Not fso.FileExists(ps) Then
  Note "FAIL: powershell not found at " & ps
  WScript.Quit 1
End If
If Not fso.FileExists(script) Then
  Note "FAIL: start.ps1 not found at " & script
  WScript.Quit 1
End If

cmd = q & ps & q & " -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " & q & script & q
Note "RUN: " & cmd

On Error Resume Next
sh.Run cmd, 0, False
If Err.Number <> 0 Then
  Note "FAIL: Run returned " & Err.Number & " " & Err.Description
  WScript.Quit 1
End If
On Error GoTo 0
Note "OK: handed to powershell (hidden)"
