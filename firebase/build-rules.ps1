# Génère firebase-rules-update.json (à coller dans la console Firebase)
# à partir de firebase/rules.template.json.
#
# Les conditions qui reviennent partout sont écrites une seule fois ici :
#   {V}        membre connecté (mot de passe ou Discord, pas l'identité anonyme)
#   {GERANT}   Gérant (adresse de secours ci-dessous, ou rôle dans « access »)
#   {OFFICER}  Gérant ou Officier
#   {PAGE:x}   Gérance administrative à qui le Gérant a ouvert la page x.html
#   {AMI}      accès Amirauté (empreinte du code valide enregistrée pour ce compte)
#   {DISC}     grade Discord vérifié par le relais
#   {SELFKEY}  la clé « access/<adresse> » est celle du compte connecté
#
# Utilisation (PowerShell, depuis le dossier du site) :
#   powershell -ExecutionPolicy Bypass -File firebase\build-rules.ps1

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here

# Gérant de secours : garde toujours l'accès, même si « access » est vide.
$BOOT_EMAIL = 'lucas.masure@gmail.com'

$EK = "auth.token.email.toLowerCase().replace('.', ',')"
$VK = "auth.token.vemail.replace('.', ',')"

# Adresse du compte : mot de passe Firebase (sans confirmation exigée, sauf
# pour le rôle Gérant) ou adresse vérifiée par Discord (relais).
function Role([string]$r) {
  $email = if ($r -eq 'Gérant') { "auth.token.email_verified == true" } else { "auth.token.email != null" }
  "(auth != null && (($email && root.child('access').child($EK).child('role').val() == '$r') || (auth.token.vemail != null && root.child('access').child($VK).child('role').val() == '$r')))"
}
function Page([string]$p) {
  $a = "root.child('access').child($EK)"
  $b = "root.child('access').child($VK)"
  "(auth != null && ((auth.token.email != null && $a.child('role').val() == 'Gérance administrative' && $a.child('pages').child('$p').val() == true) || (auth.token.vemail != null && $b.child('role').val() == 'Gérance administrative' && $b.child('pages').child('$p').val() == true)))"
}

# Le Gérant doit avoir confirmé son adresse : sinon n'importe qui pourrait
# créer un compte Firebase à son adresse avant lui et prendre le rôle.
$BOOT    = "(auth != null && auth.token.email_verified == true && auth.token.email.toLowerCase() == '$BOOT_EMAIL')"
$GERANT  = "($BOOT || $(Role 'Gérant'))"
$OFFICER = "($GERANT || $(Role 'Officier'))"
# Membre connecté (mot de passe ou Discord) : tout sauf l'identité anonyme
$V       = "(auth != null && auth.provider != 'anonymous')"
$AMI     = "(auth != null && root.child('admiraltySecret/hash').exists() && root.child('admiraltyClaims').child(auth.uid).val() == root.child('admiraltySecret/hash').val())"
$DISC    = "(auth != null && root.child('discordRoles').child(auth.uid).child('hasRole').val() == true)"
$SELFKEY = "(auth != null && ((auth.token.email != null && $EK == `$key) || (auth.token.vemail != null && $VK == `$key)))"

$text = [IO.File]::ReadAllText((Join-Path $here 'rules.template.json'), [Text.Encoding]::UTF8)
$text = [regex]::Replace($text, '\{PAGE:([a-z0-9]+)\}', { param($m) Page $m.Groups[1].Value })
$text = $text.Replace('{GERANT}', $GERANT).Replace('{OFFICER}', $OFFICER).Replace('{V}', $V)
$text = $text.Replace('{AMI}', $AMI).Replace('{DISC}', $DISC).Replace('{SELFKEY}', $SELFKEY)
# {OFFICER} contient {GERANT} déjà développé : rien d'autre à remplacer

if ($text -match '\{[A-Z]+(:[a-z0-9]+)?\}') { throw "Marqueur non remplacé : $($Matches[0])" }
$null = $text | ConvertFrom-Json   # vérifie que le JSON est valide

$out = Join-Path $root 'firebase-rules-update.json'
[IO.File]::WriteAllText($out, $text, (New-Object Text.UTF8Encoding $false))
Write-Output "Règles écrites dans $out ($([math]::Round($text.Length / 1024)) Ko)"
