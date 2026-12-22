param([switch]$Trace)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase,System.Xaml
[void][Reflection.Assembly]::LoadFrom("$PSScriptRoot/Thox.exe")
$view=[Thox.ThoxView]::new($false)
$window=[Windows.Interop.HwndSourceParameters]::new('ThoxMotionTest',1344,840)
$window.WindowStyle=0
$source=[Windows.Interop.HwndSource]::new($window)
function Wait-Dispatcher([int]$ms){
    $frame = [Windows.Threading.DispatcherFrame]::new()
    $timer = [Windows.Threading.DispatcherTimer]::new()
    $timer.Interval = [TimeSpan]::FromMilliseconds($ms)
    $timer.add_Tick({$timer.Stop(); $frame.Continue=$false})
    $timer.Start()
    [Windows.Threading.Dispatcher]::PushFrame($frame)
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
function Get-Private([string]$name){
    [Thox.ThoxView].GetField($name,'Instance,NonPublic').GetValue($view)
}
try{
    $source.RootVisual = $view
    Wait-Dispatcher 380
    if(-not $view.IsLoaded){throw 'No view'}
    $root=$view.Content.Child
    $panel=$root.Children[0]
    $page=Get-Private 'page'
    $jobs=Get-Private 'jobs'
    "Loaded=$($view.IsLoaded) motion=$($view.Snapshot().Motion) system=$([Windows.SystemParameters]::ClientAreaAnimation) panel=$($panel.Opacity) offset=$($panel.RenderTransform.Y)"
    if($panel.Opacity -ne 1 -or $panel.RenderTransform.Y -ne 0){throw 'Initial state'}
    $original=$view.Snapshot().Colors[0]
    Invoke-Button color0
    $hex=Get-Widget $root 'hex'
    $hex.Text='#EE307C'
    $scene=Get-Private 'scene'
    if($scene.Data.Colors[0] -ne '#EE307C'){throw 'live color'}
    $escape=[Windows.Input.KeyEventArgs]::new([Windows.Input.Keyboard]::PrimaryDevice,$source,0,[Windows.Input.Key]::Escape)
    $escape.RoutedEvent=[Windows.Input.Keyboard]::PreviewKeyDownEvent
    $hex.RaiseEvent($escape)
    if($scene.Data.Colors[0] -ne $original -or (Get-Widget $root 'hex')){throw 'Escape color'}
    $flag=Get-Widget $root flag0
    $bg=$flag.Content.Children[1]
    $before=$bg.Opacity
    Invoke-Button flag0
    Wait-Dispatcher 52
    $current=$bg.Opacity
    Invoke-Button flag0
    "toggle: $current -> $($bg.Opacity)"
    if([Math]::Abs($current-$bg.Opacity) -gt .01){throw 'Toggle jump'}
    Wait-Dispatcher 210
    if($bg.Opacity -ne $before){throw 'Toggle wrong final'}
    Invoke-Button tab2
    Wait-Dispatcher 52
    $offset=$page.RenderTransform.Y
    $selector=Get-Private 'tabOffset'
    $x=$selector.X
    $y=$selector.Y
    $moving=$selector.HasAnimatedProperties
    $next=Get-Widget $root 'tab4'
    $probe=[Windows.Point]::new([Windows.Controls.Canvas]::GetLeft($next)+$next.Width/2,[Windows.Controls.Canvas]::GetTop($next)+$next.Height/2)
    $hit=$panel.InputHitTest($probe)
    while($hit -and $hit -ne $next){$hit=[Windows.Media.VisualTreeHelper]::GetParent($hit)}
    if($hit -ne $next){throw 'Blocked target during transition'}
    Invoke-Button tab4
    if($moving -and ([Math]::Abs($x-$selector.X) -gt .01 -or [Math]::Abs($y-$selector.Y) -gt .01)){throw 'Tab indicator jump'}
    "tab: $offset -> $($page.RenderTransform.Y) animated=$($page.HasAnimatedProperties) opacity=$($page.Opacity)"
    if([Math]::Abs($offset-$page.RenderTransform.Y) -gt .01){throw 'Page jump'}
    if($view.Snapshot().Motion){Invoke-Button motion}
    $tab=Get-Widget $root 'tab4'
    if($selector.HasAnimatedProperties -or $selector.X -ne [Windows.Controls.Canvas]::GetLeft($tab) -or $selector.Y -ne [Windows.Controls.Canvas]::GetTop($tab)){throw 'Indicator not at selected tab'}
    if($page.Opacity -ne 1 -or $page.RenderTransform.Y -ne 0 -or $jobs.Count -ne 0){throw 'Motion not cancelled'}
    $direction=if([Thox.Preset]::Dock -ge 3){[Windows.Input.Key]::Right}else{[Windows.Input.Key]::Down}
    $arrow=[Windows.Input.KeyEventArgs]::new([Windows.Input.Keyboard]::PrimaryDevice,$source,0,$direction)
    $arrow.RoutedEvent=[Windows.Input.Keyboard]::KeyDownEvent
    $tab.RaiseEvent($arrow)
    if(-not $arrow.Handled -or (Get-Private 'section') -ne 2){throw 'Keyboard wrap to Player'}
    Invoke-Button tab4
    Invoke-Button hide
    if($panel.Visibility -ne 'Collapsed'){throw 'Reduced hide'}
    Invoke-Button show
    if($panel.Visibility -ne 'Visible'-or $panel.Opacity -ne 1){throw 'Reduced show'}
    Invoke-Button motion
    Invoke-Button hide
    Wait-Dispatcher 55
    $alpha=$panel.Opacity
    Invoke-Button show
    "menu: $alpha -> $($panel.Opacity) jobs=$($jobs.Count)"
    if([Math]::Abs($alpha-$panel.Opacity) -gt .01){throw 'Menu jump'}
    Wait-Dispatcher 350
    if($panel.Opacity -ne 1 -or $panel.Visibility -ne 'Visible' -or $panel.RenderTransform.Y -ne 0 -or $jobs.Count -ne 0){throw 'End position / stale clocks'}
    Invoke-Button hide
    Wait-Dispatcher 250
    if($panel.Visibility -ne 'Collapsed' -or $panel.IsHitTestVisible){throw 'Hide did not complete'}
    Invoke-Button show
    Invoke-Button hide
    Invoke-Button show
    Wait-Dispatcher 290
    if($panel.Visibility -ne 'Visible' -or -not $panel.IsHitTestVisible -or $jobs.Count -ne 0){throw 'Show did not complete'}
    Invoke-Button tab5
    Wait-Dispatcher 320
    $effects=Get-Private 'effects'
    if($effects.HasAnimatedProperties){throw 'Idle effects on first open'}
    Invoke-Button sweep
    Invoke-Button pulse
    if($effects.HasAnimatedProperties -ne [Windows.SystemParameters]::ClientAreaAnimation){throw 'Effects clock'}
    Invoke-Button motion
    if($effects.HasAnimatedProperties){throw 'Effects clock after motion disabled'}
    Invoke-Button motion
    Invoke-Button sweep
    Invoke-Button pulse
    if($effects.HasAnimatedProperties){throw 'Idle effects clock'}
    Invoke-Button pulse
    Invoke-Button tab1
    Wait-Dispatcher 300
    if($effects.HasAnimatedProperties){throw 'Effects clock after leaving tab'}
    Invoke-Button hide
    Invoke-Button find
    Invoke-Button close
    Wait-Dispatcher 280
    if($panel.Visibility -ne 'Visible' -or -not $panel.IsHitTestVisible -or $jobs.Count -ne 0){throw 'Hidden search'}
    'PASS'
} finally { $source.Dispose() }
