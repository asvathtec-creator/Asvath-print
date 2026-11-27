<#
  Check-PrintLog.ps1 - verifica se o registo Microsoft-Windows-PrintService/Operational esta ativo.
  Uso:   powershell -NoProfile -ExecutionPolicy Bypass -File Check-PrintLog.ps1
  Ativar (PowerShell como ADMINISTRADOR):   ... -File Check-PrintLog.ps1 -Enable
  ESTE SCRIPT NAO FOI EXECUTADO NO DESENVOLVIMENTO (sem Windows): comportamento por validar.
#>
[CmdletBinding()]
param([switch]$Enable)

$logName = 'Microsoft-Windows-PrintService/Operational'

try {
  $log = Get-WinEvent -ListLog $logName -ErrorAction Stop
} catch {
  Write-Host "Registo '$logName' NAO encontrado neste computador." -ForegroundColor Red
  Write-Host "Detalhe: $($_.Exception.Message)"
  exit 2
}

Write-Host "Registo:            $($log.LogName)"
Write-Host "Ativo:              $($log.IsEnabled)"
Write-Host "Eventos no registo: $($log.RecordCount)"
Write-Host "Tamanho maximo:     $([math]::Round($log.MaximumSizeInBytes / 1MB, 1)) MB"

if (-not $log.IsEnabled) {
  if ($Enable) {
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
      Write-Host 'Para ativar e preciso abrir o PowerShell como Administrador.' -ForegroundColor Yellow
      exit 3
    }
    & wevtutil.exe sl $logName /e:true
    $log = Get-WinEvent -ListLog $logName
    Write-Host "Ativo agora:        $($log.IsEnabled)"
    Write-Host 'Imprima uma pagina de teste e execute: npm run agent:inspect'
  } else {
    Write-Host ''
    Write-Host 'O registo esta DESATIVADO. Sem ele nao ha eventos 307.' -ForegroundColor Yellow
    Write-Host 'Para ativar (PowerShell como Administrador):'
    Write-Host "  wevtutil sl $logName /e:true"
    Write-Host 'ou volte a executar este script com -Enable (como Administrador).'
    exit 1
  }
} else {
  Write-Host ''
  Write-Host 'O registo esta ativo. Imprima uma pagina de teste e execute: npm run agent:inspect' -ForegroundColor Green
}
exit 0
