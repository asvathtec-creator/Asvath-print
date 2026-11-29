<#
  Get-PrintEvents.ps1 - SO LEITURA.
  Le eventos com Event ID 307 do registo Microsoft-Windows-PrintService/Operational.
  Escreve UMA linha:  ASVJSON:<base64 do JSON em UTF-8>
  (base64 evita problemas de codificacao com acentos na consola do Windows PowerShell 5.1)

  Parametros tipados: o Node nunca concatena texto em comandos; passa argumentos separados.
  ESTE SCRIPT NAO FOI EXECUTADO NO DESENVOLVIMENTO (sem Windows): comportamento por validar.
#>
[CmdletBinding()]
param(
  [ValidateRange(0, 9223372036854775807)][long]$AfterRecordId = 0,
  [ValidateRange(0, 87600)][int]$SinceHours = 0,
  [ValidateRange(1, 1000)][int]$MaxEvents = 200
)

$ErrorActionPreference = 'Stop'
$logName = 'Microsoft-Windows-PrintService/Operational'

function Write-Result($obj) {
  $json = ConvertTo-Json -InputObject $obj -Depth 8 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  [Console]::Out.WriteLine('ASVJSON:' + [Convert]::ToBase64String($bytes))
}

$result = [ordered]@{
  ok                = $true
  computerName      = [Environment]::MachineName
  currentUser       = [Environment]::UserName
  currentDomain     = [Environment]::UserDomainName
  osVersion         = [Environment]::OSVersion.VersionString
  osCaption         = $null
  psVersion         = $PSVersionTable.PSVersion.ToString()
  printers          = @()
  logLatestRecordId = 0
  events            = @()
}

try { $result.osCaption = (Get-CimInstance -ClassName Win32_OperatingSystem).Caption } catch { }

try {
  $result.printers = @(Get-Printer | ForEach-Object { [string]$_.Name })
} catch {
  $result.printersError = $_.Exception.Message
}

# Ultimo RecordId do registo (qualquer evento): serve para detetar que o registo foi limpo/reiniciado.
try {
  $latest = Get-WinEvent -LogName $logName -MaxEvents 1 -ErrorAction Stop
  $result.logLatestRecordId = [long]$latest.RecordId
} catch {
  if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') {
    $result.ok = $false
    $result.errorId = $_.FullyQualifiedErrorId
    $result.error = $_.Exception.Message
    Write-Result $result
    exit 0
  }
}

# Filtro XPath (subconjunto de XPath 1.0 do Windows Event Log), construido apenas com numeros tipados.
# ATENCAO: a funcao e "timediff" toda em MINUSCULAS. Com o D maiusculo a consulta e invalida ("A consulta especificada e invalida").
# Forma documentada: *[System[(EventID=307) and TimeCreated[timediff(@SystemTime) <= MILISSEGUNDOS]]]
# O TimeCreated[...] NAO leva parenteses a volta (as comparacoes simples levam).
$conditions = @('(EventID=307)')
if ($AfterRecordId -gt 0) { $conditions += "(EventRecordID > $AfterRecordId)" }
if ($SinceHours -gt 0) {
  $ms = [long]$SinceHours * 3600000
  $conditions += "TimeCreated[timediff(@SystemTime) <= $ms]"
}
$xpath = '*[System[' + ($conditions -join ' and ') + ']]'

$list = New-Object 'System.Collections.Generic.List[object]'
try {
  $found = Get-WinEvent -LogName $logName -FilterXPath $xpath -MaxEvents $MaxEvents -Oldest -ErrorAction Stop
  foreach ($e in $found) {
    $props = New-Object 'System.Collections.Generic.List[object]'
    $i = 0
    foreach ($p in $e.Properties) {
      $v = $p.Value
      if ($null -ne $v -and -not ($v -is [string]) -and -not ($v -is [ValueType])) { $v = [string]$v }
      $type = $null
      if ($null -ne $v) { $type = $v.GetType().Name }
      $props.Add([ordered]@{ index = $i; type = $type; value = $v })
      $i++
    }
    $msg = $null
    try { $msg = $e.Message } catch { }
    $list.Add([ordered]@{
      recordId    = [long]$e.RecordId
      timeCreated = $e.TimeCreated.ToUniversalTime().ToString('o')
      eventId     = [int]$e.Id
      message     = $msg
      properties  = $props
    })
  }
} catch {
  if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') {
    $result.ok = $false
    $result.errorId = $_.FullyQualifiedErrorId
    $result.error = $_.Exception.Message
  }
}
$result.events = $list
Write-Result $result
exit 0
