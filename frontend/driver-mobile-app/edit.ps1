function edit($path,$pairs){
  $f=(Resolve-Path $path).Path; $raw=[IO.File]::ReadAllText($f); $crlf=$raw.Contains("`r`n"); $s=$raw.Replace("`r`n","`n")
  foreach($p in $pairs){ $a=$p[0].Replace('STAMP',"{ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }"); $b=$p[1].Replace('STAMP',"{ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }"); if(-not $s.Contains($a)){throw "missing in ${path}: $a"}; $s=$s.Replace($a,$b) }
  if($crlf){$s=$s.Replace("`n","`r`n")}; [IO.File]::WriteAllText($f,$s)
}
edit 'src\screens\inbox.tsx' @(,@(@'
const when = (at: string) => date(at, new Date(at).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })
'@,@'
const when = (at: string) => date(at, STAMP)
'@))
edit 'src\screens\home.tsx' @(
 ,@(@'
sub={behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : t(SAY[mine.stage], { p: mine.partner, maker: mine.maker })}
'@,@'
sub={behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : `${t(SAY[mine.stage], { p: mine.partner, maker: mine.maker })} · ${date(mine.sentAt, STAMP)}`}
'@),
 @('sub={date(latest.at)} onPress={main.inbox}','sub={date(latest.at, STAMP)} onPress={main.inbox}')
)
edit 'src\screens\loans.tsx' @(,@(@'
          <Text className="text-sm text-muted">{`${r.partner} · ${r.model}`}</Text>
'@,@'
          <Text className="text-sm text-muted">{`${r.partner} · ${r.model}`}</Text>
          <Text className="text-xs text-muted">{t('Sent {d}', { d: date(r.sentAt, STAMP) })}</Text>
'@))
edit 'src\screens\get-ev.tsx' @(,@('const choosing = !waiting || wayOf(waiting.plan) !== way','const choosing = true'))
edit 'src\demo\screens\tryev.tsx' @(,@("const taken = here.some((r) => inProgress(r) || r.stage === 'active')","// A request that waits for an answer does not hide the offers: the driver can still look around`n  const taken = here.some((r) => r.stage === 'active')"))
$d=(Resolve-Path 'src\demo\dict.ts').Path; $t=[IO.File]::ReadAllText($d); $nl= if($t.Contains("`r`n")){"`r`n"}else{"`n"}
$anchor="  'Request finished': 'សំណើបានបញ្ចប់',$nl"
[IO.File]::WriteAllText($d,$t.Replace($anchor,$anchor+"  'Sent {d}': 'បានផ្ញើ {d}',$nl"))
