
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
try { $s.SelectVoice("Microsoft Huihui Desktop") } catch { }
$s.Rate = 0
$text = Get-Content -Raw -Encoding UTF8 "C:\\Users\\lenovo\\Documents\\deepseek-harness\\default-workspace\\video\\tmp\\o2_l2.txt"
$s.SetOutputToWaveFile("C:\\Users\\lenovo\\Documents\\deepseek-harness\\default-workspace\\video\\audio\\o2_l2.wav")
$s.Speak($text)
$s.Dispose()
