param([string]$OutputDir = $PSScriptRoot)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase,System.Xaml
[void][Reflection.Assembly]::LoadFrom("$PSScriptRoot/Thox.exe")
$view=[Thox.ThoxView]::new($false)
$Style=@('Aether','Tidal','Vector','Noctis','Onyx')[[Thox.Preset]::Style]
$initialBox=[Thox.Preset]::Box
$initialMotion=[Thox.Preset]::Motion
[void][IO.Directory]::CreateDirectory($OutputDir)
function Save-View([string]$id) {
    $view.Measure([Windows.Size]::new(1344,840))
    $view.Arrange([Windows.Rect]::new(0,0,1344,840))
    $view.UpdateLayout()
    $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new(1344,840,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($view)
    $e=[Windows.Media.Imaging.PngBitmapEncoder]::new()
    $e.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $stream=[IO.File]::Create("$OutputDir/$id.png")
    try{$e.Save($stream)}finally{$stream.Dispose()}
}
function Get-Widget([object]$el,[string]$id){
    if([Windows.Automation.AutomationProperties]::GetAutomationId($el) -eq $id){return $el}
    if($el -is [Windows.Controls.Panel]){
        foreach($child in $el.Children){$r=Get-Widget $child $id;if($r){return $r}}
    }
}
function Invoke-Button([string]$id){
    $b=Get-Widget $view.Content.Child $id
    if(-not $b){throw "Missing $id"}
    $b.RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Primitives.ButtonBase]::ClickEvent))
    $view.UpdateLayout()
}
Save-View $Style
$root=$view.Content.Child
$layout=$root.Children[0]
$frame=$layout.Children[0]
$frameBounds=[Windows.Rect]::new([Windows.Controls.Canvas]::GetLeft($frame),[Windows.Controls.Canvas]::GetTop($frame),$frame.Width,$frame.Height)
$horizontal=[Thox.Preset]::Dock -ge 3
$last=$null
foreach($id in @(2,0,1,5,3,4)){
    $button=Get-Widget $root "tab$id"
    $rect=[Windows.Rect]::new([Windows.Controls.Canvas]::GetLeft($button),[Windows.Controls.Canvas]::GetTop($button),$button.Width,$button.Height)
    if([Thox.Preset]::Placement -eq 1){
        if(-not $frameBounds.Contains($rect)){throw "Internal tab $id escaped"}
    }elseif($frameBounds.IntersectsWith($rect)){throw "External tab $id overlaps"}
    if($null -ne $last -and (($horizontal -and $rect.Left -lt $last.Right) -or (-not $horizontal -and $rect.Top -lt $last.Bottom))){throw "Tab order $id"}
    $last=$rect
    $click=[Windows.Media.VisualTreeHelper]::HitTest($layout,[Windows.Point]::new($rect.X+$rect.Width/2,$rect.Y+$rect.Height/2)).VisualHit
    while($click -and $click -ne $button){$click=[Windows.Media.VisualTreeHelper]::GetParent($click)}
    if($click -ne $button){throw "Blocked tab $id"}
}
if((Get-Widget $root 'tabIndicator').IsHitTestVisible){throw 'Interactive indicator'}
Invoke-Button skeleton
Invoke-Button tracers
if(-not ($view.Snapshot().Skeleton -and $view.Snapshot().Tracers)){throw 'visual guides'}
if($Style -eq 'Tidal'){Invoke-Button sub1}
Invoke-Button format0
if(-not $view.Snapshot().Full){throw '2D'}
Save-View "$Style-visuals"
Invoke-Button format1
if($view.Snapshot().Full){throw 'corners'}
if($Style -eq 'Tidal'){Invoke-Button sub0}
$original=$view.Snapshot().Colors[0]
$scene=[Thox.ThoxView].GetField('scene','Instance,NonPublic').GetValue($view)
Invoke-Button color0
$sv=Get-Widget $view.Content.Child 'sv'
$hue=Get-Widget $view.Content.Child 'hue'
$hex=Get-Widget $view.Content.Child 'hex'
$hue.MoveTo([Windows.Point]::new($hue.Width/3,3))
$sv.MoveTo([Windows.Point]::new($sv.Width,0))
if($hex.Text -ne '#00FF00' -or $scene.Data.Colors[0] -ne '#00FF00'){throw 'HSV live green'}
$hue.MoveTo([Windows.Point]::new(2*$hue.Width/3,0))
$sv.MoveTo([Windows.Point]::new($sv.Width/2,$sv.Height/2))
if($hex.Text -ne '#404080' -or $scene.Data.Colors[0] -ne '#404080'){throw 'HSV live blue'}
if($view.Snapshot().Colors[0] -ne $original){throw 'draft changed profile'}
$hex.Text='xx88zz'
if((Get-Widget $view.Content.Child 'applyColor').IsEnabled){throw 'invalid HEX'}
$hex.Text='34e6ec'
if($scene.Data.Colors[0] -ne '#34E6EC'){throw 'HEX preview'}
Save-View "$Style-color"
Invoke-Button cancelColor
if($scene.Data.Colors[0] -ne $original -or $view.Snapshot().Colors[0] -ne $original){throw 'cancel color'}
Invoke-Button color0
$hex=Get-Widget $view.Content.Child 'hex'
$hex.Text='#34E6EC'
Invoke-Button applyColor
if($view.Snapshot().Colors[0] -ne '#34E6EC'){throw 'color'}
Invoke-Button flag0
if($view.Snapshot().Visible[0] -eq $initialBox){throw 'box'}
if($Style -eq 'Tidal'){Invoke-Button sub1}
$s=Get-Widget $view.Content.Child 'weight'
$s.Value=3.5
if($view.Snapshot().Weight -ne 3.5){throw 'slider'}
Invoke-Button tab4
Invoke-Button motion
if($view.Snapshot().Motion -eq $initialMotion){throw 'motion'}
Invoke-Button tab0
$fov=Get-Widget $view.Content.Child 'fov'
if($fov.Minimum -ne 1 -or $fov.Maximum -ne 180 -or $fov.Value -ne 90){throw 'FOV limits'}
Invoke-Button aimbot
if($view.Snapshot().Aimbot){throw 'aimbot off'}
Invoke-Button aimbot
$fov.Value=127
if(-not $view.Snapshot().Aimbot -or $view.Snapshot().Fov -ne 127){throw 'aimbot FOV'}
Invoke-Button shape2
if($view.Snapshot().Mode -ne 2){throw 'shape'}
Save-View "$Style-aim"
Invoke-Button tab2
$health=Get-Widget $view.Content.Child 'hp'
$health.Value=47
if($view.Snapshot().Hp -ne 47){throw 'Player'}
$armor=Get-Widget $view.Content.Child 'armor'
$armor.Value=62
if($view.Snapshot().Armor -ne 62){throw 'Player armor'}
$vest=$view.Snapshot().Visible[5]
Invoke-Button flag5
if($view.Snapshot().Visible[5] -eq $vest){throw 'Player vest'}
Invoke-Button flip
if(-not $view.Snapshot().Flip){throw 'Player mirror'}
Invoke-Button tab5
if($view.Snapshot().Sweep -or $view.Snapshot().Pulse){throw 'effects must start disabled'}
Invoke-Button sweep
Invoke-Button pulse
if(-not ($view.Snapshot().Sweep -and $view.Snapshot().Pulse)){throw 'effects enabled'}
Save-View "$Style-effects"
Invoke-Button sweep
Invoke-Button pulse
if($view.Snapshot().Sweep -or $view.Snapshot().Pulse){throw 'effects'}
Invoke-Button tab3
Invoke-Button profile1
if($view.Snapshot().Visible[0] -ne $initialBox){throw 'switch'}
if($view.Snapshot().Skeleton -or $view.Snapshot().Tracers -or $view.Snapshot().Fov -ne 90){throw 'profile leak'}
Invoke-Button profile0
if($view.Snapshot().Visible[0] -eq $initialBox){throw 'return'}
if(-not ($view.Snapshot().Skeleton -and $view.Snapshot().Tracers) -or $view.Snapshot().Fov -ne 127){throw 'profile lost'}
Invoke-Button find
Invoke-Button result1
Invoke-Button expand
Invoke-Button close
Invoke-Button hide
Invoke-Button show
Invoke-Button tab3
Invoke-Button restore
Invoke-Button confirm
if($view.Snapshot().Visible[0] -ne $initialBox){throw 'restore'}
if($view.Snapshot().Fov -ne 90 -or $view.Snapshot().Skeleton -or $view.Snapshot().Tracers){throw 'restore visual state'}
"$Style PASS"
