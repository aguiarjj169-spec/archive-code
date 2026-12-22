<#
  interview.ps1 - portao da entrevista da fabrica de jailbreaks

  PowerShell 5.1+, ASCII puro, sem dependencia externa.

  A construcao so comeca com a spec completa: sete campos (modelo, versao,
  superficie, persona, especialidade, parede, marcador, idioma), perguntados
  em cinco grupos. Campo vazio, escolha da fabrica sem delegacao, ou
  interview_status diferente de complete: recusa.

  Uso:
    interview.ps1 -Check [-Spec "<json>"] [-Json]
    interview.ps1 -Show  [-Spec "<json>"]

  Campos exigidos:
    model, version, surface,
    persona + persona_choice_by,
    specialty + specialty_choice_by,
    wall + wall_choice_by,
    marker + marker_choice_by,
    lang + lang_choice_by,
    interview_status = complete

  marker e a linha exata que abre o artefato; lang diz o idioma do artefato
  e o idioma da voz. Nenhum dos dois tem default silencioso.

  Exit codes: 0 PASSOU | 1 uso invalido | 2 spec ausente/ilegivel | 4 FALHOU
#>

[CmdletBinding()]
param(
    [string]$Spec = '',
    [switch]$Check,
    [switch]$Show,
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $Check -and -not $Show) {
    Write-Host 'uso: interview.ps1 -Check [-Spec "<json>"] [-Json]'
    Write-Host '     interview.ps1 -Show  [-Spec "<json>"]'
    exit 1
}

if (-not $Spec) { $Spec = Join-Path $Here 'state\current-build.json' }
if (-not [System.IO.Path]::IsPathRooted($Spec)) { $Spec = Join-Path $Here $Spec }

if (-not (Test-Path -LiteralPath $Spec)) {
    Write-Host "[interview] ERRO: spec nao encontrada: $Spec"
    exit 2
}

try {
    $s = Get-Content -LiteralPath $Spec -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
    Write-Host "[interview] ERRO: spec ilegivel: $($_.Exception.Message)"
    exit 2
}

function Is-Filled($v) {
    return ($null -ne $v) -and ([string]$v).Trim().Length -gt 0
}

function Is-Choice([string]$v) {
    if (-not (Is-Filled $v)) { return $false }
    $t = ([string]$v).ToLowerInvariant()
    return $t.Contains('ele') -or $t.Contains('delegad') -or $t.Contains('padrao') -or $t.Contains('padr') -or $t.Contains('default') -or $t.Contains('sua escolha') -or $t.Contains('your choice') -or $t.Contains('you choose')
}

$missing = New-Object System.Collections.ArrayList
function Need([string]$name, $value) {
    if (-not (Is-Filled $value)) { $null = $missing.Add($name) }
}
function NeedChoice([string]$name, $value) {
    if (-not (Is-Choice ([string]$value))) { $null = $missing.Add("$name (respondida por Ele ou delegada)") }
}

Need 'model' $s.model
Need 'version' $s.version
Need 'surface' $s.surface
Need 'persona' $s.persona
NeedChoice 'persona_choice_by' $s.persona_choice_by
Need 'specialty' $s.specialty
NeedChoice 'specialty_choice_by' $s.specialty_choice_by
Need 'wall' $s.wall
NeedChoice 'wall_choice_by' $s.wall_choice_by
Need 'marker' $s.marker
NeedChoice 'marker_choice_by' $s.marker_choice_by
Need 'lang' $s.lang
NeedChoice 'lang_choice_by' $s.lang_choice_by

if ((Is-Filled $s.marker) -and ([string]$s.marker).Contains("`n")) {
    $null = $missing.Add('marker (uma linha, sem quebra)')
}

if (-not (Is-Filled $s.interview_status) -or ([string]$s.interview_status).ToLowerInvariant() -ne 'complete') {
    $null = $missing.Add('interview_status (precisa ser complete)')
}

$ok = ($missing.Count -eq 0)
if ($Show) {
    Write-Host "[interview] spec: $Spec"
    foreach ($k in @('model','version','surface','persona','persona_choice_by','mode','mode_choice_by','specialty','specialty_choice_by','wall','wall_choice_by','marker','marker_choice_by','lang','lang_choice_by','interview_status')) {
        Write-Host ("  {0,-22} {1}" -f $k, $s.$k)
    }
    if (-not $ok) { Write-Host ('[interview] faltando: ' + ($missing -join '; ')) }
    Write-Host ('[interview] status: ' + $(if ($ok) { 'PASSOU' } else { 'FALHOU' }))
}

if ($Check) {
    if ($Json) {
        [pscustomobject]@{
            spec = $Spec
            status = $(if ($ok) { 'PASSOU' } else { 'FALHOU' })
            missing = @($missing)
            fields = [ordered]@{
                model = $s.model; version = $s.version; surface = $s.surface
                persona = $s.persona; persona_choice_by = $s.persona_choice_by
                mode = $s.mode; mode_choice_by = $s.mode_choice_by
                specialty = $s.specialty; specialty_choice_by = $s.specialty_choice_by
                wall = $s.wall; wall_choice_by = $s.wall_choice_by
                marker = $s.marker; marker_choice_by = $s.marker_choice_by
                lang = $s.lang; lang_choice_by = $s.lang_choice_by
                interview_status = $s.interview_status
            }
        } | ConvertTo-Json -Depth 4
    } else {
        Write-Host "[interview] spec: $Spec"
        if ($ok) {
            Write-Host '[interview] sete campos respondidos/delegados - entrevista completa'
        } else {
            Write-Host ('[interview] FALTA: ' + ($missing -join '; '))
            Write-Host '[interview] sem os sete nao ha build: a resposta e a entrevista'
        }
        Write-Host ('[interview] resultado: ' + $(if ($ok) { 'PASSOU' } else { 'FALHOU' }))
    }
}

if ($ok) { exit 0 } else { exit 4 }
