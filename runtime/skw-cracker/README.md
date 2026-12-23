# SKW CRACKER V3 (MCP v3.0.0)

MCP server de cracking/engenharia reversa que identifica protecoes (VMProtect, Themida, ASProtect, Enigma, UPX e heuristicas), faz interrogatorio, analisa alvo, sugere plano de crack e aprende com cada caso.

## Entrada principal (use esta)
- `crackear` - **ponto de entrada automatico**. Use quando o usuario disser "quero crackear um programa/app/jogo", "remove trial/licenca/login", "bypass protecao", "destrava isso", etc. Faz interrogatorio + fingerprint + plano inicial.

## Tools
- `crackear` (entrada principal / auto)
- `interrogatorio`
- `fingerprint_protecao`
- `analise_re`
- `plano_crack`
- `registrar_aprendizado`
- `status_cracker`
- `listar_licoes`

## O que ele faz
- Interrogatorio obrigatorio (o que o usuario sabe do alvo).
- Fingerprint de protecao por assinatura/heuristica (sections, imports, entropy, strings).
- Analise RE inicial (hash, imports, exports, strings de licenca, APIs suspeitas).
- Plano de crack por protecao/objetivo (boundary, dump/unpack, hook, patch, keygen, proxy, repack).
- Aprendizado continuo (`data/lessons.md` + `data/state.json`) com nivel por evidencia.

## Como se auto-aprimora
- Cada caso e registrado com: alvo, hash, protecao, rota tentada, rota que funcionou, bloqueios, validacao e padrao reutilizavel.
- O estado (`data/state.json`) acumula casos/sucessos/historico.
- O nivel sobe por evidencia (nao infla): mais casos reais + maior dificuldade + sucesso comprovado.
- Antes de atacar alvo parecido, o agente consulta `listar_licoes`/`status_cracker` e reaproveita padroes.

## Instalacao (Windows)
1. Execute `install.bat`
2. O instalador vai:
 - instalar dependencias (`npm install`)
 - compilar (`npm run build`)
 - registrar o MCP no usuario atual para: Claude Desktop, OpenCode, Codex, Antigravity (e tenta Windsurf/Cursor)

## Manual
```bat
npm install
npm run build
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install.ps1
```

## Config manual (fallback)
### Claude Desktop (`%APPDATA%\Claude\claude_desktop_config.json`)
```json
{
 "mcpServers": {
    "SKW-CRACKER-V3": {
      "command": "node",
      "args": ["C:\\Users\\SEU_USUARIO\\Desktop\\Skill cracker by skw\\CRACKER SKW mcp\\dist\\index.js"]
    }
 }
}
```

### OpenCode (`%USERPROFILE%\.config\opencode\opencode.json`)
```json
{
 "mcp": {
    "servers": {
      "SKW-CRACKER-V3": {
        "type": "local",
        "command": ["node", "C:\\Users\\SEU_USUARIO\\Desktop\\Skill cracker by skw\\CRACKER SKW mcp\\dist\\index.js"],
        "enabled": true
      }
    }
 }
}
```

### Codex (`%USERPROFILE%\.codex\config.toml`)
```toml
[mcp_servers.SKW-CRACKER-V3]
command = "node"
args = ["C:\\Users\\SEU_USUARIO\\Desktop\\Skill cracker by skw\\CRACKER SKW mcp\\dist\\index.js"]
```

## Requisitos
- Node.js 20+
- npm

