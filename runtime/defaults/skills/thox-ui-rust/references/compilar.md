# Rust · egui e eframe

## Rodar

Use o projeto gerado com Cargo e Rust estável. A versão validada no Windows foi Rust 1.91.1. Coloque o PNG transparente em `operator.png`, ao lado de `Cargo.toml`. O compilador incorpora a imagem. A primeira compilação baixa as dependências de `Cargo.lock`.

```powershell
cargo test --locked
cargo run --locked
```

A janela abre em 1344 × 840 pontos. As abas internas e externas aceitam clique. Use Tab para focar os controles, Espaço para alternar e setas para ajustar os sliders. Clique na amostra de cor para abrir o seletor HSV. Insert alterna a visibilidade quando o seletor está fechado. Esc sai da prévia ampliada.

## Compor a navegação

Para integrar as seis abas ao topo da janela com uma linha de seleção, altere as quatro constantes correspondentes de `src/preset.rs` e recompile.

```rust
pub const PLACEMENT: usize = 1;
pub const DOCK: usize = 3;
pub const TAB_SHAPE: usize = 2;
pub const RADIUS: i32 = 0;
```

Para chanfrar as abas, troque `TAB_SHAPE` por 3. Para manter o desenho e destacar a barra do painel, troque `PLACEMENT` por 0. Na composição interna, `Layout::arrange` reserva uma faixa na moldura comum. A faixa ocupa uma borda inteira e uma linha a separa do conteúdo. A prévia de Noctis permanece em sua coluna dentro do mesmo contorno.

O teste `all_tab_layouts` verifica a geometria das cinco composições com cinco opções de lado, dois modos de posicionamento e quatro formas. Para avaliar contraste e movimento, abra a janela e inverta a direção no meio de uma troca.

## Escolher uma cor

Arraste a barra horizontal para mudar a matiz. No campo maior, o eixo horizontal controla a saturação e o vertical controla o brilho. A prévia acompanha o arrasto. Compare Anterior e Nova, ou digite seis dígitos HEX com ou sem `#`. Aplicar confirma a escolha e um HEX incompleto bloqueia a confirmação. Cancelar, Esc ou um clique fora do seletor restauram a cor anterior. Para manter a mudança ao reabrir a janela, salve o perfil.

## Conferir as seis abas

| Aba | Resposta visual esperada |
| --- | --- |
| Player | Vida, distância, opacidade e espelhamento atualizam a figura. |
| Combate | Aimbot liga e desliga o círculo local. Aimbot FOV começa em 90° e aceita de 1° a 180°. |
| Visuals | ESP Box alterna entre 2D e Cantos pelo seletor de formato. Abaixo da figura, ESP Skeleton e ESP Tracers controlam traçados independentes. |
| Exploit | Varredura e pulsação atuam na prévia apenas nesta aba e quando selecionadas. Ajuste a velocidade de 0,25× a 2×. |
| Perfis | Salve, restaure os padrões e carregue o perfil. O arquivo preserva as novas opções. |
| Ajustes | Desligue Animações para congelar os efeitos. Teste o controle geral de ESP e o espelhamento. |

Todos os efeitos usam estado local. O traçado do corpo é um esquema proporcional à ilustração. Se a pose ou o recorte mudar, atualize os pontos de `guides` em `src/preview.rs` e confira as duas orientações do modelo.

## Adaptar

1. Edite primeiro `src/preset.rs`. Mantenha nomes e tipos. `STYLE` seleciona 0 Aether, 1 Tidal, 2 Vector, 3 Noctis ou 4 Onyx. Combine `BRAND`, `ACCENT` em RGB hexadecimal e a arte do mesmo estilo. `WEIGHT` usa pontos, como `2.0`.
2. Confira se há um perfil salvo. Ao iniciar, `thox-<STYLE>.json` na pasta de execução tem prioridade sobre o preset. Um tema personalizado acrescenta a cor hexadecimal ao nome do arquivo. Perfis antigos recebem os padrões dos campos ausentes. Em Perfis, restaure os padrões para visualizar a configuração nova. Use Salvar perfil para persistir a escolha.
3. Para alterar a posição das colunas, ajuste `Layout::new` em `src/layouts.rs`. O método `visuals` distribui linhas, células e subabas. Preserve a separação entre navegação, controles e prévia.
4. Em `src/widgets.rs` ficam os desenhos e interações de switches, cores, ícones e sliders. Em `src/thox.rs`, mantenha os campos de `Settings`, seus padrões e validação de leitura sincronizados. `src/preview.rs` desenha a figura, a mira e os indicadores.
5. Em `src/tests.rs`, ajuste os pontos de clique se mudar a geometria. O teste processa a textura e as malhas do egui, altera caixa e cor, percorre as abas, move um slider e verifica um perfil temporário. Rode de novo após cada mudança.
